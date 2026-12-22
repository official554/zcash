<?php

namespace App\Http\Controllers;

use App\Support\FleetLedger;
use App\Support\FleetPushNotifier;
use App\Support\FleetRuleException;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Throwable;

final class FleetController
{
    private const AUDIT_COLUMNS = 'seq,actor,role,member,action,description,amount,at,ref';

    public function zecRate(): JsonResponse
    {
        try {
            $quote = Cache::remember('fleet.zec.php.market-rate', now()->addMinutes(5), static function (): array {
                $response = Http::acceptJson()
                    ->timeout(8)
                    ->get('https://api.coingecko.com/api/v3/simple/price', [
                        'ids' => 'zcash',
                        'vs_currencies' => 'php',
                    ]);
                $response->throw();

                $rate = $response->json('zcash.php');
                if (! is_numeric($rate) || ! is_finite((float) $rate) || (float) $rate <= 0) {
                    throw new \UnexpectedValueException('The ZEC/PHP market response did not contain a valid rate.');
                }

                return [
                    'php_per_zec' => (float) $rate,
                    'source' => 'CoinGecko',
                    'updated_at' => now()->toIso8601String(),
                ];
            });
        } catch (Throwable $error) {
            report($error);

            return response()->json(['error' => 'Live ZEC/PHP rate is unavailable. Try again shortly.'], 503)
                ->header('Cache-Control', 'no-store')
                ->header('X-Content-Type-Options', 'nosniff');
        }

        return response()->json($quote)
            ->header('Cache-Control', 'public, max-age=60')
            ->header('X-Content-Type-Options', 'nosniff');
    }

    public function handle(Request $request): JsonResponse|Response
    {
        try {
            if ($request->isMethod('get')) {
                return $this->secure($this->read($request));
            }

            return $this->secure($this->write($request));
        } catch (FleetRuleException $error) {
            return $this->secure(response()->json(['error' => $error->getMessage()], $error->status));
        } catch (QueryException $error) {
            if (str_contains(strtolower($error->getMessage()), 'unique')) {
                return $this->secure(response()->json(['error' => 'This account changed. Refresh and check its latest activity before retrying.'], 409));
            }

            report($error);

            return $this->secure(response()->json(['error' => 'Could not confirm the operation. Refresh the records before trying again.'], 500));
        } catch (Throwable $error) {
            report($error);

            return $this->secure(response()->json(['error' => 'Could not confirm the operation. Refresh the records before trying again.'], 500));
        }
    }

    private function secure(JsonResponse|Response $response): JsonResponse|Response
    {
        $response->headers->set('Cache-Control', 'private, no-store');
        $response->headers->set('X-Content-Type-Options', 'nosniff');
        $response->headers->set('Referrer-Policy', 'same-origin');

        return $response;
    }

    private function read(Request $request): JsonResponse|Response
    {
        $user = $request->user();
        $view = $request->query('view');
        $now = (int) floor(microtime(true) * 1000);

        if ($view === 'preview') {
            FleetLedger::check(! (bool) $user->is_admin, 'Member account access required.', 403);
            $member = DB::table('members')->where('user_id', $user->id)->first();
            if (! $member) {
                return response()->json(['error' => 'Your account profile is not ready yet.'], 404);
            }

            $slot = filter_var($request->query('slot'), FILTER_VALIDATE_INT, [
                'options' => ['min_range' => 0, 'max_range' => 499],
            ]);
            FleetLedger::check($slot !== false, 'Choose a bot.', 400);
            $state = FleetLedger::decodeState($member->portfolio);
            $bot = $state['fleet'][$slot] ?? null;
            FleetLedger::check(is_array($bot), 'Bot not found.', 404);
            $subscriptions = DB::table('bot_subscriptions')->where('member', $member->id)->get()->all();

            return response()->json(['earned_cents' => FleetLedger::previewEarnings($bot, $slot, $now, $subscriptions)]);
        }

        if ($view === 'transactions') {
            FleetLedger::check(! (bool) $user->is_admin, 'Member account access required.', 403);
            $member = DB::table('members')->where('user_id', $user->id)->first();
            FleetLedger::check((bool) $member, 'Your account profile is not ready yet.', 404);

            $offset = filter_var($request->query('offset', 0), FILTER_VALIDATE_INT, [
                'options' => ['min_range' => 0, 'max_range' => 100000],
            ]);
            FleetLedger::check($offset !== false, 'Choose a valid transaction page.', 400);
            $category = $request->query('category', 'all');
            FleetLedger::check(is_string($category) && in_array($category, ['all', 'credits', 'topups', 'withdrawals'], true),
                'Choose a valid transaction category.', 400);
            $search = $request->query('search', '');
            FleetLedger::check(is_string($search) && mb_strlen($search) <= 100, 'Search text is too long.', 400);

            $dateBoundary = static function (mixed $value, bool $exclusiveEnd = false): ?int {
                if ($value === null || $value === '') {
                    return null;
                }
                FleetLedger::check(is_string($value) && preg_match('/\A\d{4}-\d{2}-\d{2}\z/', $value),
                    'Choose a valid transaction date.', 400);
                $date = \DateTimeImmutable::createFromFormat('!Y-m-d', $value, new \DateTimeZone('Asia/Manila'));
                FleetLedger::check($date !== false && $date->format('Y-m-d') === $value,
                    'Choose a valid transaction date.', 400);

                return (int) $date->modify($exclusiveEnd ? '+1 day' : '0 day')->format('U') * 1000;
            };
            $from = $dateBoundary($request->query('from'));
            $to = $dateBoundary($request->query('to'), true);
            FleetLedger::check($from === null || $to === null || $from < $to,
                'The transaction date range is invalid.', 400);

            $member = $this->normalizeExpiredPremium($member, $now);
            $state = FleetLedger::decodeState($member->portfolio);
            $moves = DB::table('movements')
                ->leftJoin('audit', 'audit.operation', '=', 'movements.operation')
                ->where('movements.member', $member->id)
                ->orderByDesc('movements.id')
                ->get([
                    'movements.id',
                    'movements.label',
                    'movements.amount',
                    'movements.at',
                    'audit.ref',
                ])->all();
            $subscriptions = DB::table('bot_subscriptions')->where('member', $member->id)->get()->all();
            $entries = FleetLedger::transactions($state, $moves, $now, $subscriptions);
            $needle = mb_strtolower(trim($search));
            $filtered = array_values(array_filter($entries, static function (array $entry) use ($category, $needle, $from, $to): bool {
                $label = (string) ($entry['label'] ?? '');
                $amount = (int) ($entry['amount'] ?? 0);
                $at = (int) ($entry['at'] ?? 0);
                $ref = (string) ($entry['ref'] ?? '');

                if ($category === 'credits' && ($amount <= 0 || str_starts_with($label, 'Top-up'))
                    || $category === 'topups' && ! str_starts_with($label, 'Top-up')
                    || $category === 'withdrawals' && ! str_starts_with($label, 'Withdrawal')) {
                    return false;
                }
                if (($from !== null && $at < $from) || ($to !== null && $at >= $to)) {
                    return false;
                }

                return $needle === '' || str_contains(mb_strtolower($label), $needle)
                    || str_contains(mb_strtolower($ref), $needle);
            }));
            usort($filtered, static fn (array $left, array $right): int =>
                ((int) ($right['at'] ?? 0) <=> (int) ($left['at'] ?? 0))
                ?: strcmp((string) ($right['id'] ?? ''), (string) ($left['id'] ?? ''))
            );
            $totalCredits = array_sum(array_map(
                static fn (array $entry): int => max(0, (int) ($entry['amount'] ?? 0)),
                $filtered,
            ));
            $pageSize = 40;
            $transactions = array_slice($filtered, $offset, $pageSize);
            $nextOffset = $offset + count($transactions);

            return response()->json([
                'transactions' => $transactions,
                'summary' => ['credits' => $totalCredits, 'count' => count($filtered)],
                'nextOffset' => $nextOffset,
                'hasMore' => $nextOffset < count($filtered),
            ]);
        }

        if ($view === 'mine') {
            FleetLedger::check(! (bool) $user->is_admin, 'Member account access required.', 403);
            $member = DB::table('members')->where('user_id', $user->id)->first();
            if (! $member) {
                return response()->json(['error' => 'Your account profile is not ready yet.'], 404);
            }
            $member = $this->normalizeExpiredPremium($member, $now);
            $premiumSettings = $this->premiumSettings();
            $botSubscriptions = DB::table('bot_subscriptions')
                ->where('member', $member->id)
                ->orderBy('starts_at')
                ->get()
                ->all();
            $promotionNow = now('UTC');
            $promotions = DB::table('promotions')
                ->where('active', true)
                ->where(static fn ($query) => $query->whereNull('starts_at')->orWhere('starts_at', '<=', $promotionNow))
                ->where(static fn ($query) => $query->whereNull('ends_at')->orWhere('ends_at', '>', $promotionNow))
                ->orderBy('created_at')
                ->get(['id', 'title', 'message', 'kind', 'updated_at']);
            $promotionRevision = hash('sha256', $promotions
                ->map(static fn ($promotion) => $promotion->id.':'.$promotion->updated_at)
                ->implode('|'));
            $promotionItems = $promotions->map(static fn ($promotion) => [
                'id' => $promotion->id,
                'title' => $promotion->title,
                'message' => $promotion->message,
                'kind' => $promotion->kind,
            ])->values()->all();

            $referralCount = DB::table('users')->where('referred_by_id', $user->id)->count();
            $requestRevision = DB::table('requests')->where('member', $member->id)
                ->selectRaw('COUNT(*) AS total, COALESCE(MAX(created),0) AS created, COALESCE(MAX(reviewed),0) AS reviewed, COALESCE(MAX(confirmed_at),0) AS confirmed')
                ->first();
            $movementRevision = DB::table('movements')->where('member', $member->id)
                ->selectRaw('COUNT(*) AS total, COALESCE(MAX(at),0) AS latest')
                ->first();
            $applicationRevision = DB::table('applications')->where('member', $member->id)
                ->selectRaw('COUNT(*) AS total, COALESCE(MAX(created),0) AS latest')
                ->first();
            $auditRevision = DB::table('audit')->where('member', $member->id)
                ->selectRaw('COUNT(*) AS total, COALESCE(MAX(at),0) AS latest')
                ->first();
            $revision = implode('-', [
                $member->id,
                $member->version,
                $premiumSettings->updated_at,
                FleetLedger::day($now),
                $referralCount,
                $requestRevision->total.'-'.$requestRevision->created.'-'.$requestRevision->reviewed.'-'.$requestRevision->confirmed,
                $movementRevision->total.'-'.$movementRevision->latest,
                $applicationRevision->total.'-'.$applicationRevision->latest,
                $auditRevision->total.'-'.$auditRevision->latest,
                $promotionRevision,
                hash('sha256', implode('|', array_map(
                    static fn ($subscription) => $subscription->id.':'.(
                        (int) $subscription->starts_at <= $now && (int) $subscription->expires_at > $now ? '1' : '0'
                    ),
                    $botSubscriptions,
                ))),
            ]);
            if ($request->query('revision') === $revision) {
                return response()->json(['unchanged' => true]);
            }

            $detail = $this->memberDetail($member, $now, $user, $referralCount, $botSubscriptions);

            return response()->json($detail + [
                'revision' => $revision,
                'admin' => (bool) $user->is_admin,
                'promotions' => $promotionItems,
            ]);
        }

        if ($view === 'qr') {
            $id = $request->query('id');
            FleetLedger::check(is_string($id) && Str::isUuid($id), 'Choose a top-up request.', 400);
            $row = DB::table('requests')->where('id', $id)->first();
            FleetLedger::check((bool) ($row && $row->qr_image), 'QR code is not available yet.', 404);

            if (! $user->is_admin) {
                $memberId = DB::table('members')->where('user_id', $user->id)->value('id');
                FleetLedger::check((bool) ($memberId && $row->member === $memberId), 'Top-up request not found.', 404);
            }

            $disk = Storage::disk(config('fleet.receipts_disk'));
            FleetLedger::check($disk->exists($row->qr_image), 'QR code file is unavailable.', 404);

            return response($disk->get($row->qr_image))
                ->header('Content-Type', $disk->mimeType($row->qr_image) ?: 'application/octet-stream')
                ->header('Cache-Control', 'private, no-store')
                ->header('Content-Security-Policy', "default-src 'none'; sandbox")
                ->header('Content-Disposition', 'inline');
        }

        FleetLedger::check((bool) $user->is_admin, 'Admin access required.', 403);

        if ($view === 'payment-qr') {
            $id = $request->query('id');
            FleetLedger::check(is_string($id) && Str::isUuid($id), 'Choose a saved payment QR.', 400);
            $option = DB::table('payment_qr_codes')->where('id', $id)->first();
            FleetLedger::check((bool) $option, 'Saved payment QR was not found.', 404);

            $disk = Storage::disk(config('fleet.receipts_disk'));
            FleetLedger::check($disk->exists($option->image), 'Saved payment QR file is unavailable.', 404);

            return response($disk->get($option->image))
                ->header('Content-Type', $disk->mimeType($option->image) ?: 'application/octet-stream')
                ->header('Cache-Control', 'private, no-store')
                ->header('Content-Security-Policy', "default-src 'none'; sandbox")
                ->header('Content-Disposition', 'inline');
        }

        if ($view === 'summary') {
            return response()->json($this->overview($user->id, $now));
        }

        if ($view === 'member') {
            $member = $this->findMember($request->query('id'));

            return response()->json($this->adminMemberDetail($member, $now));
        }

        if ($view === 'receipt') {
            $id = $request->query('id');
            FleetLedger::check(is_string($id) && Str::isUuid($id), 'Choose a receipt.', 400);
            $row = DB::table('requests')->where('id', $id)->first();
            FleetLedger::check((bool) ($row && $row->receipt), 'No image attached.', 404);
            $disk = Storage::disk(config('fleet.receipts_disk'));
            FleetLedger::check($disk->exists($row->receipt), 'Receipt file unavailable.', 404);

            return response($disk->get($row->receipt))
                ->header('Content-Type', $disk->mimeType($row->receipt) ?: 'application/octet-stream')
                ->header('Cache-Control', 'private, no-store')
                ->header('Content-Security-Policy', "default-src 'none'; sandbox")
                ->header('Content-Disposition', 'inline');
        }

        if ($view === 'signal') {
            $latest = DB::table('audit')->where('notify', true)->orderByDesc('seq')->value('action');

            return response()->json(['message' => $latest ? $latest.' · Open your admin inbox.' : 'New fleet activity.']);
        }

        if (in_array($view, ['audit', 'alerts'], true)) {
            $before = filter_var($request->query('before'), FILTER_VALIDATE_INT);
            FleetLedger::check($before !== false && $before > 0, 'Choose a valid activity cursor.');
            $query = DB::table('audit')->selectRaw(self::AUDIT_COLUMNS)->where('seq', '<', $before);
            if ($view === 'alerts') {
                $query->where('notify', true);
            }

            return response()->json($query->orderByDesc('seq')->limit(75)->get());
        }

        FleetLedger::check(false, 'Unknown view.', 404);
    }

    private function write(Request $request): JsonResponse
    {
        $contentType = strtolower(trim(explode(';', (string) $request->header('Content-Type'))[0]));
        FleetLedger::check($contentType === 'application/json', 'Invalid request format.', 403);
        FleetLedger::check($request->header('X-Fleet-Request') === '1', 'Invalid request format.', 403);
        $rawBody = $request->getContent();
        FleetLedger::check(strlen($rawBody) <= 2_850_000, 'Request data is too large.', 413);
        $origin = $request->header('Origin');
        $originParts = is_string($origin) ? parse_url($origin) : false;
        $originPort = is_array($originParts)
            ? ($originParts['port'] ?? (($originParts['scheme'] ?? null) === 'https' ? 443 : 80))
            : null;
        FleetLedger::check(
            is_array($originParts)
                && ($originParts['scheme'] ?? null) === $request->getScheme()
                && ($originParts['host'] ?? null) === $request->getHost()
                && $originPort === $request->getPort()
                && ! isset($originParts['user'], $originParts['pass'], $originParts['path'], $originParts['query'], $originParts['fragment']),
            'Please reload this site and try again.',
            403
        );

        $body = json_decode($rawBody, true);
        FleetLedger::check(is_array($body) && isset($body['action']), 'Invalid form data.');
        FleetLedger::check(is_string($body['key'] ?? null) && Str::isUuid($body['key']), 'A unique operation ID is required.');

        $user = $request->user();
        $adminActions = [
            'adjust', 'grant', 'review', 'upload_qr', 'upload_default_qr', 'use_payment_qr',
            'create_payment_qr', 'set_payment_qr_active',
        ];
        $adminActions[] = 'configure_premium';
        $userActions = [
            'signin', 'rename', 'payout', 'claim', 'spin', 'gift', 'activate', 'request', 'transfer',
            'confirm_topup', 'cancel_topup', 'request_premium', 'purchase_premium', 'subscribe_bot', 'confirm_premium', 'cancel_premium',
            'set_cpu_capacity', 'apply', 'import_legacy_profile',
        ];
        $settingActions = ['seen', 'subscribe', 'unsubscribe'];
        $admin = in_array($body['action'], $adminActions, true);
        $setting = in_array($body['action'], $settingActions, true);
        FleetLedger::check($admin || $setting || in_array($body['action'], $userActions, true), 'Unknown operation.');
        FleetLedger::check(! (bool) $user->is_admin || $admin || $setting, 'Member account access required.', 403);
        FleetLedger::check(! ($admin || $body['action'] === 'seen') || (bool) $user->is_admin, 'Admin access required.', 403);

        if ($body['action'] === 'configure_premium') {
            return $this->configurePremium($user->id, $body);
        }

        if (in_array($body['action'], ['create_payment_qr', 'set_payment_qr_active'], true)) {
            return $this->managePaymentQr($user, $body, $user->id.':'.$body['key']);
        }

        if ($setting) {
            return $this->notificationSetting($user->id, $body);
        }

        $operation = $user->id.':'.$body['key'];
        $duplicate = DB::table('audit')->where('operation', $operation)->value('seq');
        if ($duplicate) {
            return response()->json(['duplicate' => true]);
        }

        $receiptPath = null;
        $qrPath = null;
        $notifyAdminsOfPayment = false;
        try {
            try {
                $result = DB::transaction(function () use ($body, $user, $admin, $operation, &$receiptPath, &$qrPath, &$notifyAdminsOfPayment): array {
                    $now = (int) floor(microtime(true) * 1000);
                    $memberQuery = DB::table('members')->where('user_id', $user->id);
                    if ($admin) {
                        FleetLedger::check(is_string($body['member'] ?? null) && Str::isUuid($body['member']), 'Choose a member.');
                        $memberQuery = DB::table('members')->where('id', $body['member']);
                    }
                    $member = $memberQuery->lockForUpdate()->first();

                    if (! $member && $body['action'] === 'signin' && ! $admin) {
                        $memberId = (string) Str::uuid();
                        $state = FleetLedger::newState();
                        DB::table('members')->insert([
                            'id' => $memberId,
                            'user_id' => $user->id,
                            'name' => 'Pilot',
                            'email' => $user->email,
                            'created' => $now,
                            'login' => $now,
                            'version' => 1,
                            'portfolio' => json_encode($state, JSON_THROW_ON_ERROR),
                        ]);
                        DB::table('audit')->insert([
                            'operation' => $operation,
                            'actor' => $user->email,
                            'role' => 'Member',
                            'member' => $memberId,
                            'version' => 1,
                            'action' => 'Registered',
                            'description' => 'Account created',
                            'amount' => 5000,
                            'ref' => '',
                            'at' => $now,
                            'notify' => true,
                        ]);
                        DB::table('movements')->insert([
                            'member' => $memberId,
                            'operation' => $operation,
                            'label' => 'Welcome credit',
                            'amount' => 5000,
                            'at' => $now,
                        ]);

                        return ['action' => 'Registered', 'value' => 5000, 'ref' => ''];
                    }

                    FleetLedger::check((bool) $member, 'Your account profile is not ready yet.', 404);
                    if ($body['action'] !== 'signin') {
                        FleetLedger::check($admin || ($body['account'] ?? null) === $member->id, 'Session changed. Please sign in again.', 401);
                        FleetLedger::check(isset($body['version']) && (int) $body['version'] === (int) $member->version, 'This account changed. Refresh and check its latest activity before retrying.', 409);
                    }

                    $reviewRequest = null;
                    if (in_array($body['action'], ['review', 'confirm_topup', 'cancel_topup', 'confirm_premium', 'cancel_premium'], true)) {
                        FleetLedger::check(is_string($body['request'] ?? null) && Str::isUuid($body['request']), 'Choose a payment request.');
                        $reviewRequest = DB::table('requests')->where('id', $body['request'])->where('member', $member->id)->lockForUpdate()->first();
                    }

                    if (in_array($body['action'], ['upload_qr', 'upload_default_qr', 'use_payment_qr'], true)) {
                        return $this->uploadTopupQr(
                            $member,
                            $user,
                            $body,
                            $operation,
                            $now,
                            $qrPath,
                            $body['action'] === 'upload_default_qr',
                            $body['action'] === 'use_payment_qr' ? ($body['payment_qr_id'] ?? null) : null,
                        );
                    }

                    if ($body['action'] === 'request') {
                        $pending = DB::table('requests')->where('member', $member->id)->where('status', 'pending')->count();
                        FleetLedger::check($pending < 20, 'Wait for pending requests to be reviewed.', 409);
                    }
                    if ($body['action'] === 'apply') {
                        $last = DB::table('applications')->where('member', $member->id)->orderByDesc('created')->value('created');
                        FleetLedger::check(! $last || FleetLedger::day((int) $last) < FleetLedger::day($now), 'You already applied today.', 409);
                    }

                    $state = FleetLedger::decodeState($member->portfolio);
                    $botSubscriptions = DB::table('bot_subscriptions')
                        ->where('member', $member->id)
                        ->orderBy('starts_at')
                        ->get()
                        ->all();
                    $name = $member->name;
                    $premiumSettings = (array) $this->premiumSettings();
                    $outcome = FleetLedger::apply(
                        $state,
                        $body,
                        $now,
                        $reviewRequest,
                        $member->id,
                        $name,
                        $premiumSettings,
                        $botSubscriptions,
                    );
                    $version = (int) $member->version + 1;
                    $stateJson = json_encode($state, JSON_THROW_ON_ERROR);

                    DB::table('audit')->insert([
                        'operation' => $operation,
                        'actor' => $user->email,
                        'role' => $admin ? 'Admin' : 'Member',
                        'member' => $member->id,
                        'version' => $version,
                        'action' => $outcome['action'],
                        'description' => $outcome['description'],
                        'amount' => $outcome['value'],
                        'ref' => $outcome['ref'],
                        'at' => $now,
                        'notify' => $outcome['notify'],
                    ]);
                    $memberUpdate = [
                        'portfolio' => $stateJson,
                        'name' => $name,
                        'email' => $user->email,
                        'login' => $body['action'] === 'signin' ? $now : $member->login,
                        'version' => $version,
                    ];
                    if ($outcome['premiumApproval'] !== null) {
                        $memberUpdate['premium_until'] = max((int) ($member->premium_until ?? 0), $now)
                            + $outcome['premiumApproval']['days'] * 86_400_000;
                        $memberUpdate['premium_capacity'] = min(
                            $outcome['premiumApproval']['capacity'],
                            (int) $premiumSettings['capacity_limit'],
                        );
                    }
                    DB::table('members')->where('id', $member->id)->where('version', $member->version)->update($memberUpdate);

                    if ($outcome['botSubscription'] !== null) {
                        DB::table('bot_subscriptions')->insert([
                            'member' => $member->id,
                            'bot_unit' => $outcome['botSubscription']['unit'],
                            'bot_index' => $outcome['botSubscription']['index'],
                            'starts_at' => $outcome['botSubscription']['starts_at'],
                            'expires_at' => $outcome['botSubscription']['expires_at'],
                            'amount' => $outcome['botSubscription']['price'],
                        ]);
                    }

                    if ($body['action'] === 'transfer') {
                        $recipientId = (string) $body['recipient'];
                        FleetLedger::check($recipientId !== $member->id, 'Choose another Zcash member.', 409);
                        $recipient = DB::table('members')->where('id', $recipientId)->lockForUpdate()->first();
                        FleetLedger::check((bool) $recipient, 'Zcash member was not found.', 404);
                        $recipientState = FleetLedger::decodeState($recipient->portfolio);
                        $recipientState['base'] += -$outcome['value'];
                        $recipientVersion = (int) $recipient->version + 1;
                        DB::table('members')->where('id', $recipient->id)->where('version', $recipient->version)->update([
                            'portfolio' => json_encode($recipientState, JSON_THROW_ON_ERROR),
                            'version' => $recipientVersion,
                        ]);
                        DB::table('audit')->insert([
                            'operation' => $operation.':received',
                            'actor' => $user->email,
                            'role' => 'Member',
                            'member' => $recipient->id,
                            'version' => $recipientVersion,
                            'action' => 'Received balance transfer',
                            'description' => 'ZEC credits',
                            'amount' => -$outcome['value'],
                            'ref' => $member->id,
                            'at' => $now,
                            'notify' => true,
                        ]);
                        DB::table('movements')->insert([
                            'member' => $recipient->id,
                            'operation' => $operation.':received',
                            'label' => 'Received balance transfer',
                            'amount' => -$outcome['value'],
                            'at' => $now,
                        ]);
                    }

                    foreach ($outcome['movement'] as [$label, $amount]) {
                        DB::table('movements')->insert([
                            'member' => $member->id,
                            'operation' => $operation,
                            'label' => $label,
                            'amount' => $amount,
                            'at' => $now,
                        ]);
                    }

                    if ($outcome['application']) {
                        DB::table('applications')->insert([
                            'id' => $outcome['application']['id'],
                            'member' => $member->id,
                            ...$outcome['application'],
                            'created' => $now,
                        ]);
                    }
                    if ($outcome['decision']) {
                        DB::table('requests')->where('id', $outcome['ref'])->where('member', $member->id)->where('status', 'pending')->update([
                            'status' => $outcome['decision'],
                            'reviewed' => $now,
                            'reason' => $outcome['description'],
                        ]);
                    }
                    if ($outcome['confirmation']) {
                        $confirmationUpdate = ['confirmed' => true, 'confirmed_at' => $now];
                        if ($body['action'] === 'confirm_premium') {
                            [$bytes] = $this->decodeImage($body['image'] ?? null);
                            $receiptPath = 'receipts/'.$outcome['ref'];
                            $stored = Storage::disk(config('fleet.receipts_disk'))->put($receiptPath, $bytes, ['visibility' => 'private']);
                            FleetLedger::check($stored, 'Could not store the payment proof.', 503);
                            $confirmationUpdate['receipt'] = $receiptPath;
                        }
                        $updatedRequest = DB::table('requests')
                            ->where('id', $outcome['ref'])
                            ->where('member', $member->id)
                            ->where('status', 'pending')
                            ->where('confirmed', false)
                            ->update($confirmationUpdate);
                        FleetLedger::check($updatedRequest === 1, 'Top-up request changed. Refresh and try again.', 409);
                    }
                    if ($outcome['cancellation']) {
                        $updatedRequest = DB::table('requests')
                            ->where('id', $outcome['ref'])
                            ->where('member', $member->id)
                            ->where('status', 'pending')
                            ->where('confirmed', false)
                            ->update([
                                'status' => 'cancelled',
                                'reviewed' => $now,
                                'reason' => 'Cancelled by member',
                            ]);
                        FleetLedger::check($updatedRequest === 1, 'Payment request changed. Refresh and try again.', 409);
                    }
                    if ($outcome['newRequest']) {
                        $notifyAdminsOfPayment = in_array($outcome['newRequest']['kind'], ['deposit', 'subscription'], true);
                        $requestImage = $body['image'] ?? null;
                        FleetLedger::check(! $requestImage || $outcome['newRequest']['kind'] === 'deposit',
                            'Payment proof can only be submitted after the admin provides a QR code.');
                        if ($requestImage) {
                            [$bytes] = $this->decodeImage($requestImage);
                            $receiptPath = 'receipts/'.$outcome['ref'];
                            $stored = Storage::disk(config('fleet.receipts_disk'))->put($receiptPath, $bytes, ['visibility' => 'private']);
                            FleetLedger::check($stored, 'Could not store the receipt image.', 503);
                        }
                        DB::table('requests')->insert([
                            'id' => $outcome['newRequest']['id'],
                            'member' => $member->id,
                            'kind' => $outcome['newRequest']['kind'],
                            'amount' => $outcome['newRequest']['amount'],
                            'channel' => $outcome['newRequest']['channel'],
                            'account_number' => $outcome['newRequest']['account_number'],
                            'note' => $outcome['newRequest']['note'],
                            'receipt' => $receiptPath,
                            'qr_image' => null,
                            'qr_required' => in_array($outcome['newRequest']['kind'], ['deposit', 'subscription'], true),
                            'confirmed' => false,
                            'confirmed_at' => null,
                            'status' => 'pending',
                            'created' => $now,
                            'subscription_days' => $outcome['newRequest']['subscription_days'] ?? null,
                            'subscription_capacity' => $outcome['newRequest']['subscription_capacity'] ?? null,
                        ]);
                    }

                    if (! $admin && $body['action'] === 'activate') {
                        $this->creditReferralCommission($user, $body, $outcome, $operation, $now);
                    }

                    $response = [
                        'action' => $outcome['action'],
                        'value' => $outcome['value'],
                        'ref' => $outcome['ref'],
                    ];
                    if ($body['action'] === 'import_legacy_profile') {
                        $response['botCount'] = $outcome['importedBotCount'];
                    }

                    return $response;
                });
            } catch (QueryException $error) {
                if (str_contains(strtolower($error->getMessage()), 'unique')
                    && DB::table('audit')->where('operation', $operation)->exists()) {
                    if ($receiptPath) {
                        Storage::disk(config('fleet.receipts_disk'))->delete($receiptPath);
                        $receiptPath = null;
                    }
                    if ($qrPath) {
                        Storage::disk(config('fleet.receipts_disk'))->delete($qrPath);
                        $qrPath = null;
                    }

                    return response()->json(['duplicate' => true]);
                }

                throw $error;
            }
        } catch (Throwable $error) {
            if ($receiptPath) {
                Storage::disk(config('fleet.receipts_disk'))->delete($receiptPath);
            }
            if ($qrPath) {
                Storage::disk(config('fleet.receipts_disk'))->delete($qrPath);
            }
            throw $error;
        }

        if ($notifyAdminsOfPayment) {
            $subscriptionRequest = ($body['action'] ?? '') === 'request_premium';
            app(FleetPushNotifier::class)->sendToAdmins(
                $subscriptionRequest ? 'New Premium subscription request' : 'New deposit request',
                'A member submitted a '.($subscriptionRequest ? 'Premium subscription' : 'deposit')
                    .' request for PHP '.number_format($result['value'] / 100, 2).'.',
                '/admin#wallet',
                ($subscriptionRequest ? 'premium-' : 'deposit-').$result['ref'],
            );
        }

        return response()->json($result);
    }

    private function notificationSetting(int $userId, array $body): JsonResponse
    {
        FleetLedger::check(in_array($body['action'], ['seen', 'subscribe', 'unsubscribe'], true), 'Unknown operation.');

        if ($body['action'] === 'seen') {
            FleetLedger::check((bool) DB::table('users')->where('id', $userId)->value('is_admin'), 'Admin access required.', 403);
            FleetLedger::check(is_int($body['seq'] ?? null) && $body['seq'] >= 0);
            $seen = (int) DB::table('users')->where('id', $userId)->value('seen');
            $latest = (int) (DB::table('audit')->max('seq') ?? 0);
            DB::table('users')->where('id', $userId)->update(['seen' => max($seen, min($body['seq'], $latest))]);

            return response()->json(['ok' => true]);
        }

        FleetLedger::check($body['action'] === 'unsubscribe' || is_array($body['keys'] ?? null), 'Invalid notification keys.');
        $keys = $body['keys'] ?? [];
        $p256dh = $keys['p256dh'] ?? null;
        $auth = $keys['auth'] ?? null;
        FleetLedger::check(
            $body['action'] === 'unsubscribe'
                || (is_string($p256dh) && preg_match('/\A[A-Za-z0-9_-]{80,200}\z/', $p256dh)
                    && is_string($auth) && preg_match('/\A[A-Za-z0-9_-]{16,64}\z/', $auth)),
            'Invalid notification encryption keys.'
        );

        $endpoint = $body['endpoint'] ?? null;
        FleetLedger::check(is_string($endpoint) && strlen($endpoint) <= 2048, 'Invalid notification endpoint.');
        $parts = parse_url($endpoint);
        $host = is_array($parts) ? strtolower((string) ($parts['host'] ?? '')) : '';
        $allowedHost = in_array($host, ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com'], true)
            || str_ends_with($host, '.notify.windows.com')
            || str_ends_with($host, '.push.apple.com');
        FleetLedger::check(
            is_array($parts)
                && ($parts['scheme'] ?? null) === 'https'
                && $allowedHost
                && strlen((string) ($parts['path'] ?? '')) > 2
                && ! isset($parts['user'], $parts['pass'], $parts['port'], $parts['fragment']),
            'This notification provider is not supported.'
        );

        if ($body['action'] === 'subscribe') {
            $endpointHash = hash('sha256', $endpoint);
            DB::table('push_devices')->updateOrInsert(
                ['endpoint_hash' => $endpointHash],
                [
                    'endpoint' => $endpoint,
                    'user_id' => $userId,
                    'p256dh' => $p256dh,
                    'auth' => $auth,
                    'content_encoding' => 'aes128gcm',
                    'created' => (int) floor(microtime(true) * 1000),
                ]
            );
        } else {
            DB::table('push_devices')->where('endpoint_hash', hash('sha256', $endpoint))->where('user_id', $userId)->delete();
        }

        return response()->json(['ok' => true]);
    }

    private function configurePremium(int $adminId, array $body): JsonResponse
    {
        $durationDays = filter_var($body['duration_days'] ?? null, FILTER_VALIDATE_INT);
        FleetLedger::check($durationDays !== false && $durationDays >= 1 && $durationDays <= 3650,
            'Premium duration must be from 1 to 3,650 days.');

        $capacityLimit = filter_var($body['capacity_limit'] ?? null, FILTER_VALIDATE_INT);
        FleetLedger::check($capacityLimit !== false && $capacityLimit >= 51 && $capacityLimit <= 100,
            'Premium CPU capacity must be from 51% to 100%.');

        $this->premiumSettings();
        DB::table('premium_settings')->where('id', 1)->update([
            'duration_days' => $durationDays,
            'capacity_limit' => $capacityLimit,
            'updated_by' => $adminId,
            'updated_at' => (int) floor(microtime(true) * 1000),
        ]);

        return response()->json(['action' => 'Premium settings saved']);
    }

    private function managePaymentQr(object $user, array $body, string $operation): JsonResponse
    {
        if ($body['action'] === 'set_payment_qr_active') {
            $id = $body['id'] ?? null;
            FleetLedger::check(is_string($id) && Str::isUuid($id), 'Choose a saved payment QR.');
            FleetLedger::check(is_bool($body['active'] ?? null), 'Choose whether the QR option is active.');
            $option = DB::table('payment_qr_codes')->where('id', $id)->first();
            FleetLedger::check((bool) $option, 'Saved payment QR was not found.', 404);
            $updated = DB::table('payment_qr_codes')->where('id', $id)->update([
                'active' => $body['active'],
                'updated_by' => $user->id,
                'updated_at' => now(),
            ]);
            FleetLedger::check($updated === 1, 'Payment QR option could not be updated.', 503);

            return response()->json(['action' => $body['active'] ? 'Payment QR enabled' : 'Payment QR paused']);
        }

        $existing = DB::table('payment_qr_codes')->where('operation', $operation)->first();
        if ($existing) {
            return response()->json(['duplicate' => true, 'id' => $existing->id]);
        }

        $name = FleetLedger::field($body['name'] ?? null, 2, 80, 'QR label');
        [$bytes, $mime] = $this->decodeImage($body['image'] ?? null);
        $extension = match ($mime) {
            'image/png' => 'png',
            'image/jpeg' => 'jpg',
            'image/webp' => 'webp',
            default => '',
        };
        FleetLedger::check($extension !== '', 'Use a PNG, JPG or WebP QR image.');

        $id = (string) Str::uuid();
        $imagePath = 'payment-qr-library/'.$id.'.'.$extension;
        $disk = Storage::disk(config('fleet.receipts_disk'));
        FleetLedger::check($disk->put($imagePath, $bytes, ['visibility' => 'private']), 'Could not store the QR image.', 503);

        try {
            DB::table('payment_qr_codes')->insert([
                'id' => $id,
                'name' => $name,
                'image' => $imagePath,
                'active' => true,
                'operation' => $operation,
                'created_by' => $user->id,
                'updated_by' => $user->id,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        } catch (Throwable $error) {
            $disk->delete($imagePath);
            throw $error;
        }

        return response()->json(['action' => 'Payment QR saved', 'id' => $id]);
    }

    private function premiumSettings(): object
    {
        $settings = DB::table('premium_settings')->where('id', 1)->first();
        if (! $settings) {
            throw new \RuntimeException('Premium settings are unavailable.');
        }

        return $settings;
    }

    private function normalizeExpiredPremium(object $member, int $now): object
    {
        if ((int) ($member->premium_until ?? 0) <= 0
            || (int) $member->premium_until > $now
            || ((int) $member->cpu_capacity <= 50 && (int) $member->premium_capacity <= 50)) {
            return $member;
        }

        DB::table('members')
            ->where('id', $member->id)
            ->where('version', $member->version)
            ->where('premium_until', '<=', $now)
            ->update([
                'cpu_capacity' => min(50, (int) $member->cpu_capacity),
                'premium_capacity' => 50,
                'version' => DB::raw('version + 1'),
            ]);

        return DB::table('members')->where('id', $member->id)->first() ?? $member;
    }

    private function overview(int $adminId, int $now): array
    {
        $members = DB::table('members')->orderByDesc('created')->get();
        $counts = array_fill(0, count(FleetLedger::NAMES), 0);
        foreach ($members as $member) {
            $state = FleetLedger::decodeState($member->portfolio);
            foreach ($state['fleet'] as $bot) {
                if (FleetLedger::day($now) < $bot['start'] + FleetLedger::TERM) {
                    $counts[$bot['i']]++;
                }
            }
        }
        $latest = fn (bool $alerts) => DB::table('audit')->selectRaw(self::AUDIT_COLUMNS)
            ->when($alerts, fn ($query) => $query->where('notify', true))
            ->orderByDesc('seq')->limit(75)->get();
        $events = $latest(false);
        $alerts = $latest(true);
        $seen = (int) DB::table('users')->where('id', $adminId)->value('seen');
        $subscriptionsByMember = DB::table('bot_subscriptions')->get()->groupBy('member');

        return [
            'counts' => $counts,
            'members' => $members->map(fn ($member) => FleetLedger::summary(
                $member,
                $now,
                $subscriptionsByMember->get($member->id, collect())->all(),
            )),
            'requests' => $this->requestRows(),
            'applications' => DB::table('applications')->orderByDesc('created')->get(),
            'events' => $events,
            'alerts' => $alerts,
            'seen' => $seen,
            'unread' => DB::table('audit')->where('notify', true)->where('seq', '>', $seen)->count(),
            'names' => FleetLedger::NAMES,
            'costs' => FleetLedger::COSTS,
            'premiumSettings' => $this->premiumSettings(),
            'paymentQrs' => DB::table('payment_qr_codes')
                ->orderByDesc('created_at')
                ->get(['id', 'name', 'active', 'created_at']),
            'day' => FleetLedger::day($now),
            'key' => app(FleetPushNotifier::class)->publicKey(),
        ];
    }

    private function memberDetail(object $member, int $now, object $user, int $referralCount, array $botSubscriptions): array
    {
        $member = $this->normalizeExpiredPremium($member, $now);
        $moves = DB::table('movements')->where('member', $member->id)->orderByDesc('id')->get()->all();
        $requests = $this->requestRows($member->id);
        $premiumSettings = $this->premiumSettings();
        $premiumActive = (int) ($member->premium_until ?? 0) > $now;
        $premiumRequest = $requests->first(fn ($request) => $request->kind === 'subscription');
        $applications = DB::table('applications')->where('member', $member->id)->orderByDesc('created')->get();
        $state = FleetLedger::decodeState($member->portfolio);
        $referredUserIds = DB::table('users')->where('referred_by_id', $user->id)->pluck('id');
        $referredMemberIds = DB::table('members')->whereIn('user_id', $referredUserIds)->pluck('id');
        $referralActivations = $referredMemberIds->isEmpty()
            ? 0
            : DB::table('audit')->whereIn('member', $referredMemberIds)->where('action', 'Activated bot')->count();
        $referralCommission = DB::table('movements')
            ->where('member', $member->id)
            ->where('label', 'like', 'Referral commission · %')
            ->sum('amount');
        $pilot = FleetLedger::publicView($member, $moves, $now, $botSubscriptions);
        $pilot['referralCode'] = $user->referral_code;
        $pilot['referralCount'] = $referralCount;
        $pilot['referralActivations'] = $referralActivations;
        $pilot['referralCommission'] = (int) $referralCommission / 100;
        foreach ($pilot['fleet'] as &$bot) {
            $bot['cpuCapacityLimit'] = $bot['subscriptionActive']
                ? min(100, (int) $premiumSettings->capacity_limit)
                : 50;
            $storedCapacity = array_key_exists('cpuCapacity', $bot)
                ? (int) $bot['cpuCapacity']
                : min(50, (int) $member->cpu_capacity);
            $bot['cpuCapacity'] = min($storedCapacity, $bot['cpuCapacityLimit']);
        }
        unset($bot);
        $pilot['cpuCapacity'] = $pilot['fleet'][0]['cpuCapacity'] ?? 50;
        $pilot['premiumActive'] = $premiumActive;
        $pilot['premiumUntil'] = $member->premium_until ? (int) $member->premium_until : null;
        $pilot['premiumCapacity'] = $premiumActive
            ? min((int) $member->premium_capacity, (int) $premiumSettings->capacity_limit)
            : 50;
        $pilot['premiumCapacityLimit'] = (int) $premiumSettings->capacity_limit;
        $pilot['botSubscriptionPercent'] = FleetLedger::BOT_SUBSCRIPTION_PERCENT;
        $pilot['premiumDurationDays'] = (int) $premiumSettings->duration_days;
        $pilot['premiumRequest'] = $premiumRequest;

        return [
            'pilot' => $pilot,
            'version' => (int) $member->version,
            'id' => $member->id,
            'referralCount' => $referralCount,
            'requests' => $requests,
            'applications' => $applications,
            'day' => FleetLedger::day($now),
            'pushKey' => app(FleetPushNotifier::class)->publicKey(),
        ];
    }

    private function creditReferralCommission(object $user, array $body, array $outcome, string $operation, int $now): void
    {
        $inviterId = DB::table('users')->where('id', $user->id)->value('referred_by_id');
        if (! $inviterId) {
            return;
        }

        $inviterUser = DB::table('users')->where('id', $inviterId)->lockForUpdate()->first();
        FleetLedger::check((bool) ($inviterUser && ! $inviterUser->is_admin), 'Referral account is unavailable. Please contact support.', 409);

        $inviter = DB::table('members')->where('user_id', $inviterId)->lockForUpdate()->first();
        FleetLedger::check((bool) $inviter, 'Referral wallet is unavailable. Please contact support.', 409);

        $botIndex = $body['bot'];
        $amount = intdiv(FleetLedger::COSTS[$botIndex] * 100 * FleetLedger::REFERRAL_PERCENT, 100);
        $state = FleetLedger::decodeState($inviter->portfolio);
        $state['base'] += $amount;
        $version = (int) $inviter->version + 1;
        $referralOperation = $operation.':referral';
        $description = FleetLedger::NAMES[$botIndex].' activation · '.FleetLedger::REFERRAL_PERCENT.'% virtual commission';

        DB::table('audit')->insert([
            'operation' => $referralOperation,
            'actor' => $user->email,
            'role' => 'Member',
            'member' => $inviter->id,
            'version' => $version,
            'action' => 'Referral commission',
            'description' => $description,
            'amount' => $amount,
            'ref' => $outcome['ref'],
            'at' => $now,
            'notify' => false,
        ]);

        $updated = DB::table('members')
            ->where('id', $inviter->id)
            ->where('version', $inviter->version)
            ->update([
                'portfolio' => json_encode($state, JSON_THROW_ON_ERROR),
                'version' => $version,
            ]);
        FleetLedger::check($updated === 1, 'Referral wallet changed. Please retry the activation.', 409);

        DB::table('movements')->insert([
            'member' => $inviter->id,
            'operation' => $referralOperation,
            'label' => 'Referral commission · '.FleetLedger::NAMES[$botIndex],
            'amount' => $amount,
            'at' => $now,
        ]);
    }

    private function uploadTopupQr(
        object $member,
        object $user,
        array $body,
        string $operation,
        int $now,
        ?string &$qrPath,
        bool $useSavedQr = false,
        mixed $paymentQrId = null,
    ): array
    {
        FleetLedger::check(is_string($body['request'] ?? null) && Str::isUuid($body['request']), 'Choose a payment request.');
        $request = DB::table('requests')
            ->where('id', $body['request'])
            ->where('member', $member->id)
            ->lockForUpdate()
            ->first();
        FleetLedger::check((bool) ($request
            && in_array($request->kind, ['deposit', 'subscription'], true)
            && $request->status === 'pending'
            && ($request->qr_required || $request->kind === 'deposit')), 'Payment request is unavailable.', 409);
        FleetLedger::check(! $request->qr_image, 'A QR code is already attached to this request.', 409);

        $image = $body['image'] ?? null;
        $selectedQrName = '';
        if ($paymentQrId !== null) {
            FleetLedger::check(is_string($paymentQrId) && Str::isUuid($paymentQrId), 'Choose a saved payment QR.');
            $savedOption = DB::table('payment_qr_codes')
                ->where('id', $paymentQrId)
                ->where('active', true)
                ->first();
            FleetLedger::check((bool) $savedOption, 'This payment QR option is no longer available.', 409);
            $disk = Storage::disk(config('fleet.receipts_disk'));
            FleetLedger::check($disk->exists($savedOption->image), 'Saved payment QR file is unavailable.', 404);
            $mime = $disk->mimeType($savedOption->image);
            $savedImage = $disk->get($savedOption->image);
            FleetLedger::check(is_string($mime) && is_string($savedImage), 'Could not read the saved payment QR image.', 503);
            $image = 'data:'.$mime.';base64,'.base64_encode($savedImage);
            $selectedQrName = $savedOption->name;
        } elseif ($useSavedQr) {
            FleetLedger::check($request->channel === 'InstaPay', 'The saved QR code is only available for InstaPay requests.', 409);
            $savedQrPath = resource_path('images/instapay-qr.png');
            FleetLedger::check(is_file($savedQrPath) && is_readable($savedQrPath), 'The saved InstaPay QR image is unavailable.', 503);
            $savedQr = file_get_contents($savedQrPath);
            FleetLedger::check($savedQr !== false, 'Could not read the saved InstaPay QR image.', 503);
            $image = 'data:image/png;base64,'.base64_encode($savedQr);
        }

        [$bytes, $mime] = $this->decodeImage($image);
        $extension = match ($mime) {
            'image/png' => 'png',
            'image/jpeg' => 'jpg',
            'image/webp' => 'webp',
            default => '',
        };
        FleetLedger::check($extension !== '', 'Use a PNG, JPG or WebP QR image.');

        $qrPath = ($request->kind === 'subscription' ? 'premium-qr/' : 'topup-qr/').$request->id.'.'.$extension;
        $disk = Storage::disk(config('fleet.receipts_disk'));
        FleetLedger::check($disk->put($qrPath, $bytes, ['visibility' => 'private']), 'Could not store the QR image.', 503);

        $updatedRequest = DB::table('requests')
            ->where('id', $request->id)
            ->where('status', 'pending')
            ->whereNull('qr_image')
            ->update(['qr_image' => $qrPath]);
        FleetLedger::check($updatedRequest === 1, 'Top-up request changed. Refresh and try again.', 409);

        $version = (int) $member->version + 1;
        DB::table('audit')->insert([
            'operation' => $operation,
            'actor' => $user->email,
            'role' => 'Admin',
            'member' => $member->id,
            'version' => $version,
            'action' => $paymentQrId !== null
                ? 'Saved payment QR sent'
                : ($request->kind === 'subscription' ? 'Premium payment QR uploaded' : 'Top-up QR uploaded'),
            'description' => $selectedQrName !== ''
                ? 'Admin sent saved QR option: '.$selectedQrName
                : 'Admin uploaded a QR image for the pending payment request',
            'amount' => 0,
            'ref' => $request->id,
            'at' => $now,
            'notify' => false,
        ]);
        $updatedMember = DB::table('members')
            ->where('id', $member->id)
            ->where('version', $member->version)
            ->update(['version' => $version]);
        FleetLedger::check($updatedMember === 1, 'Member record changed. Refresh and try again.', 409);

        return [
            'action' => $paymentQrId !== null
                ? 'Saved payment QR sent'
                : ($request->kind === 'subscription' ? 'Payment QR uploaded' : 'QR uploaded'),
            'value' => 0,
            'ref' => $request->id,
        ];
    }

    private function adminMemberDetail(object $member, int $now): array
    {
        $state = FleetLedger::decodeState($member->portfolio);
        $moves = DB::table('movements')->where('member', $member->id)->orderByDesc('id')->get()->all();
        $subscriptions = DB::table('bot_subscriptions')->where('member', $member->id)->get()->all();

        return FleetLedger::summary($member, $now, $subscriptions) + [
            'requests' => $this->requestRows($member->id),
            'applications' => DB::table('applications')->where('member', $member->id)->orderByDesc('created')->get(),
            'signins' => DB::table('audit')->select(['at', 'action'])->where('member', $member->id)->whereIn('action', ['Registered', 'Signed in'])->orderByDesc('seq')->get(),
            'fleet' => $state['fleet'],
            'transactions' => FleetLedger::transactions($state, $moves, $now, $subscriptions),
            'day' => FleetLedger::day($now),
        ];
    }

    private function findMember(mixed $id): object
    {
        FleetLedger::check(is_string($id) && Str::isUuid($id), 'Choose a member.');
        $member = DB::table('members')->where('id', $id)->first();
        FleetLedger::check((bool) $member, 'Member not found.', 404);

        return $member;
    }

    private function requestRows(?string $memberId = null): Collection
    {
        return DB::table('requests')
            ->selectRaw('id,member,kind,amount,channel,account_number,note,subscription_days,subscription_capacity,receipt IS NOT NULL AS attached,qr_image IS NOT NULL AS qr_uploaded,qr_required,confirmed,status,created,reviewed,reason')
            ->when($memberId, fn ($query) => $query->where('member', $memberId))
            ->orderByDesc('created')
            ->get()
            ->each(static function (object $request): void {
                if ($request->kind === 'deposit' && $request->status === 'pending') {
                    $request->qr_required = true;
                }
            });
    }

    private function decodeImage(mixed $value): array
    {
        FleetLedger::check(is_string($value) && strlen($value) < 2_820_000, 'Use a PNG, JPEG or WebP image under 2 MB.');
        if (! preg_match('/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+\/=]+)$/', $value, $matches)) {
            FleetLedger::check(false, 'Use a PNG, JPEG or WebP image.');
        }
        $bytes = base64_decode($matches[2], true);
        FleetLedger::check($bytes !== false && strlen($bytes) > 16 && strlen($bytes) <= 2 * 1024 * 1024, 'Invalid receipt image.');
        $mime = (new \finfo(FILEINFO_MIME_TYPE))->buffer($bytes);
        FleetLedger::check($mime === 'image/'.$matches[1] || ($matches[1] === 'jpeg' && $mime === 'image/jpeg'), 'Invalid receipt image.');
        FleetLedger::check(@getimagesizefromstring($bytes) !== false, 'Invalid receipt image.');

        return [$bytes, $mime];
    }
}

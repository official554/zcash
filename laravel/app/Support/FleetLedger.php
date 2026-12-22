<?php

namespace App\Support;

use Illuminate\Support\Str;
use RuntimeException;

final class FleetLedger
{
    public const NAMES = ['Pixel', 'Echo', 'Spark', 'Bolt', 'Nova', 'Nexus', 'Titan', 'Omega'];

    public const COSTS = [300, 800, 1500, 3000, 5000, 8000, 12000, 20000];

    private const TIER_PERCENT = [1, 2, 2, 2, 2, 3, 3, 3];

    public const TERM = 60;

    public const REFERRAL_PERCENT = 30;

    public const BOT_SUBSCRIPTION_PERCENT = 70;

    private const DAY_MS = 86_400_000;

    private const MANILA_OFFSET_MS = 28_800_000;

    public static function newState(): array
    {
        return [
            'base' => 5000,
            'held' => 0,
            'fleet' => [],
            'members' => 0,
            'payout' => 'GCash',
            'gcashNumber' => '',
            'mayaNumber' => '',
        ];
    }

    public static function day(int $milliseconds): int
    {
        return (int) floor(($milliseconds + 28_800_000) / 86_400_000);
    }

    private static function dailyRate(int $index): int
    {
        return (int) round(self::COSTS[$index] * self::TIER_PERCENT[$index] / 100);
    }

    public static function figures(array $state, int $now, array $subscriptions = []): array
    {
        $available = $state['base'];
        $invested = 0;
        $active = 0;

        foreach ($state['fleet'] as $slot => $bot) {
            $elapsed = self::creditCount($bot, $now);
            for ($cycle = 1; $cycle <= $elapsed; $cycle++) {
                $creditAt = self::creditAt($bot, $cycle);
                $available += self::dailyRate($bot['i'])
                    * (self::subscribedAt($bot, $slot, $creditAt, $subscriptions) ? 2 : 1)
                    * 100;
            }
            if ($elapsed < self::TERM) {
                $active++;
                if (! $bot['granted']) {
                    $invested += self::COSTS[$bot['i']] * 100;
                }
            }
        }

        return ['available' => $available, 'held' => $state['held'], 'invested' => $invested, 'active' => $active];
    }

    public static function summary(object|array $member, int $now, array $subscriptions = []): array
    {
        $member = (array) $member;
        $id = (string) $member['id'];
        $state = self::decodeState($member['portfolio']);

        return [
            'id' => $id,
            'licence' => 'U'.strtoupper(substr(str_replace('-', '', $id), 0, 12)),
            'email' => $member['email'],
            'name' => $member['name'],
            'created' => (int) $member['created'],
            'login' => (int) $member['login'],
            'version' => (int) $member['version'],
            ...self::figures($state, $now, $subscriptions),
        ];
    }

    public static function publicView(object|array $member, array $rows, int $now, array $subscriptions = []): array
    {
        $member = (array) $member;
        $state = self::decodeState($member['portfolio']);
        $entries = self::transactions($state, $rows, $now, $subscriptions);
        $log = array_map(fn (array $entry) => [
            $entry['label'],
            $entry['amount'] / 100,
            self::day((int) $entry['at']),
        ], $entries);
        $fleet = [];
        foreach ($state['fleet'] as $slot => $bot) {
            $subscription = self::subscriptionForBotAt($bot, $slot, $now, $subscriptions);
            $fleet[] = [
                ...$bot,
                'unit' => self::botUnit($bot, $slot),
                'last' => $bot['start'] + self::creditCount($bot, $now),
                'paid' => self::creditCount($bot, $now),
                'lastCreditAt' => self::lastCreditAt($bot)
                    + max(0, self::creditCount($bot, $now) - self::legacyPaid($bot)) * self::DAY_MS,
                'dailyRate' => self::dailyRate($bot['i']) * ($subscription ? 2 : 1),
                'subscriptionActive' => $subscription !== null,
                'subscriptionExpiresAt' => $subscription ? (int) self::value($subscription, 'expires_at') : null,
            ];
        }

        return [
            'members' => $state['members'],
            'payout' => $state['payout'],
            'gcashNumber' => (string) ($state['gcashNumber'] ?? ''),
            'mayaNumber' => (string) ($state['mayaNumber'] ?? ''),
            'name' => $member['name'],
            'licence' => 'U'.strtoupper(substr(str_replace('-', '', (string) $member['id']), 0, 12)),
            'balance' => self::figures($state, $now, $subscriptions)['available'] / 100,
            'held' => $state['held'] / 100,
            'fleet' => $fleet,
            'log' => $log,
            'legacyProfileImport' => $state['legacyProfileImport'] ?? null,
        ];
    }

    public static function previewEarnings(array $bot, int $slot, int $now, array $subscriptions = []): ?int
    {
        $index = $bot['i'] ?? null;
        self::check(is_int($index) && isset(self::COSTS[$index]), 'Bot not found.', 404);
        $activated = isset($bot['activated']) && is_numeric($bot['activated'])
            ? (int) $bot['activated']
            : (int) ($bot['start'] ?? 0) * self::DAY_MS - self::MANILA_OFFSET_MS;
        $end = $activated + self::TERM * self::DAY_MS;
        if ($now >= $end) {
            return null;
        }

        $cycleNumber = max(0, (int) floor(($now - $activated) / self::DAY_MS));
        $cycleStart = $activated + $cycleNumber * self::DAY_MS;
        $id = (string) ($bot['unit'] ?? implode('-', [$index, $slot, $bot['start'] ?? 0]));
        $seed = $cycleNumber;
        foreach (str_split($id) as $character) {
            $seed = ($seed * 31 + ord($character)) & 0xFFFFFFFF;
        }

        $randomState = $seed;
        $random = static function () use (&$randomState): float {
            $randomState = (1664525 * $randomState + 1013904223) & 0xFFFFFFFF;

            return $randomState / 4294967296;
        };
        $target = self::dailyRate($index)
            * (self::subscribedAt($bot, $slot, $now, $subscriptions) ? 2 : 1)
            * 100;
        $limit = $cycleStart + (int) floor(self::DAY_MS * 0.98);
        $time = $cycleStart + min(8500, (int) floor(self::DAY_MS * 0.3));
        $events = [];
        $weight = 0.0;
        while ($time <= $limit) {
            $weight += 0.25 + $random() * 1.5;
            $events[] = ['time' => $time, 'weight' => $weight];
            $time += (int) floor(12000 + $random() * 38000);
        }

        foreach ($events as $position => &$event) {
            $event['sum'] = $position === count($events) - 1
                ? $target
                : min($target - 1, (int) round($event['weight'] / $weight * $target));
        }
        unset($event);

        $previous = null;
        $next = null;
        foreach ($events as $event) {
            if ($event['time'] <= $now) {
                $previous = $event;
            } else {
                $next = $event;
                break;
            }
        }

        $sum = $previous['sum'] ?? 0;
        $base = $previous['sum'] ?? 0;
        $from = $previous['time'] ?? $cycleStart;
        $progress = $next
            ? max(0, min(1, ($now - $from) / ($next['time'] - $from)))
            : 1;
        $earned = min($target, max($sum, $next ? $base + ($next['sum'] - $base) * $progress : $target));

        return max(0, min($target, (int) round($earned)));
    }

    public static function transactions(array $state, array $rows, int $now, array $subscriptions = []): array
    {
        $entries = array_map(fn ($entry) => (array) $entry, $rows);

        foreach ($state['fleet'] as $slot => $bot) {
            $credited = self::creditCount($bot, $now);
            for ($cycle = 1; $cycle <= $credited; $cycle++) {
                $at = self::creditAt($bot, $cycle);
                $entries[] = [
                    'id' => 'credit:'.self::botUnit($bot, $slot).':'.$cycle,
                    'label' => self::NAMES[$bot['i']].' output',
                    'amount' => 100 * self::dailyRate($bot['i'])
                        * (self::subscribedAt($bot, $slot, $at, $subscriptions) ? 2 : 1),
                    'at' => $at,
                ];
            }
        }

        usort($entries, fn (array $left, array $right) => $right['at'] <=> $left['at']);

        return $entries;
    }

    public static function dueCredits(array $state, int $now, array $subscriptions = []): array
    {
        $due = [];

        foreach ($state['fleet'] as $slot => $bot) {
            $legacyPaid = self::legacyPaid($bot);
            $lastCreditAt = self::lastCreditAt($bot);
            $cyclesDue = $now >= $lastCreditAt
                ? (int) floor(($now - $lastCreditAt) / self::DAY_MS)
                : 0;
            $count = min(self::TERM - $legacyPaid, $cyclesDue);

            for ($offset = 1; $offset <= $count; $offset++) {
                $due[] = [
                    'slot' => $slot,
                    'unit' => (string) ($bot['unit'] ?? implode('-', [$bot['i'], $slot, $bot['start']])),
                    'cycle' => $legacyPaid + $offset,
                    'amount' => self::dailyRate($bot['i'])
                        * (self::subscribedAt($bot, $slot, $lastCreditAt + $offset * self::DAY_MS, $subscriptions) ? 2 : 1)
                        * 100,
                    'at' => $lastCreditAt + $offset * self::DAY_MS,
                ];
            }
        }

        return $due;
    }

    public static function apply(
        array &$state,
        array $body,
        int $now,
        ?object $request = null,
        ?string $memberId = null,
        ?string &$memberName = null,
        array $premiumSettings = [],
        array $subscriptions = [],
    ): array
    {
        $today = self::day($now);
        $initial = self::figures($state, $now, $subscriptions);
        $movement = [];
        $action = '';
        $description = '';
        $value = 0;
        $ref = '';
        $newRequest = null;
        $decision = null;
        $confirmation = false;
        $cancellation = false;
        $application = null;
        $cpuCapacity = null;
        $premiumApproval = null;
        $botSubscription = null;
        $importedBotCount = 0;

        $add = static function (string $label, int $amount) use (&$state, &$movement, $now, $subscriptions): void {
            self::check(self::figures($state, $now, $subscriptions)['available'] + $amount >= 0, 'Insufficient available credits.', 409);
            $state['base'] += $amount;
            $movement[] = [$label, $amount];
        };
        $reason = static fn (): string => self::field($body['reason'] ?? null, 3, 240, 'Reason');

        switch ($body['action'] ?? '') {
            case 'signin':
                $action = 'Signed in';
                break;
            case 'import_legacy_profile':
                self::check(! isset($state['legacyProfileImport']), 'A browser profile has already been imported into this account.', 409);
                $legacy = self::normalizeLegacyProfile($body['legacyProfile'] ?? null, $now);
                self::check(count($state['fleet']) + count($legacy['fleet']) <= 500, 'The combined fleet is too large to import.', 409);
                $state['fleet'] = array_merge($state['fleet'], $legacy['fleet']);
                if ($legacy['base'] > 0) {
                    $add('Imported browser profile balance', $legacy['base']);
                }
                $importedBotCount = count($legacy['fleet']);
                $state['legacyProfileImport'] = [
                    'at' => $now,
                    'balance' => $legacy['balance'],
                    'botCount' => $importedBotCount,
                    'fingerprint' => $legacy['fingerprint'],
                    'unverified' => true,
                ];
                $action = 'Browser profile import';
                $description = 'Unverified local profile · '.$importedBotCount.' bot schedules';
                $value = $legacy['balance'];
                $ref = $legacy['fingerprint'];
                break;
            case 'rename':
                $memberName = self::field($body['name'] ?? null, 1, 18, 'Name');
                self::check((bool) preg_match('/^[a-zA-Z0-9 _-]+$/', $memberName), 'Use letters, numbers, spaces, underscores or hyphens.');
                $action = 'Changed display name';
                $description = $memberName;
                break;
            case 'payout':
                self::check(in_array($body['channel'] ?? null, ['GCash', 'Maya'], true));
                $state['payout'] = $body['channel'];
                foreach ([
                    'gcashNumber' => $body['gcashNumber'] ?? null,
                    'mayaNumber' => $body['mayaNumber'] ?? null,
                ] as $field => $number) {
                    if ($number === null || trim((string) $number) === '') {
                        continue;
                    }
                    $digits = preg_replace('/\D+/', '', (string) $number);
                    self::check(is_string($digits) && strlen($digits) >= 10 && strlen($digits) <= 15, ucfirst(str_replace('Number', '', $field)).' number must contain 10 to 15 digits.');
                    $state[$field] = $digits;
                }
                $action = 'Changed payout wallet';
                $description = $state['payout'];
                break;
            case 'claim':
                self::check(($state['claim'] ?? null) !== $today, 'Already claimed today.', 409);
                $state['claim'] = $today;
                $action = 'Daily check-in';
                $value = random_int(2, 10) * 100;
                $add('Check-in reward', $value);
                break;
            case 'spin':
                self::check(($state['claim'] ?? null) === $today && ($state['spin'] ?? null) !== $today, 'Check in first. One spin per day.', 409);
                $state['spin'] = $today;
                $action = 'Capsule claim';
                $value = random_int(1, 20) * 100;
                $add('Capsule reward', $value);
                break;
            case 'gift':
                self::check(empty($state['gift']) && in_array(strtoupper(trim((string) ($body['code'] ?? ''))), ['ZCASH', 'GRIDBOT'], true), 'Code invalid or already used.');
                $state['gift'] = true;
                $action = 'Gift claim';
                $value = 30000;
                $add('Gift code', $value);
                break;
            case 'adjust':
                self::check(in_array($body['direction'] ?? null, ['credit', 'deduct'], true));
                $description = $reason();
                $value = self::amount($body['amount'] ?? null) * ($body['direction'] === 'credit' ? 1 : -1);
                $action = $value > 0 ? 'Admin credit' : 'Admin deduction';
                $add($action, $value);
                break;
            case 'transfer':
                $value = -self::amount($body['amount'] ?? null, 100000);
                self::check($value < 0 && $value >= -10000000, 'Enter an amount to send.');
                self::check(is_string($body['recipient'] ?? null) && preg_match('/\A[a-f0-9-]{36}\z/i', $body['recipient']), 'Choose a valid Zcash member.');
                $action = 'Sent balance transfer';
                $description = 'ZEC credits';
                $ref = (string) $body['recipient'];
                $add('Sent balance transfer', $value);
                break;
            case 'grant':
            case 'activate':
                $index = $body['bot'] ?? null;
                $isGrant = $body['action'] === 'grant';
                self::check(is_int($index) && $index >= 0 && $index < count(self::NAMES), 'Select a bot.');
                self::check(count($state['fleet']) < 500, 'This fleet has reached the 500 bot limit.');
                if ($isGrant) {
                    self::check(in_array($body['funding'] ?? null, ['free', 'wallet'], true), 'Choose how to fund this activation.');
                }
                $free = $isGrant && $body['funding'] === 'free';
                $value = $free ? 0 : -self::COSTS[$index] * 100;
                $action = $free ? 'Granted bot' : ($isGrant ? 'Activated for member' : 'Activated bot');
                $description = self::NAMES[$index].' · L'.($index + 1).($isGrant ? ' · '.$reason() : '');
                $ref = (string) Str::uuid();
                $state['fleet'][] = [
                    'i' => $index,
                    'unit' => $ref,
                    'start' => $today,
                    'activated' => $now,
                    'cpuCapacity' => 50,
                    'legacyPaid' => 0,
                    'lastCreditAt' => $now,
                    'granted' => $free,
                ];
                $add(($free ? 'Granted ' : 'Activated ').self::NAMES[$index], $value);
                break;
            case 'request':
                self::check(in_array($body['kind'] ?? null, ['deposit', 'withdrawal'], true));
                $deposit = $body['kind'] === 'deposit';
                $value = self::amount($body['amount'] ?? null, $deposit ? 50000 : 100000);
                self::check($value >= ($deposit ? 30000 : 100), $deposit ? 'Minimum deposit is 300 virtual credits.' : 'Minimum withdrawal is 1 virtual credit.');
                self::check(in_array($body['channel'] ?? null, $deposit ? ['InstaPay'] : ['GCash', 'Maya'], true), 'Choose a supported payment method.');
                $accountNumber = $deposit ? null : self::field($body['account_number'] ?? '', 1, 64, 'Account number');
                if (! $deposit) {
                    $digits = preg_replace('/\D+/', '', (string) $accountNumber);
                    self::check(is_string($digits) && strlen($digits) >= 10 && strlen($digits) <= 15, 'Account number must contain 10 to 15 digits.');
                    $accountNumber = $digits;
                    $state[$body['channel'] === 'GCash' ? 'gcashNumber' : 'mayaNumber'] = $digits;
                    $add('Withdrawal held', -$value);
                    $state['held'] += $value;
                }
                $ref = (string) Str::uuid();
                $action = ucfirst($body['kind']).' requested';
                $description = $body['channel'];
                $newRequest = [
                    'id' => $ref,
                    'kind' => $body['kind'],
                    'amount' => $value,
                    'channel' => $body['channel'],
                    'account_number' => $accountNumber,
                    'note' => self::field($body['note'] ?? '', 0, 180, 'Note'),
                ];
                break;
            case 'request_premium':
                self::check(false, 'Select an active bot to purchase its subscription from your wallet balance.', 409);
                break;
            case 'purchase_premium':
                self::check(false, 'Select one of your active bots to purchase its subscription.', 409);
                break;
            case 'subscribe_bot':
                $unit = $body['unit'] ?? null;
                self::check(is_string($unit) && preg_match('/\A[a-zA-Z0-9-]{1,64}\z/', $unit), 'Select a bot to subscribe to.');
                $slot = null;
                $bot = null;
                foreach ($state['fleet'] as $fleetSlot => $fleetBot) {
                    if (self::botUnit($fleetBot, $fleetSlot) === $unit) {
                        $slot = $fleetSlot;
                        $bot = $fleetBot;
                        break;
                    }
                }
                self::check($bot !== null && $slot !== null, 'Bot not found.', 404);
                self::check(self::creditCount($bot, $now) < self::TERM, 'This bot has completed its 60-day cycle.', 409);
                self::check(self::subscriptionForBotAt($bot, $slot, $now, $subscriptions) === null,
                    'This bot already has an active subscription.', 409);
                $duration = (int) ($premiumSettings['duration_days'] ?? 0);
                $capacity = (int) ($premiumSettings['capacity_limit'] ?? 0);
                self::check($duration >= 1 && $duration <= 3650, 'Subscription duration is unavailable.', 409);
                self::check($capacity >= 51 && $capacity <= 100, 'Premium capacity is unavailable.', 409);
                $price = self::COSTS[$bot['i']] * self::BOT_SUBSCRIPTION_PERCENT;
                $value = -$price;
                $ref = (string) Str::uuid();
                $action = 'Bot subscription purchased';
                $description = self::NAMES[$bot['i']].' · '.self::BOT_SUBSCRIPTION_PERCENT.'% of bot price · doubles displayed interest rate for '.$duration.' days';
                $add('Bot subscription · '.self::NAMES[$bot['i']], $value);
                $botSubscription = [
                    'unit' => $unit,
                    'index' => $bot['i'],
                    'starts_at' => $now,
                    'expires_at' => $now + $duration * self::DAY_MS,
                    'price' => $price,
                    'capacity' => $capacity,
                ];
                break;
            case 'set_cpu_capacity':
                $capacity = $body['capacity'] ?? null;
                $unit = self::field($body['unit'] ?? null, 1, 64, 'Bot');
                $slot = null;
                foreach ($state['fleet'] as $index => $bot) {
                    if (self::botUnit($bot, $index) === $unit) {
                        $slot = $index;
                        break;
                    }
                }
                self::check($slot !== null, 'Choose an active bot.', 404);
                $bot = $state['fleet'][$slot];
                self::check(self::creditCount($bot, $now) < self::TERM, 'Choose an active bot.', 409);
                $subscribed = self::subscriptionForBotAt($bot, $slot, $now, $subscriptions) !== null;
                $maximum = $subscribed
                    ? min(100, (int) ($premiumSettings['capacity_limit'] ?? 100))
                    : 50;
                self::check(is_int($capacity) && $capacity >= 0 && $capacity <= $maximum,
                    'CPU capacity is above this bot\'s subscription limit.', 403);
                $state['fleet'][$slot]['cpuCapacity'] = $capacity;
                $cpuCapacity = $capacity;
                $action = 'CPU capacity updated';
                $description = 'CPU capacity for '.self::NAMES[$bot['i']].' set to '.$capacity.'%';
                break;
            case 'review':
                self::check($request && $request->member === $memberId && $request->status === 'pending', 'Request has already been reviewed or is unavailable.', 409);
                self::check(in_array($body['decision'] ?? null, ['approved', 'rejected', 'cancelled'], true));
                $decision = $body['decision'];
                $approve = $decision === 'approved';
                $cancel = $decision === 'cancelled';
                self::check(in_array($request->kind, ['deposit', 'withdrawal', 'subscription'], true), 'Request type is invalid.', 409);
                $ref = $request->id;
                $value = (int) $request->amount;
                $action = ucfirst($request->kind).' '.$decision;
                $description = self::field($body['reason'] ?? '', $decision === 'rejected' ? 3 : 0, 240, 'Review note');
                if ($cancel && $description === '') {
                    $description = 'Cancelled by admin';
                }
                if ($request->kind === 'subscription') {
                    if ($approve) {
                        self::check((bool) $request->qr_image, 'The payment QR code has not been uploaded yet.', 409);
                        self::check((bool) $request->confirmed && (bool) $request->receipt,
                            'Payment proof must be submitted before approval.', 409);
                        $days = (int) ($request->subscription_days ?? 0);
                        $capacity = (int) ($request->subscription_capacity ?? 0);
                        self::check($days >= 1 && $days <= 3650 && $capacity >= 51 && $capacity <= 100,
                            'Subscription terms are invalid.', 409);
                        $premiumApproval = [
                            'days' => $days,
                            'capacity' => $capacity,
                        ];
                    }
                } elseif ($request->kind === 'deposit') {
                    if ($approve) {
                        self::check((bool) $request->qr_image, 'The admin QR code has not been uploaded yet.', 409);
                    }
                    if ($approve) {
                        $add('Top-up · '.$request->channel, $value);
                    }
                } else {
                    self::check($initial['held'] >= $value, 'Held balance needs reconciliation.', 409);
                    $state['held'] -= $value;
                    if (! $approve) {
                        $add('Withdrawal released', $value);
                    } else {
                        $movement[] = ['Withdrawal completed', 0];
                    }
                }
                break;
            case 'confirm_topup':
                self::check($request && $request->member === $memberId && $request->kind === 'deposit'
                    && $request->status === 'pending', 'Top-up request is unavailable.', 409);
                self::check((bool) $request->qr_image, 'The admin QR code is still loading.', 409);
                self::check(! (bool) $request->confirmed, 'This top-up was already confirmed.', 409);
                $confirmation = true;
                $ref = $request->id;
                $action = 'Top-up confirmed';
                $description = 'Member confirmed the virtual top-up';
                break;
            case 'cancel_topup':
                self::check($request && $request->member === $memberId && $request->kind === 'deposit'
                    && $request->status === 'pending', 'Top-up request is unavailable.', 409);
                self::check(! (bool) $request->confirmed, 'A confirmed top-up cannot be edited.', 409);
                $cancellation = true;
                $ref = $request->id;
                $action = 'Top-up request cancelled';
                $description = 'Member cancelled the pending virtual top-up';
                break;
            case 'confirm_premium':
                self::check($request && $request->member === $memberId && $request->kind === 'subscription'
                    && $request->status === 'pending' && $request->qr_required, 'Premium request is unavailable.', 409);
                self::check((bool) $request->qr_image, 'The payment QR code is still loading.', 409);
                self::check(! (bool) $request->confirmed && ! (bool) $request->receipt,
                    'Payment proof was already submitted.', 409);
                $confirmation = true;
                $ref = $request->id;
                $action = 'Premium payment proof submitted';
                $description = 'Member submitted payment proof for review';
                break;
            case 'cancel_premium':
                self::check($request && $request->member === $memberId && $request->kind === 'subscription'
                    && $request->status === 'pending' && $request->qr_required, 'Premium request is unavailable.', 409);
                self::check(! (bool) $request->confirmed, 'A request with submitted payment proof cannot be cancelled.', 409);
                $cancellation = true;
                $ref = $request->id;
                $action = 'Premium request cancelled';
                $description = 'Member cancelled the pending premium request';
                break;
            case 'apply':
                $application = [
                    'id' => (string) Str::uuid(),
                    'city' => self::field($body['city'] ?? null, 2, 80, 'Location'),
                    'proposal' => self::field($body['proposal'] ?? null, 5, 800, 'Proposal'),
                ];
                $ref = $application['id'];
                $action = 'Franchise application';
                $description = $application['city'];
                break;
            default:
                self::check(false, 'Unknown action.');
        }

        $balances = self::figures($state, $now, $subscriptions);
        self::check($balances['available'] >= 0 && $balances['held'] >= 0, 'Balance out of range.', 409);

        return compact('action', 'description', 'value', 'ref', 'newRequest', 'decision', 'confirmation', 'cancellation', 'application', 'movement', 'cpuCapacity', 'premiumApproval', 'botSubscription', 'importedBotCount')
            + ['notify' => in_array($action, ['Daily check-in', 'Capsule claim', 'Gift claim'], true)
                || $newRequest !== null
                || $confirmation
                || $application !== null
                || $action === 'Browser profile import'];
    }

    public static function amount(mixed $value, int $max = 1_000_000): int
    {
        self::check(is_string($value) && preg_match('/^\d{1,7}(?:\.\d{1,2})?$/', $value), 'Use a positive amount with up to two decimals.');
        [$units, $decimal] = array_pad(explode('.', $value, 2), 2, '');
        $cents = ((int) $units * 100) + (int) str_pad($decimal, 2, '0');
        self::check($cents > 0 && $cents <= $max * 100, 'Use an amount above zero and up to '.number_format($max).'.');

        return $cents;
    }

    private static function normalizeLegacyProfile(mixed $profile, int $now): array
    {
        self::check(is_array($profile), 'Choose a saved browser profile.');
        $balance = $profile['balance'] ?? null;
        self::check(
            is_string($balance) && preg_match('/^\d{1,8}(?:\.\d{1,2})?$/D', $balance),
            'The saved profile has an invalid wallet balance.'
        );
        [$units, $fraction] = array_pad(explode('.', $balance, 2), 2, '');
        $balanceCents = ((int) $units * 100) + (int) str_pad($fraction, 2, '0');
        self::check($balanceCents <= 1_000_000_000, 'The saved profile balance is over the import limit.');

        $fleet = $profile['fleet'] ?? null;
        self::check(is_array($fleet) && array_is_list($fleet) && count($fleet) <= 500, 'The saved profile has an invalid fleet.');
        $day = self::day($now);
        $normalized = [];
        $alreadyCredited = 0;

        foreach ($fleet as $bot) {
            self::check(is_array($bot), 'The saved profile contains an invalid bot.');
            $index = $bot['i'] ?? null;
            $start = $bot['start'] ?? null;
            self::check(is_int($index) && isset(self::COSTS[$index]), 'The saved profile contains an unknown bot.');
            self::check(is_int($start) && $start > 0 && $start <= $day + 1, 'The saved profile contains an invalid bot start date.');

            $activated = isset($bot['activated'])
                ? $bot['activated']
                : ($start * self::DAY_MS - self::MANILA_OFFSET_MS);
            self::check(is_int($activated) && $activated > 0 && $activated <= $now, 'The saved profile contains an invalid bot activation time.');

            $paid = $bot['paid'] ?? $bot['legacyPaid'] ?? (isset($bot['last']) ? $bot['last'] - $start : 0);
            self::check(is_int($paid) && $paid >= 0 && $paid <= self::TERM, 'The saved profile contains an invalid bot credit count.');

            $lastCreditAt = isset($bot['lastCreditAt'])
                ? $bot['lastCreditAt']
                : ($paid > 0
                    ? (($start + $paid) * self::DAY_MS - self::MANILA_OFFSET_MS)
                    : $activated);
            self::check(is_int($lastCreditAt) && $lastCreditAt >= $activated && $lastCreditAt <= $now, 'The saved profile contains an invalid bot credit time.');

            $currentPaid = min(
                self::TERM,
                $paid + (int) floor(max(0, $now - $lastCreditAt) / self::DAY_MS)
            );
            $normalized[] = [
                'i' => $index,
                'start' => $start,
                'last' => $start + $paid,
                'activated' => $activated,
                'cpuCapacity' => 50,
                'legacyPaid' => $paid,
                'paid' => $paid,
                'lastCreditAt' => $lastCreditAt,
                'granted' => ($bot['granted'] ?? false) === true,
            ];
            $alreadyCredited += self::dailyRate($index) * $currentPaid * 100;
        }

        self::check($balanceCents >= $alreadyCredited, 'The saved wallet balance is lower than its recorded bot credits.');
        $canonical = json_encode(['balance' => $balanceCents, 'fleet' => $normalized], JSON_THROW_ON_ERROR);

        return [
            'balance' => $balanceCents,
            'base' => $balanceCents - $alreadyCredited,
            'fleet' => $normalized,
            'fingerprint' => hash('sha256', $canonical),
        ];
    }

    public static function field(mixed $value, int $min, int $max, string $label = 'Text'): string
    {
        $text = is_string($value) ? trim($value) : '';
        self::check(mb_strlen($text) >= $min && mb_strlen($text) <= $max, $label.' must contain '.$min.' to '.$max.' characters.');

        return $text;
    }

    public static function decodeState(mixed $value): array
    {
        if (is_array($value)) {
            return $value;
        }

        $state = json_decode((string) $value, true);
        if (! is_array($state)) {
            throw new RuntimeException('Invalid fleet portfolio data.');
        }

        return $state;
    }

    private static function creditCount(array $bot, int $now): int
    {
        $legacyPaid = self::legacyPaid($bot);
        $lastCreditAt = self::lastCreditAt($bot);
        $cyclesSinceLastCredit = $now >= $lastCreditAt
            ? (int) floor(($now - $lastCreditAt) / self::DAY_MS)
            : 0;

        return min(self::TERM, $legacyPaid + $cyclesSinceLastCredit);
    }

    private static function legacyPaid(array $bot): int
    {
        return min(self::TERM, max(0, (int) ($bot['legacyPaid'] ?? 0)));
    }

    private static function lastCreditAt(array $bot): int
    {
        if (isset($bot['lastCreditAt']) && is_numeric($bot['lastCreditAt'])) {
            return (int) $bot['lastCreditAt'];
        }

        $legacyPaid = self::legacyPaid($bot);
        if ($legacyPaid > 0) {
            return ((int) $bot['start'] + $legacyPaid) * self::DAY_MS - self::MANILA_OFFSET_MS;
        }

        return isset($bot['activated']) && is_numeric($bot['activated'])
            ? (int) $bot['activated']
            : (int) $bot['start'] * self::DAY_MS - self::MANILA_OFFSET_MS;
    }

    private static function creditAt(array $bot, int $cycle): int
    {
        $legacyPaid = self::legacyPaid($bot);

        return $cycle <= $legacyPaid
            ? ((int) $bot['start'] + $cycle) * self::DAY_MS - self::MANILA_OFFSET_MS
            : self::lastCreditAt($bot) + ($cycle - $legacyPaid) * self::DAY_MS;
    }

    private static function botUnit(array $bot, int $slot): string
    {
        return (string) ($bot['unit'] ?? implode('-', [$bot['i'] ?? 0, $slot, $bot['start'] ?? 0]));
    }

    private static function subscriptionForBotAt(array $bot, int $slot, int $at, array $subscriptions): ?array
    {
        $unit = self::botUnit($bot, $slot);
        foreach ($subscriptions as $subscription) {
            if ((string) self::value($subscription, 'bot_unit') === $unit
                && (int) self::value($subscription, 'starts_at') <= $at
                && (int) self::value($subscription, 'expires_at') > $at) {
                return (array) $subscription;
            }
        }

        return null;
    }

    private static function subscribedAt(array $bot, int $slot, int $at, array $subscriptions): bool
    {
        return self::subscriptionForBotAt($bot, $slot, $at, $subscriptions) !== null;
    }

    private static function value(array|object $source, string $key): mixed
    {
        return is_array($source) ? ($source[$key] ?? null) : ($source->{$key} ?? null);
    }

    public static function check(bool $valid, string $message = 'Invalid request.', int $status = 400): void
    {
        if (! $valid) {
            throw new FleetRuleException($message, $status);
        }
    }
}

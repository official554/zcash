<?php

namespace App\Console\Commands;

use App\Support\FleetLedger;
use App\Support\FleetPushNotifier;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

final class SendInterestPushNotifications extends Command
{
    protected $signature = 'fleet:notify-interest';

    protected $description = 'Send push notifications for recently credited bot interest';

    public function handle(FleetPushNotifier $push): int
    {
        if (! $push->publicKey() || ! config('fleet.push.private_key')) {
            $this->warn('VAPID credentials are not configured; no interest push notifications were sent.');

            return self::SUCCESS;
        }

        $now = (int) floor(microtime(true) * 1000);
        $cutoff = $now - 120_000;

        foreach (DB::table('members')->select(['id', 'user_id', 'portfolio'])->cursor() as $member) {
            $state = FleetLedger::decodeState($member->portfolio);
            foreach (FleetLedger::dueCredits($state, $now) as $credit) {
                if ($credit['at'] <= $cutoff) {
                    continue;
                }

                $eventKey = hash('sha256', implode(':', [
                    $member->user_id,
                    $credit['unit'],
                    $credit['cycle'],
                ]));
                DB::table('push_credit_events')->insertOrIgnore([
                    'event_key' => $eventKey,
                    'user_id' => $member->user_id,
                    'amount' => $credit['amount'],
                    'count' => 1,
                    'created_at' => now(),
                ]);
            }

        }

        DB::table('push_credit_events')
            ->whereNull('sent_at')
            ->distinct()
            ->pluck('user_id')
            ->each(fn ($userId) => $this->sendPendingForUser((int) $userId, $push));

        return self::SUCCESS;
    }

    private function sendPendingForUser(int $userId, FleetPushNotifier $push): void
    {
        $events = DB::table('push_credit_events')
            ->where('user_id', $userId)
            ->whereNull('sent_at')
            ->orderBy('created_at')
            ->limit(100)
            ->get();

        if ($events->isEmpty()) {
            return;
        }

        if (! DB::table('push_devices')->where('user_id', $userId)->exists()) {
            DB::table('push_credit_events')
                ->whereIn('event_key', $events->pluck('event_key'))
                ->update(['sent_at' => now()]);

            return;
        }

        $amount = (int) $events->sum('amount');
        $credits = (int) $events->sum('count');
        $body = '₱'.number_format($amount / 100, 2).' in interest was credited across '.$credits.' bot '.($credits === 1 ? 'cycle.' : 'cycles.');

        if ($push->sendToUser($userId, 'Daily interest credited', $body, '/?sync=1', 'interest-credit')) {
            DB::table('push_credit_events')
                ->whereIn('event_key', $events->pluck('event_key'))
                ->update(['sent_at' => now()]);
        }
    }
}

<?php

namespace Tests\Unit;

use App\Support\FleetLedger;
use PHPUnit\Framework\TestCase;

final class FleetLedgerTest extends TestCase
{
    private const DAY_MS = 86_400_000;

    public function test_new_bot_credits_begin_after_24_hours_and_stop_after_60_cycles(): void
    {
        $activated = (int) (strtotime('2026-12-15T23:30:00+00:00') * 1000);
        $state = FleetLedger::newState();
        $state['fleet'][] = [
            'i' => 0,
            'start' => FleetLedger::day($activated),
            'activated' => $activated,
            'legacyPaid' => 0,
            'lastCreditAt' => $activated,
            'granted' => false,
        ];

        self::assertSame(5000, FleetLedger::figures($state, $activated + self::DAY_MS - 1)['available']);
        self::assertSame(5300, FleetLedger::figures($state, $activated + self::DAY_MS)['available']);

        $first = array_values(array_filter(
            FleetLedger::transactions($state, [], $activated + self::DAY_MS),
            static fn (array $entry): bool => $entry['label'] === 'Pixel output'
        ));
        self::assertCount(1, $first);
        self::assertSame($activated + self::DAY_MS, $first[0]['at']);

        $end = FleetLedger::figures($state, $activated + 60 * self::DAY_MS);
        self::assertSame(23000, $end['available']);
        self::assertSame(0, $end['active']);
        self::assertCount(60, array_filter(
            FleetLedger::transactions($state, [], $activated + 60 * self::DAY_MS),
            static fn (array $entry): bool => $entry['label'] === 'Pixel output'
        ));
    }

    public function test_bot_tiers_earn_their_configured_daily_interest_rates(): void
    {
        $activated = (int) (strtotime('2026-12-15T09:00:00+00:00') * 1000);

        foreach ([1, 2, 2, 2, 2, 3, 3, 3] as $index => $percentage) {
            $dailyRate = (int) round(FleetLedger::COSTS[$index] * $percentage / 100);
            $state = FleetLedger::newState();
            $state['fleet'][] = [
                'i' => $index,
                'start' => FleetLedger::day($activated),
                'activated' => $activated,
                'legacyPaid' => 0,
                'lastCreditAt' => $activated,
                'granted' => false,
            ];

            self::assertSame(
                5_000 + $dailyRate * 100,
                FleetLedger::figures($state, $activated + self::DAY_MS)['available'],
                'Unexpected daily output for bot index '.$index
            );
        }
    }

    public function test_bot_subscription_doubles_only_credits_posted_during_its_window(): void
    {
        $activated = (int) (strtotime('2026-12-15T09:00:00+00:00') * 1000);
        $state = FleetLedger::newState();
        $state['fleet'][] = [
            'i' => 0,
            'unit' => 'bot-one',
            'start' => FleetLedger::day($activated),
            'activated' => $activated,
            'legacyPaid' => 0,
            'lastCreditAt' => $activated,
            'granted' => false,
        ];
        $subscriptions = [[
            'bot_unit' => 'bot-one',
            'starts_at' => $activated + self::DAY_MS + 1,
            'expires_at' => $activated + 2 * self::DAY_MS + 1,
        ]];
        $now = $activated + 3 * self::DAY_MS;

        self::assertSame(6200, FleetLedger::figures($state, $now, $subscriptions)['available']);
        self::assertSame(
            [300, 600, 300],
            array_column(array_reverse(array_values(array_filter(
                FleetLedger::transactions($state, [], $now, $subscriptions),
                static fn (array $entry): bool => $entry['label'] === 'Pixel output',
            ))), 'amount'),
        );
        self::assertSame(3, FleetLedger::publicView(
            ['id' => 'member', 'portfolio' => json_encode($state), 'name' => 'Pilot'],
            [],
            $activated + self::DAY_MS,
            $subscriptions,
        )['fleet'][0]['dailyRate']);
    }

    public function test_legacy_calendar_credits_are_kept_then_resume_at_24_hour_intervals(): void
    {
        $activated = (int) (strtotime('2026-12-15T09:00:00+00:00') * 1000);
        $start = FleetLedger::day($activated);
        $lastLegacyCredit = ($start + 2) * self::DAY_MS - 28_800_000;
        $state = FleetLedger::newState();
        $state['fleet'][] = [
            'i' => 0,
            'start' => $start,
            'activated' => $activated,
            'legacyPaid' => 2,
            'lastCreditAt' => $lastLegacyCredit,
            'granted' => false,
        ];

        self::assertSame(5600, FleetLedger::figures($state, $lastLegacyCredit + self::DAY_MS - 1)['available']);
        self::assertSame(5900, FleetLedger::figures($state, $lastLegacyCredit + self::DAY_MS)['available']);

        $outputs = array_values(array_filter(
            FleetLedger::transactions($state, [], $lastLegacyCredit + self::DAY_MS),
            static fn (array $entry): bool => $entry['label'] === 'Pixel output'
        ));
        self::assertSame([
            ($start + 1) * self::DAY_MS - 28_800_000,
            $lastLegacyCredit,
            $lastLegacyCredit + self::DAY_MS,
        ], array_reverse(array_column($outputs, 'at')));
    }

    public function test_server_preview_resets_each_cycle_and_stops_after_the_bot_term(): void
    {
        $activated = (int) (strtotime('2026-12-15T09:00:00+00:00') * 1000);
        $bot = [
            'i' => 2,
            'unit' => 'a17ab7c4-5c0e-4e27-a15a-d35f1e0f6f98',
            'start' => FleetLedger::day($activated),
            'activated' => $activated,
        ];

        self::assertSame(0, FleetLedger::previewEarnings($bot, 0, $activated));
        self::assertSame(3_000, FleetLedger::previewEarnings($bot, 0, $activated + self::DAY_MS - 1));
        self::assertSame(0, FleetLedger::previewEarnings($bot, 0, $activated + self::DAY_MS));
        self::assertNull(FleetLedger::previewEarnings($bot, 0, $activated + FleetLedger::TERM * self::DAY_MS));
    }
}

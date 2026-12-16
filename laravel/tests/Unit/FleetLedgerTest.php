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
        self::assertSame(12500, FleetLedger::figures($state, $activated + self::DAY_MS)['available']);

        $first = array_values(array_filter(
            FleetLedger::transactions($state, [], $activated + self::DAY_MS),
            static fn (array $entry): bool => $entry['label'] === 'Pixel output'
        ));
        self::assertCount(1, $first);
        self::assertSame($activated + self::DAY_MS, $first[0]['at']);

        $end = FleetLedger::figures($state, $activated + 60 * self::DAY_MS);
        self::assertSame(455000, $end['available']);
        self::assertSame(0, $end['active']);
        self::assertCount(60, array_filter(
            FleetLedger::transactions($state, [], $activated + 60 * self::DAY_MS),
            static fn (array $entry): bool => $entry['label'] === 'Pixel output'
        ));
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

        self::assertSame(20000, FleetLedger::figures($state, $lastLegacyCredit + self::DAY_MS - 1)['available']);
        self::assertSame(27500, FleetLedger::figures($state, $lastLegacyCredit + self::DAY_MS)['available']);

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
}

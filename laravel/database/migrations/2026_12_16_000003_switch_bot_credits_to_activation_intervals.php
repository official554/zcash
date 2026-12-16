<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    private const DAY_MS = 86_400_000;

    private const MANILA_OFFSET_MS = 28_800_000;

    public function up(): void
    {
        $now = (int) floor(microtime(true) * 1000);
        $today = (int) floor(($now + self::MANILA_OFFSET_MS) / self::DAY_MS);

        DB::table('members')
            ->select(['id', 'portfolio'])
            ->orderBy('id')
            ->chunkById(100, function ($members) use ($now, $today): void {
                foreach ($members as $member) {
                    $portfolio = json_decode((string) $member->portfolio, true);
                    if (! is_array($portfolio) || ! is_array($portfolio['fleet'] ?? null)) {
                        continue;
                    }

                    $changed = false;
                    foreach ($portfolio['fleet'] as &$bot) {
                        if (! is_array($bot)
                            || ! is_int($bot['start'] ?? null)
                            || (array_key_exists('legacyPaid', $bot) && array_key_exists('lastCreditAt', $bot))) {
                            continue;
                        }

                        $legacyPaid = min(60, max(0, $today - $bot['start']));
                        $activated = isset($bot['activated']) && is_numeric($bot['activated'])
                            ? (int) $bot['activated']
                            : $bot['start'] * self::DAY_MS - self::MANILA_OFFSET_MS;

                        $bot['legacyPaid'] = $legacyPaid;
                        $bot['lastCreditAt'] = $legacyPaid > 0
                            ? ($bot['start'] + $legacyPaid) * self::DAY_MS - self::MANILA_OFFSET_MS
                            : $activated;
                        $changed = true;
                    }
                    unset($bot);

                    if ($changed) {
                        DB::table('members')
                            ->where('id', $member->id)
                            ->update(['portfolio' => json_encode($portfolio, JSON_THROW_ON_ERROR)]);
                    }
                }
            });
    }

    public function down(): void
    {
        DB::table('members')
            ->select(['id', 'portfolio'])
            ->orderBy('id')
            ->chunkById(100, function ($members): void {
                foreach ($members as $member) {
                    $portfolio = json_decode((string) $member->portfolio, true);
                    if (! is_array($portfolio) || ! is_array($portfolio['fleet'] ?? null)) {
                        continue;
                    }

                    $changed = false;
                    foreach ($portfolio['fleet'] as &$bot) {
                        if (! is_array($bot)) {
                            continue;
                        }

                        $changed = array_key_exists('legacyPaid', $bot) || array_key_exists('lastCreditAt', $bot) || $changed;
                        unset($bot['legacyPaid'], $bot['lastCreditAt']);
                    }
                    unset($bot);

                    if ($changed) {
                        DB::table('members')
                            ->where('id', $member->id)
                            ->update(['portfolio' => json_encode($portfolio, JSON_THROW_ON_ERROR)]);
                    }
                }
            });
    }
};

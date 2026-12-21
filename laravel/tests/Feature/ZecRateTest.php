<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

final class ZecRateTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        Cache::forget('fleet.zec.php.market-rate');
    }

    protected function tearDown(): void
    {
        Cache::forget('fleet.zec.php.market-rate');
        parent::tearDown();
    }

    public function test_live_quote_is_cached_and_returned_as_php_per_zec(): void
    {
        Http::fake([
            'api.coingecko.com/*' => Http::response(['zcash' => ['php' => 40360.75]], 200),
        ]);

        $this->getJson('/api/zec-rate')
            ->assertOk()
            ->assertJsonPath('php_per_zec', 40360.75)
            ->assertJsonPath('source', 'CoinGecko');
        $this->getJson('/api/zec-rate')->assertOk();

        Http::assertSentCount(1);
    }

    public function test_invalid_market_quote_returns_an_explicit_unavailable_response(): void
    {
        Http::fake([
            'api.coingecko.com/*' => Http::response(['zcash' => ['php' => 0]], 200),
        ]);

        $this->getJson('/api/zec-rate')
            ->assertStatus(503)
            ->assertJsonPath('error', 'Live ZEC/PHP rate is unavailable. Try again shortly.');
    }
}

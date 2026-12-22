<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\FleetPushNotifier;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

final class FleetFlowTest extends TestCase
{
    use RefreshDatabase;

    public function test_member_activity_api_returns_paginated_transactions_with_full_times_and_filters(): void
    {
        $pilot = User::factory()->create();
        $this->actingAs($pilot);
        $this->postFleet(['action' => 'signin'])->assertOk();
        $member = $this->getJson('/api/fleet?view=mine')->assertOk()->json();
        $this->postFleet([
            'action' => 'claim',
            'account' => $member['id'],
            'version' => $member['version'],
        ])->assertOk();

        $page = $this->getJson('/api/fleet?view=transactions&category=credits')
            ->assertOk()
            ->assertJsonPath('summary.count', 2)
            ->assertJsonPath('transactions.0.label', 'Check-in reward')
            ->assertJsonPath('hasMore', false)
            ->json();
        $this->assertGreaterThan(0, $page['transactions'][0]['amount']);
        $this->assertGreaterThan(0, $page['transactions'][0]['at']);
        $ids = array_map('strval', array_column($page['transactions'], 'id'));
        $this->assertCount(count(array_unique($ids)), $ids);
        $this->getJson('/api/fleet?view=transactions&category=topups')
            ->assertOk()
            ->assertJsonPath('summary.count', 0);

        $this->getJson('/api/fleet?view=transactions&category=unsupported')->assertStatus(400);
        $this->actingAs(User::factory()->create(['is_admin' => true]));
        $this->getJson('/api/fleet?view=transactions')->assertForbidden();
    }

    public function test_referral_registration_page_has_social_share_metadata(): void
    {
        $invite = 'AB12CD34EF56';
        $this->get('/register?invite='.$invite)
            ->assertOk()
            ->assertSee('<meta property="og:type" content="website">', false)
            ->assertSee('<meta property="og:title" content="ZEC crypto mining">', false)
            ->assertSee('<meta property="og:description" content="Unlock the power of AI-Bots to mine ZEC more efficiently, securely, and reliably.">', false)
            ->assertSee('<meta name="twitter:title" content="ZEC crypto mining">', false)
            ->assertSee('<meta name="twitter:description" content="Unlock the power of AI-Bots to mine ZEC more efficiently, securely, and reliably.">', false)
            ->assertSee('<meta property="og:url" content="'.e(url('/register?invite='.$invite)).'">', false)
            ->assertSee('<meta property="og:image" content="'.e(asset('preview.jpeg')).'">', false)
            ->assertSee('<meta property="og:image:type" content="image/jpeg">', false);
    }

    public function test_registration_requires_pin_setup_and_pin_unlocks_the_remembered_device(): void
    {
        $push = \Mockery::mock(FleetPushNotifier::class);
        $push->shouldReceive('publicKey')->byDefault()->andReturn(null);
        $push->shouldReceive('sendToAdmins')
            ->once()
            ->withArgs(fn ($title, $body, $url, $tag) => $title === 'New Zcash account'
                && str_contains($body, 'Fleet Pilot')
                && $url === '/admin#alerts'
                && str_starts_with($tag, 'member-created-'))
            ->andReturn(true);
        $this->app->instance(FleetPushNotifier::class, $push);

        $this->get('/')->assertRedirect(route('login', ['return_to' => '/']));

        $response = $this->post('/register', [
            'name' => 'Fleet Pilot',
            'email' => 'Pilot@Example.test',
            'password' => 'correct-horse-battery',
            'password_confirmation' => 'correct-horse-battery',
            'return_to' => '/?sync=1',
            'is_admin' => true,
        ]);

        $response->assertRedirect(route('pin.setup', ['return_to' => '/?sync=1']));
        $this->assertAuthenticated();
        $user = User::query()->where('email', 'pilot@example.test')->firstOrFail();
        $this->assertFalse((bool) $user->is_admin);
        $this->assertNull($user->pin_hash);
        $this->get('/')->assertRedirect(route('pin.setup'));
        $this->get(route('pin.setup'))->assertOk()->assertSee('Set up your');
        $this->postFleet(['action' => 'signin'])->assertForbidden();
        $this->post('/pin/setup', [
            'pin' => '4826',
            'pin_confirmation' => '4827',
            'return_to' => '/?sync=1',
        ])->assertSessionHasErrors('pin_confirmation');

        $setup = $this->post('/pin/setup', [
            'pin' => '4826',
            'pin_confirmation' => '4826',
            'return_to' => '/?sync=1',
        ]);
        $setup->assertRedirect('/?sync=1')->assertCookie('fleet_pin_device');
        $this->withCookie('fleet_pin_device', $setup->getCookie('fleet_pin_device')->getValue());
        $this->assertDatabaseHas('pin_devices', ['user_id' => $user->id]);
        $this->assertNotNull($user->fresh()->pin_hash);

        $response = $this->postFleet(['action' => 'signin']);
        $this->assertSame(200, $response->status(), $response->getContent());
        $response->assertJsonPath('action', 'Registered');

        $mine = $this->getJson('/api/fleet?view=mine')->assertOk();
        $mine->assertJsonPath('pilot.balance', 50);
        $this->assertDatabaseHas('members', ['email' => 'pilot@example.test']);

        $this->post('/logout')->assertRedirect('/');
        $this->get('/')->assertRedirect(route('pin.login', ['return_to' => '/']));
        $this->get(route('pin.login'))->assertOk()->assertSee('Enter your');
        $this->post('/pin/login', ['pin' => '4826', 'return_to' => '/'])
            ->assertRedirect('/');
        $this->assertAuthenticatedAs($user);
    }

    public function test_pin_login_locks_a_device_after_five_incorrect_attempts(): void
    {
        $user = User::factory()->create();
        $token = bin2hex(random_bytes(32));
        DB::table('pin_devices')->insert([
            'user_id' => $user->id,
            'token_hash' => hash('sha256', $token),
            'failed_attempts' => 0,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $this->withCookie('fleet_pin_device', $token);

        $this->followingRedirects()
            ->from('/pin/login')
            ->post('/pin/login', ['pin' => '0000'])
            ->assertOk()
            ->assertSee('class="pin-slots is-error"', false);

        for ($attempt = 1; $attempt < 5; $attempt++) {
            $this->from('/pin/login')
                ->post('/pin/login', ['pin' => '0000'])
                ->assertSessionHasErrors('pin');
        }

        $device = DB::table('pin_devices')->where('user_id', $user->id)->first();
        $this->assertSame(5, (int) $device->failed_attempts);
        $this->assertNotNull($device->locked_until);
    }

    public function test_member_can_enable_push_for_their_own_device(): void
    {
        $user = User::factory()->create();
        $this->actingAs($user);
        $this->postFleet(['action' => 'signin'])->assertOk();

        $endpoint = 'https://fcm.googleapis.com/fcm/send/test-device';
        $this->postFleet([
            'action' => 'subscribe',
            'endpoint' => $endpoint,
            'keys' => [
                'p256dh' => str_repeat('a', 87),
                'auth' => str_repeat('b', 22),
            ],
        ])->assertOk();

        $this->assertDatabaseHas('push_devices', [
            'user_id' => $user->id,
            'endpoint_hash' => hash('sha256', $endpoint),
            'p256dh' => str_repeat('a', 87),
            'auth' => str_repeat('b', 22),
            'content_encoding' => 'aes128gcm',
        ]);
        $this->postFleet(['action' => 'seen', 'seq' => 1])->assertForbidden();
    }

    public function test_deposit_request_notifies_admin_push_devices(): void
    {
        $user = User::factory()->create();
        $this->actingAs($user);
        $this->postFleet(['action' => 'signin'])->assertOk();
        $member = DB::table('members')->where('user_id', $user->id)->first();
        User::factory()->create(['is_admin' => true]);
        $push = \Mockery::mock(FleetPushNotifier::class);
        $push->shouldReceive('publicKey')->byDefault()->andReturn(null);
        $push->shouldReceive('sendToAdmins')
            ->once()
            ->withArgs(fn ($title, $body, $url, $tag) => $title === 'New deposit request'
                && str_contains($body, '300.00')
                && $url === '/admin#wallet'
                && str_starts_with($tag, 'deposit-'))
            ->andReturn(true);
        $this->app->instance(FleetPushNotifier::class, $push);

        $this->postFleet([
            'action' => 'request',
            'kind' => 'deposit',
            'amount' => '300',
            'channel' => 'InstaPay',
            'note' => '',
            'image' => '',
            'account' => $member->id,
            'version' => $member->version,
        ])->assertOk()->assertJsonPath('action', 'Deposit requested');
    }

    public function test_bot_subscription_costs_seventy_percent_doubles_interest_and_unlocks_cpu(): void
    {
        $pilot = User::factory()->create();
        $admin = User::factory()->create(['is_admin' => true]);
        $this->actingAs($admin);
        $this->postFleet([
            'action' => 'configure_premium',
            'price' => '15.99',
            'duration_days' => '14',
            'capacity_limit' => '90',
        ])->assertOk();

        $this->actingAs($pilot);
        $this->postFleet(['action' => 'signin'])->assertOk();
        $member = $this->getJson('/api/fleet?view=mine')->assertOk()->json();
        $this->assertSame(50, $member['pilot']['cpuCapacity']);
        $this->assertFalse($member['pilot']['premiumActive']);
        $this->assertSame(90, $member['pilot']['premiumCapacityLimit']);
        $this->postFleet([
            'action' => 'request_premium',
            'account' => $member['id'],
            'version' => $member['version'],
        ])->assertStatus(409)->assertJsonPath('error', 'Select an active bot to purchase its subscription from your wallet balance.');

        $portfolio = json_decode(DB::table('members')->where('id', $member['id'])->value('portfolio'), true, 512, JSON_THROW_ON_ERROR);
        $portfolio['base'] = 3_500_000;
        DB::table('members')->where('id', $member['id'])->update([
            'portfolio' => json_encode($portfolio, JSON_THROW_ON_ERROR),
        ]);
        $member = $this->getJson('/api/fleet?view=mine')->assertOk()->json();
        $this->postFleet([
            'action' => 'activate',
            'bot' => 7,
            'account' => $member['id'],
            'version' => $member['version'],
        ])->assertOk();
        $member = $this->getJson('/api/fleet?view=mine')->assertOk()->json();
        $unit = $member['pilot']['fleet'][0]['unit'];
        $this->postFleet([
            'action' => 'set_cpu_capacity',
            'unit' => $unit,
            'capacity' => 51,
            'account' => $member['id'],
            'version' => $member['version'],
        ])->assertForbidden();

        $portfolio = json_decode(DB::table('members')->where('id', $member['id'])->value('portfolio'), true, 512, JSON_THROW_ON_ERROR);
        $secondBot = $portfolio['fleet'][0];
        $secondBot['unit'] = (string) Str::uuid();
        $secondBot['i'] = 0;
        $secondBot['cpuCapacity'] = 50;
        $secondBot['granted'] = true;
        $portfolio['fleet'][] = $secondBot;
        DB::table('members')->where('id', $member['id'])->update([
            'portfolio' => json_encode($portfolio, JSON_THROW_ON_ERROR),
        ]);
        $member = $this->getJson('/api/fleet?view=mine')->assertOk()->json();
        $unsubscribedUnit = $member['pilot']['fleet'][1]['unit'];

        $this->actingAs($pilot);
        $this->postFleet([
            'action' => 'subscribe_bot',
            'unit' => $unit,
            'account' => $member['id'],
            'version' => $member['version'],
        ])->assertOk()
            ->assertJsonPath('action', 'Bot subscription purchased')
            ->assertJsonPath('value', -1_400_000);
        $active = $this->getJson('/api/fleet?view=mine')->assertOk()->json();
        $this->assertFalse($active['pilot']['premiumActive']);
        $this->assertSame(50, $active['pilot']['premiumCapacity']);
        $this->assertSame(50, $active['pilot']['cpuCapacity']);
        $this->assertEquals(1000, $active['pilot']['balance']);
        $this->assertEmpty($active['requests']);
        $this->assertTrue($active['pilot']['fleet'][0]['subscriptionActive']);
        $this->assertSame(90, $active['pilot']['fleet'][0]['cpuCapacityLimit']);
        $this->assertSame(50, $active['pilot']['fleet'][0]['cpuCapacity']);
        $this->assertFalse($active['pilot']['fleet'][1]['subscriptionActive']);
        $this->assertSame(50, $active['pilot']['fleet'][1]['cpuCapacityLimit']);
        $this->assertSame(3, $active['pilot']['fleet'][1]['dailyRate']);
        $this->assertSame(1200, $active['pilot']['fleet'][0]['dailyRate']);
        $this->assertSame(-1_400_000, (int) DB::table('movements')
            ->where('member', $active['id'])
            ->where('label', 'Bot subscription · Omega')
            ->value('amount'));
        $this->postFleet([
            'action' => 'subscribe_bot',
            'unit' => $unit,
            'account' => $active['id'],
            'version' => $active['version'],
        ])->assertStatus(409)->assertJsonPath('error', 'This bot already has an active subscription.');
        $this->postFleet([
            'action' => 'set_cpu_capacity',
            'unit' => $unit,
            'capacity' => 75,
            'account' => $active['id'],
            'version' => $active['version'],
        ])->assertOk();
        $active = $this->getJson('/api/fleet?view=mine')->assertOk()->json();
        $this->assertSame(75, $active['pilot']['fleet'][0]['cpuCapacity']);
        $this->assertSame(50, $active['pilot']['fleet'][1]['cpuCapacity']);
        $this->postFleet([
            'action' => 'set_cpu_capacity',
            'unit' => $unsubscribedUnit,
            'capacity' => 51,
            'account' => $active['id'],
            'version' => $active['version'],
        ])->assertForbidden();

        DB::table('members')->where('id', $active['id'])->update([
            'premium_until' => 1,
            'cpu_capacity' => 50,
            'premium_capacity' => 90,
        ]);
        DB::table('bot_subscriptions')->where('member', $active['id'])->update(['expires_at' => 1]);
        $expired = $this->getJson('/api/fleet?view=mine')->assertOk()->json();
        $this->assertFalse($expired['pilot']['premiumActive']);
        $this->assertSame(50, $expired['pilot']['cpuCapacity']);
        $this->assertSame(50, $expired['pilot']['premiumCapacity']);
        $this->assertFalse($expired['pilot']['fleet'][0]['subscriptionActive']);
        $this->assertSame(50, $expired['pilot']['fleet'][0]['cpuCapacityLimit']);
        $this->assertSame(50, $expired['pilot']['fleet'][0]['cpuCapacity']);
        $this->assertSame(600, $expired['pilot']['fleet'][0]['dailyRate']);
    }

    public function test_bot_subscription_rejects_insufficient_balance_without_charging(): void
    {
        $pilot = User::factory()->create();
        $admin = User::factory()->create(['is_admin' => true]);
        $this->actingAs($admin);
        $this->postFleet([
            'action' => 'configure_premium',
            'price' => '15.99',
            'duration_days' => '14',
            'capacity_limit' => '90',
        ])->assertOk();

        $this->actingAs($pilot);
        $this->postFleet(['action' => 'signin'])->assertOk();
        $member = $this->getJson('/api/fleet?view=mine')->assertOk()->json();
        $portfolio = json_decode(
            DB::table('members')->where('id', $member['id'])->value('portfolio'),
            true,
            512,
            JSON_THROW_ON_ERROR,
        );
        $portfolio['base'] = 30_000;
        DB::table('members')->where('id', $member['id'])->update([
            'portfolio' => json_encode($portfolio, JSON_THROW_ON_ERROR),
        ]);
        $member = $this->getJson('/api/fleet?view=mine')->assertOk()->json();
        $this->postFleet([
            'action' => 'activate',
            'bot' => 0,
            'account' => $member['id'],
            'version' => $member['version'],
        ])->assertOk();
        $member = $this->getJson('/api/fleet?view=mine')->assertOk()->json();

        $this->postFleet([
            'action' => 'subscribe_bot',
            'unit' => $member['pilot']['fleet'][0]['unit'],
            'account' => $member['id'],
            'version' => $member['version'],
        ])->assertStatus(409)->assertJsonPath('error', 'Insufficient available credits.');

        $unchanged = $this->getJson('/api/fleet?view=mine')->assertOk()->json();
        $this->assertFalse($unchanged['pilot']['premiumActive']);
        $this->assertEquals(0, $unchanged['pilot']['balance']);
        $this->assertFalse(DB::table('movements')
            ->where('member', $member['id'])
            ->where('label', 'Bot subscription · Pixel')
            ->exists());
    }

    public function test_recent_interest_credit_is_pushed_once_to_subscribed_member(): void
    {
        $user = User::factory()->create();
        $this->actingAs($user);
        $this->postFleet(['action' => 'signin'])->assertOk();
        $member = DB::table('members')->where('user_id', $user->id)->first();
        $state = [
            'base' => 5000,
            'held' => 0,
            'fleet' => [[
                'i' => 0,
                'start' => 0,
                'activated' => (int) floor(microtime(true) * 1000) - 86_401_000,
                'legacyPaid' => 0,
                'lastCreditAt' => (int) floor(microtime(true) * 1000) - 86_401_000,
                'granted' => false,
                'unit' => (string) Str::uuid(),
            ]],
            'members' => 0,
            'payout' => 'GCash',
        ];
        DB::table('members')->where('id', $member->id)->update(['portfolio' => json_encode($state, JSON_THROW_ON_ERROR)]);
        DB::table('push_devices')->insert([
            'endpoint_hash' => hash('sha256', 'https://fcm.googleapis.com/fcm/send/member'),
            'endpoint' => 'https://fcm.googleapis.com/fcm/send/member',
            'user_id' => $user->id,
            'p256dh' => str_repeat('a', 87),
            'auth' => str_repeat('b', 22),
            'content_encoding' => 'aes128gcm',
            'created' => (int) floor(microtime(true) * 1000),
        ]);
        config(['fleet.push.private_key' => 'configured']);
        $push = \Mockery::mock(FleetPushNotifier::class);
        $push->shouldReceive('publicKey')->twice()->andReturn('public');
        $push->shouldReceive('sendToUser')
            ->once()
            ->withArgs(fn ($id, $title, $body, $url, $tag) => $id === $user->id
                && $title === 'Daily interest credited'
                && str_contains($body, '₱3.00')
                && $url === '/'
                && $tag === 'interest-credit')
            ->andReturn(true);
        $this->app->instance(FleetPushNotifier::class, $push);

        Artisan::call('fleet:notify-interest');
        Artisan::call('fleet:notify-interest');

        $this->assertDatabaseHas('push_credit_events', [
            'user_id' => $user->id,
            'amount' => 300,
        ]);
        $this->assertNotNull(DB::table('push_credit_events')->where('user_id', $user->id)->value('sent_at'));
    }

    public function test_member_live_preview_comes_from_the_server_without_changing_wallet_balance(): void
    {
        $member = User::factory()->create();
        $this->actingAs($member);
        $this->postFleet(['action' => 'signin'])->assertOk();
        $memberView = $this->getJson('/api/fleet?view=mine')->assertOk()->json();

        $admin = User::factory()->create(['is_admin' => true]);
        $this->actingAs($admin);
        $this->postFleet([
            'action' => 'adjust',
            'member' => $memberView['id'],
            'version' => $memberView['version'],
            'direction' => 'credit',
            'amount' => '500',
            'reason' => 'Live preview test',
        ])->assertOk();

        $this->actingAs($member);
        $memberView = $this->getJson('/api/fleet?view=mine')->assertOk()->json();
        $this->postFleet([
            'action' => 'activate',
            'account' => $memberView['id'],
            'version' => $memberView['version'],
            'bot' => 0,
        ])->assertOk();
        $balance = $this->getJson('/api/fleet?view=mine')->assertOk()->json('pilot.balance');

        $preview = $this->getJson('/api/fleet?view=preview&slot=0')
            ->assertOk()
            ->assertJsonStructure(['earned_cents'])
            ->json('earned_cents');

        $this->assertIsInt($preview);
        $this->assertGreaterThanOrEqual(0, $preview);
        $this->assertLessThanOrEqual(7_800, $preview);
        $this->assertSame($balance, $this->getJson('/api/fleet?view=mine')->assertOk()->json('pilot.balance'));
        $this->getJson('/api/fleet?view=preview&slot=1')->assertNotFound();
    }

    public function test_direct_referrals_earn_thirty_percent_on_each_referred_bot_activation(): void
    {
        $inviter = User::factory()->create();
        $this->actingAs($inviter);
        $this->postFleet(['action' => 'signin'])->assertOk();
        $inviterView = $this->getJson('/api/fleet?view=mine')->assertOk()->json();
        $code = $inviterView['pilot']['referralCode'];
        $this->assertMatchesRegularExpression('/^[A-Z0-9]{12}$/', $code);

        $this->post('/logout')->assertRedirect('/');
        $this->post('/register', [
            'name' => 'Referred Pilot',
            'email' => 'referred@example.test',
            'password' => 'correct-horse-battery',
            'password_confirmation' => 'correct-horse-battery',
            'invite' => $code,
            'return_to' => '/?sync=1',
        ])->assertRedirect(route('pin.setup', ['return_to' => '/?sync=1']));

        $referred = User::query()->where('email', 'referred@example.test')->firstOrFail();
        $this->assertSame($inviter->id, $referred->referred_by_id);
        $this->post('/pin/setup', [
            'pin' => '4826',
            'pin_confirmation' => '4826',
            'return_to' => '/?sync=1',
        ])->assertRedirect('/?sync=1');
        $this->postFleet(['action' => 'signin'])->assertOk();
        $referredView = $this->getJson('/api/fleet?view=mine')->assertOk()->json();

        $this->actingAs($inviter);
        $this->getJson('/api/fleet?view=mine&revision='.$inviterView['id'].'-'.$inviterView['version'].'-'.$inviterView['day'].'-0')
            ->assertOk()
            ->assertJsonPath('pilot.referralCount', 1);

        $this->actingAs(User::factory()->create(['is_admin' => true]));
        $this->postFleet([
            'action' => 'adjust',
            'member' => $referredView['id'],
            'version' => $referredView['version'],
            'direction' => 'credit',
            'amount' => '2000',
            'reason' => 'Fund activation test',
        ])->assertOk();

        $this->actingAs($referred->fresh());
        foreach ([0, 1] as $bot) {
            $member = $this->getJson('/api/fleet?view=mine')->assertOk()->json();
            $this->postFleet([
                'action' => 'activate',
                'account' => $member['id'],
                'version' => $member['version'],
                'bot' => $bot,
            ])->assertOk()->assertJsonPath('action', 'Activated bot');
        }

        $this->actingAs($inviter);
        $updated = $this->getJson('/api/fleet?view=mine')->assertOk()->json();
        $this->assertEquals(380, $updated['pilot']['balance']);
        $this->assertSame(1, $updated['pilot']['referralCount']);
        $this->assertSame(2, $updated['pilot']['referralActivations']);
        $this->assertEquals(330, $updated['pilot']['referralCommission']);
        $this->assertSame(2, DB::table('audit')->where('action', 'Referral commission')->count());

        $this->postFleet(['action' => 'team'])->assertBadRequest();
    }

    public function test_registration_rejects_an_invalid_referral_code(): void
    {
        $this->from('/register')->post('/register', [
            'name' => 'Unlinked Pilot',
            'email' => 'unlinked@example.test',
            'password' => 'correct-horse-battery',
            'password_confirmation' => 'correct-horse-battery',
            'invite' => 'INVALIDCODE1',
        ])->assertSessionHasErrors('invite');

        $this->assertDatabaseMissing('users', ['email' => 'unlinked@example.test']);
    }

    public function test_withdrawal_hold_is_released_when_admin_rejects_it(): void
    {
        $pilot = User::factory()->create();
        $this->actingAs($pilot);
        $this->postFleet(['action' => 'signin'])->assertOk();

        $mine = $this->getJson('/api/fleet?view=mine')->assertOk()->json();
        $memberId = $mine['id'];
        $version = $mine['version'];

        $this->postFleet([
            'action' => 'request',
            'account' => $memberId,
            'version' => $version,
            'kind' => 'withdrawal',
            'amount' => '20.50',
            'channel' => 'GCash',
        ])->assertStatus(400);

        $this->postFleet([
            'action' => 'request',
            'account' => $memberId,
            'version' => $version,
            'kind' => 'withdrawal',
            'amount' => '20.50',
            'channel' => 'GCash',
            'account_number' => '09171234567',
        ])->assertOk();

        $held = $this->getJson('/api/fleet?view=mine')->assertOk()->json();
        $this->assertSame(29.5, $held['pilot']['balance']);
        $this->assertSame(20.5, $held['pilot']['held']);
        $this->assertSame('09171234567', $held['requests'][0]['account_number']);

        $requestId = $held['requests'][0]['id'];
        $version = $held['version'];
        $admin = User::factory()->create(['is_admin' => true]);
        $this->actingAs($admin);

        $this->postFleet([
            'action' => 'review',
            'member' => $memberId,
            'version' => $version,
            'request' => $requestId,
            'decision' => 'rejected',
            'reason' => 'Demo request rejected',
        ])->assertOk()->assertJsonPath('action', 'Withdrawal rejected');

        $this->actingAs($pilot);
        $restored = $this->getJson('/api/fleet?view=mine')->assertOk()->json();
        $this->assertEquals(50.0, $restored['pilot']['balance']);
        $this->assertEquals(0.0, $restored['pilot']['held']);
        $this->assertSame('rejected', $restored['requests'][0]['status']);
    }

    public function test_admin_can_cancel_a_pending_qr_topup_without_crediting_the_member(): void
    {
        $pilot = User::factory()->create();
        $this->actingAs($pilot);
        $this->postFleet(['action' => 'signin'])->assertOk();
        $member = $this->getJson('/api/fleet?view=mine')->assertOk()->json();
        $this->postFleet([
            'action' => 'request',
            'account' => $member['id'],
            'version' => $member['version'],
            'kind' => 'deposit',
            'amount' => '300.00',
            'channel' => 'InstaPay',
        ])->assertOk();
        $pending = $this->getJson('/api/fleet?view=mine')->assertOk()->json();

        $admin = User::factory()->create(['is_admin' => true]);
        $this->actingAs($admin);
        $adminMember = $this->getJson('/api/fleet?view=member&id='.$member['id'])->assertOk()->json();
        $this->postFleet([
            'action' => 'review',
            'member' => $member['id'],
            'version' => $adminMember['version'],
            'request' => $pending['requests'][0]['id'],
            'decision' => 'cancelled',
        ])->assertOk()->assertJsonPath('action', 'Deposit cancelled');

        $this->actingAs($pilot);
        $cancelled = $this->getJson('/api/fleet?view=mine')->assertOk()->json();
        $this->assertSame('cancelled', $cancelled['requests'][0]['status']);
        $this->assertEquals(50.0, $cancelled['pilot']['balance']);
    }

    public function test_admin_cancellation_releases_a_pending_withdrawal_hold(): void
    {
        $pilot = User::factory()->create();
        $this->actingAs($pilot);
        $this->postFleet(['action' => 'signin'])->assertOk();
        $member = $this->getJson('/api/fleet?view=mine')->assertOk()->json();
        $this->postFleet([
            'action' => 'request',
            'account' => $member['id'],
            'version' => $member['version'],
            'kind' => 'withdrawal',
            'amount' => '20.50',
            'channel' => 'GCash',
            'account_number' => '09171234567',
        ])->assertOk();
        $pending = $this->getJson('/api/fleet?view=mine')->assertOk()->json();

        $admin = User::factory()->create(['is_admin' => true]);
        $this->actingAs($admin);
        $adminMember = $this->getJson('/api/fleet?view=member&id='.$member['id'])->assertOk()->json();
        $this->postFleet([
            'action' => 'review',
            'member' => $member['id'],
            'version' => $adminMember['version'],
            'request' => $pending['requests'][0]['id'],
            'decision' => 'cancelled',
        ])->assertOk()->assertJsonPath('action', 'Withdrawal cancelled');

        $this->actingAs($pilot);
        $cancelled = $this->getJson('/api/fleet?view=mine')->assertOk()->json();
        $this->assertSame('cancelled', $cancelled['requests'][0]['status']);
        $this->assertEquals(50.0, $cancelled['pilot']['balance']);
        $this->assertEquals(0.0, $cancelled['pilot']['held']);
    }

    public function test_repeating_the_same_operation_key_is_idempotent(): void
    {
        $this->actingAs(User::factory()->create());
        $this->postFleet(['action' => 'signin'])->assertOk();
        $member = $this->getJson('/api/fleet?view=mine')->assertOk()->json();
        $operation = [
            'key' => (string) Str::uuid(),
            'action' => 'claim',
            'account' => $member['id'],
            'version' => $member['version'],
        ];

        $this->postFleet($operation)->assertOk()->assertJsonPath('action', 'Daily check-in');
        $this->postFleet($operation)->assertOk()->assertJsonPath('duplicate', true);

        $this->assertSame(1, DB::table('audit')->where('action', 'Daily check-in')->count());
    }

    public function test_receipt_upload_is_private_and_admin_access_is_authenticated(): void
    {
        Storage::fake('local');
        $pilot = User::factory()->create();
        $this->actingAs($pilot);
        $this->postFleet(['action' => 'signin'])->assertOk();
        $member = $this->getJson('/api/fleet?view=mine')->assertOk()->json();
        $image = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2P4//8/AwAI/AL+Xyhk/wAAAABJRU5ErkJggg==';

        $this->postFleet([
            'action' => 'request',
            'account' => $member['id'],
            'version' => $member['version'],
            'kind' => 'deposit',
            'amount' => '300.00',
            'channel' => 'InstaPay',
            'image' => $image,
        ])->assertOk();

        $request = $this->getJson('/api/fleet?view=mine')->assertOk()->json()['requests'][0];
        $this->actingAs(User::factory()->create(['is_admin' => true]));
        $this->get('/api/fleet?view=receipt&id='.$request['id'])
            ->assertOk()
            ->assertHeader('Content-Type', 'image/png');
        Storage::disk('local')->assertExists('receipts/'.$request['id']);
    }

    public function test_topup_qr_is_uploaded_privately_and_approval_needs_no_member_confirmation(): void
    {
        Storage::fake('local');
        $pilot = User::factory()->create();
        $this->actingAs($pilot);
        $this->postFleet(['action' => 'signin'])->assertOk();
        $member = $this->getJson('/api/fleet?view=mine')->assertOk()->json();

        $this->postFleet([
            'action' => 'request',
            'account' => $member['id'],
            'version' => $member['version'],
            'kind' => 'deposit',
            'amount' => '300.00',
            'channel' => 'InstaPay',
        ])->assertOk();
        $pending = $this->getJson('/api/fleet?view=mine')->assertOk()->json();
        $request = $pending['requests'][0];
        $this->assertTrue((bool) $request['qr_required']);
        $this->assertFalse((bool) $request['qr_uploaded']);
        $this->get('/api/fleet?view=qr&id='.$request['id'])->assertNotFound();

        $admin = User::factory()->create(['is_admin' => true]);
        $this->actingAs($admin);
        $adminMember = $this->getJson('/api/fleet?view=member&id='.$member['id'])->assertOk()->json();
        $review = [
            'action' => 'review',
            'member' => $member['id'],
            'version' => $adminMember['version'],
            'request' => $request['id'],
            'decision' => 'approved',
            'reason' => '',
        ];
        $this->postFleet($review)->assertStatus(409);

        $image = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2P4//8/AwAI/AL+Xyhk/wAAAABJRU5ErkJggg==';
        $this->postFleet([
            'action' => 'upload_qr',
            'member' => $member['id'],
            'version' => $adminMember['version'],
            'request' => $request['id'],
            'image' => $image,
        ])->assertOk()->assertJsonPath('action', 'QR uploaded');

        $this->actingAs(User::factory()->create());
        $this->get('/api/fleet?view=qr&id='.$request['id'])->assertNotFound();
        $this->actingAs($pilot);
        $ready = $this->getJson('/api/fleet?view=mine')->assertOk()->json();
        $this->assertEquals(50, $ready['pilot']['balance']);
        $this->assertTrue((bool) $ready['requests'][0]['qr_uploaded']);
        $this->get('/api/fleet?view=qr&id='.$request['id'])
            ->assertOk()
            ->assertHeader('Content-Type', 'image/png');

        $this->actingAs($admin);
        $adminMember = $this->getJson('/api/fleet?view=member&id='.$member['id'])->assertOk()->json();
        $review['version'] = $adminMember['version'];
        $this->postFleet($review)->assertOk()->assertJsonPath('action', 'Deposit approved');
        $this->actingAs($pilot);
        $approved = $this->getJson('/api/fleet?view=mine')
            ->assertOk()
            ->assertJsonPath('pilot.balance', 350)
            ->assertJsonPath('requests.0.status', 'approved')
            ->json();
        $this->assertFalse((bool) $approved['requests'][0]['confirmed']);
        Storage::disk('local')->assertExists('topup-qr/'.$request['id'].'.png');
    }

    public function test_admin_can_upload_qr_for_a_legacy_pending_deposit(): void
    {
        Storage::fake('local');
        $pilot = User::factory()->create();
        $this->actingAs($pilot);
        $this->postFleet(['action' => 'signin'])->assertOk();
        $member = $this->getJson('/api/fleet?view=mine')->assertOk()->json();
        $this->postFleet([
            'action' => 'request',
            'account' => $member['id'],
            'version' => $member['version'],
            'kind' => 'deposit',
            'amount' => '300.00',
            'channel' => 'InstaPay',
        ])->assertOk();
        $request = $this->getJson('/api/fleet?view=mine')->assertOk()->json()['requests'][0];
        DB::table('requests')->where('id', $request['id'])->update(['qr_required' => false]);

        $this->actingAs($pilot);
        $this->getJson('/api/fleet?view=mine')
            ->assertOk()
            ->assertJsonPath('requests.0.qr_required', true);

        $admin = User::factory()->create(['is_admin' => true]);
        $this->actingAs($admin);
        $adminMember = $this->getJson('/api/fleet?view=member&id='.$member['id'])->assertOk()->json();
        $image = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2P4//8/AwAI/AL+Xyhk/wAAAABJRU5ErkJggg==';
        $this->postFleet([
            'action' => 'upload_qr',
            'member' => $member['id'],
            'version' => $adminMember['version'],
            'request' => $request['id'],
            'image' => $image,
        ])->assertOk()->assertJsonPath('action', 'QR uploaded');

        $uploaded = $this->getJson('/api/fleet?view=member&id='.$member['id'])
            ->assertOk()
            ->json();
        $this->assertTrue((bool) $uploaded['requests'][0]['qr_uploaded']);
        Storage::disk('local')->assertExists('topup-qr/'.$request['id'].'.png');
    }

    public function test_admin_can_send_saved_instapay_qr_to_the_member(): void
    {
        Storage::fake('local');
        $pilot = User::factory()->create();
        $this->actingAs($pilot);
        $this->postFleet(['action' => 'signin'])->assertOk();
        $member = $this->getJson('/api/fleet?view=mine')->assertOk()->json();

        $this->postFleet([
            'action' => 'request',
            'account' => $member['id'],
            'version' => $member['version'],
            'kind' => 'deposit',
            'amount' => '300.00',
            'channel' => 'InstaPay',
        ])->assertOk();
        $request = $this->getJson('/api/fleet?view=mine')->assertOk()->json()['requests'][0];

        $this->actingAs(User::factory()->create(['is_admin' => true]));
        $adminMember = $this->getJson('/api/fleet?view=member&id='.$member['id'])->assertOk()->json();
        $this->postFleet([
            'action' => 'upload_default_qr',
            'member' => $member['id'],
            'version' => $adminMember['version'],
            'request' => $request['id'],
        ])->assertOk()->assertJsonPath('action', 'QR uploaded');

        $this->actingAs($pilot);
        $response = $this->get('/api/fleet?view=qr&id='.$request['id'])
            ->assertOk()
            ->assertHeader('Content-Type', 'image/png');
        $this->assertSame(file_get_contents(resource_path('images/instapay-qr.png')), $response->getContent());
        Storage::disk('local')->assertExists('topup-qr/'.$request['id'].'.png');
    }

    public function test_admin_can_manage_multiple_payment_qr_options_and_select_one_for_a_request(): void
    {
        Storage::fake('local');
        $image = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2P4//8/AwAI/AL+Xyhk/wAAAABJRU5ErkJggg==';
        $pilot = User::factory()->create();
        $this->actingAs($pilot);
        $this->postFleet(['action' => 'signin'])->assertOk();
        $member = $this->getJson('/api/fleet?view=mine')->assertOk()->json();
        $this->postFleet([
            'action' => 'request',
            'account' => $member['id'],
            'version' => $member['version'],
            'kind' => 'deposit',
            'amount' => '300.00',
            'channel' => 'InstaPay',
        ])->assertOk();
        $request = $this->getJson('/api/fleet?view=mine')->assertOk()->json()['requests'][0];

        $this->postFleet(['action' => 'create_payment_qr', 'name' => 'Unauthorized QR', 'image' => $image])
            ->assertForbidden();
        $admin = User::factory()->create(['is_admin' => true]);
        $this->actingAs($admin);
        $this->postFleet(['action' => 'create_payment_qr', 'name' => 'Main InstaPay', 'image' => $image])
            ->assertOk()->assertJsonPath('action', 'Payment QR saved');
        $this->postFleet(['action' => 'create_payment_qr', 'name' => 'Backup wallet', 'image' => $image])
            ->assertOk()->assertJsonPath('action', 'Payment QR saved');
        $options = $this->getJson('/api/fleet?view=summary')->assertOk()->json()['paymentQrs'];
        $this->assertCount(2, $options);
        $selected = collect($options)->firstWhere('name', 'Backup wallet');
        $this->assertNotNull($selected);

        $adminMember = $this->getJson('/api/fleet?view=member&id='.$member['id'])->assertOk()->json();
        $this->postFleet([
            'action' => 'use_payment_qr',
            'member' => $member['id'],
            'version' => $adminMember['version'],
            'request' => $request['id'],
            'payment_qr_id' => $selected['id'],
        ])->assertOk()->assertJsonPath('action', 'Saved payment QR sent');

        $this->actingAs($pilot);
        $qrResponse = $this->get('/api/fleet?view=qr&id='.$request['id'])
            ->assertOk()
            ->assertHeader('Content-Type', 'image/png');
        $this->assertSame(base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2P4//8/AwAI/AL+Xyhk/wAAAABJRU5ErkJggg=='), $qrResponse->getContent());
        $this->get('/api/fleet?view=payment-qr&id='.$selected['id'])->assertForbidden();
        Storage::disk('local')->assertExists('payment-qr-library/'.$selected['id'].'.png');
        Storage::disk('local')->assertExists('topup-qr/'.$request['id'].'.png');

        $this->actingAs($admin);
        $this->postFleet([
            'action' => 'set_payment_qr_active',
            'id' => $selected['id'],
            'active' => false,
        ])->assertOk()->assertJsonPath('action', 'Payment QR paused');
        $this->assertFalse((bool) collect($this->getJson('/api/fleet?view=summary')->assertOk()->json()['paymentQrs'])
            ->firstWhere('id', $selected['id'])['active']);

        $this->actingAs($pilot);
        $member = $this->getJson('/api/fleet?view=mine')->assertOk()->json();
        $this->postFleet([
            'action' => 'request',
            'account' => $member['id'],
            'version' => $member['version'],
            'kind' => 'deposit',
            'amount' => '300.00',
            'channel' => 'InstaPay',
        ])->assertOk();
        $secondRequest = $this->getJson('/api/fleet?view=mine')->assertOk()->json()['requests'][0];
        $this->actingAs($admin);
        $adminMember = $this->getJson('/api/fleet?view=member&id='.$member['id'])->assertOk()->json();
        $this->postFleet([
            'action' => 'use_payment_qr',
            'member' => $member['id'],
            'version' => $adminMember['version'],
            'request' => $secondRequest['id'],
            'payment_qr_id' => $selected['id'],
        ])->assertStatus(409)->assertJsonPath('error', 'This payment QR option is no longer available.');
    }

    public function test_saved_instapay_qr_cannot_be_used_for_other_payment_channels(): void
    {
        Storage::fake('local');
        $pilot = User::factory()->create();
        $this->actingAs($pilot);
        $this->postFleet(['action' => 'signin'])->assertOk();
        $member = $this->getJson('/api/fleet?view=mine')->assertOk()->json();

        $requestId = (string) Str::uuid();
        DB::table('requests')->insert([
            'id' => $requestId,
            'member' => $member['id'],
            'kind' => 'deposit',
            'amount' => 30000,
            'channel' => 'Maya',
            'qr_required' => true,
            'created' => (int) (microtime(true) * 1000),
        ]);

        $this->actingAs(User::factory()->create(['is_admin' => true]));
        $adminMember = $this->getJson('/api/fleet?view=member&id='.$member['id'])->assertOk()->json();
        $this->postFleet([
            'action' => 'upload_default_qr',
            'member' => $member['id'],
            'version' => $adminMember['version'],
            'request' => $requestId,
        ])->assertStatus(409)->assertJsonPath('error', 'The saved QR code is only available for InstaPay requests.');

        Storage::disk('local')->assertMissing('topup-qr/'.$requestId.'.png');
    }

    public function test_deposit_requests_only_allow_instapay(): void
    {
        $pilot = User::factory()->create();
        $this->actingAs($pilot);
        $this->postFleet(['action' => 'signin'])->assertOk();
        $member = $this->getJson('/api/fleet?view=mine')->assertOk()->json();

        foreach (['GCash', 'Maya'] as $channel) {
            $this->postFleet([
                'action' => 'request',
                'account' => $member['id'],
                'version' => $member['version'],
                'kind' => 'deposit',
                'amount' => '300.00',
                'channel' => $channel,
            ])->assertStatus(400)->assertJsonPath('error', 'Choose a supported payment method.');
        }

        $this->postFleet([
            'action' => 'request',
            'account' => $member['id'],
            'version' => $member['version'],
            'kind' => 'deposit',
            'amount' => '300.00',
            'channel' => 'InstaPay',
        ])->assertOk();
    }

    public function test_pending_topup_can_be_cancelled_before_qr_upload(): void
    {
        $pilot = User::factory()->create();
        $this->actingAs($pilot);
        $this->postFleet(['action' => 'signin'])->assertOk();
        $member = $this->getJson('/api/fleet?view=mine')->assertOk()->json();
        $this->postFleet([
            'action' => 'request',
            'account' => $member['id'],
            'version' => $member['version'],
            'kind' => 'deposit',
            'amount' => '300.00',
            'channel' => 'InstaPay',
        ])->assertOk();
        $pending = $this->getJson('/api/fleet?view=mine')->assertOk()->json();

        $this->postFleet([
            'action' => 'cancel_topup',
            'account' => $pending['id'],
            'version' => $pending['version'],
            'request' => $pending['requests'][0]['id'],
        ])->assertOk()->assertJsonPath('action', 'Top-up request cancelled');
        $this->getJson('/api/fleet?view=mine')
            ->assertOk()
            ->assertJsonPath('requests.0.status', 'cancelled')
            ->assertJsonPath('pilot.balance', 50);
    }

    public function test_fleet_writes_require_same_origin_and_admin_views_require_admin_role(): void
    {
        $this->actingAs(User::factory()->create());

        $this->withHeaders(['X-Fleet-Request' => '1'])
            ->postJson('/api/fleet', ['key' => (string) Str::uuid(), 'action' => 'signin'])
            ->assertForbidden();

        $this->getJson('/api/fleet?view=summary')->assertForbidden();
    }

    public function test_legacy_sync_link_redirects_to_the_single_account_home(): void
    {
        $this->get('/sync')->assertRedirect('/');

        $this->actingAs(User::factory()->create())
            ->get('/sync')
            ->assertRedirect('/');
    }

    public function test_browser_local_profile_import_is_unverified_and_only_once(): void
    {
        $this->actingAs(User::factory()->create());
        $this->postFleet(['action' => 'signin'])->assertOk();
        $member = $this->getJson('/api/fleet?view=mine')->assertOk()->json();
        $now = (int) floor(microtime(true) * 1000);
        $day = 86_400_000;
        $profile = [
            'balance' => '125.00',
            'fleet' => [[
                'i' => 0,
                'start' => 1,
                'last' => 1,
                'activated' => $now - 20 * $day,
                'paid' => 0,
                'lastCreditAt' => $now - 10 * $day,
                'granted' => false,
            ]],
        ];
        $account = ['account' => $member['id'], 'version' => $member['version']];

        $this->postFleet([
            'action' => 'import_legacy_profile',
            ...$account,
            'legacyProfile' => $profile,
        ])
            ->assertOk()
            ->assertJsonPath('botCount', 1)
            ->assertJsonPath('value', 12500);

        $updated = $this->getJson('/api/fleet?view=mine')->assertOk();
        $updated->assertJsonPath('pilot.balance', 175)
            ->assertJsonPath('pilot.fleet.0.i', 0)
            ->assertJsonPath('pilot.legacyProfileImport.unverified', true)
            ->assertJsonPath('pilot.legacyProfileImport.botCount', 1);

        $updatedMember = $updated->json();
        $this->postFleet([
            'action' => 'import_legacy_profile',
            'account' => $updatedMember['id'],
            'version' => $updatedMember['version'],
            'legacyProfile' => $profile,
        ])->assertStatus(409)
            ->assertJsonPath('error', 'A browser profile has already been imported into this account.');
    }

    public function test_browser_local_profile_import_rejects_malformed_values(): void
    {
        $this->actingAs(User::factory()->create());
        $this->postFleet(['action' => 'signin'])->assertOk();
        $member = $this->getJson('/api/fleet?view=mine')->assertOk()->json();

        $this->postFleet([
            'action' => 'import_legacy_profile',
            'account' => $member['id'],
            'version' => $member['version'],
            'legacyProfile' => ['balance' => '1e6', 'fleet' => []],
        ])->assertBadRequest()
            ->assertJsonPath('error', 'The saved profile has an invalid wallet balance.');
    }

    public function test_laravel_auth_opens_the_themed_login_screen(): void
    {
        $this->get('/login')
            ->assertRedirect('/login/form?return_to=%2F');

        $this->get('/login/form')
            ->assertOk()
            ->assertSee('class="gate gate-login"', false)
            ->assertSee('<meta property="og:image" content="'.e(asset('preview.jpeg')).'">', false)
            ->assertSee('name="return_to"', false);

        $this->get('/register?invite=ABCDEF123456')
            ->assertOk()
            ->assertSee('class="gate gate-signup"', false)
            ->assertSee('<title>Create account · ZEC worker</title>', false)
            ->assertSee('<meta property="og:title" content="ZEC crypto mining">', false)
            ->assertSee('name="invite"', false)
            ->assertSee('value="ABCDEF123456"', false);
    }

    public function test_login_from_the_branded_form_returns_to_the_single_account_home(): void
    {
        $user = User::factory()->create([
            'email' => 'pilot-login@example.test',
            'password' => Hash::make('correct-horse-battery'),
        ]);
        $push = \Mockery::mock(FleetPushNotifier::class);
        $push->shouldReceive('publicKey')->byDefault()->andReturn(null);
        $push->shouldReceive('sendToAdmins')
            ->once()
            ->withArgs(fn ($title, $body, $url, $tag) => $title === 'Zcash account login'
                && str_contains($body, $user->name)
                && $url === '/admin#alerts'
                && $tag === 'member-login-'.$user->id)
            ->andReturn(true);
        $this->app->instance(FleetPushNotifier::class, $push);

        $this->from('/login/form?return_to=%2F')
            ->post('/login', [
                'email' => $user->email,
                'password' => 'correct-horse-battery',
                'return_to' => '/',
            ])
            ->assertRedirect('/');

        $this->assertAuthenticatedAs($user);
    }

    public function test_fleet_writes_enforce_json_size_and_push_endpoint_limits(): void
    {
        $this->actingAs(User::factory()->create());

        $headers = ['X-Fleet-Request' => '1', 'Origin' => rtrim(config('app.url'), '/')];
        $this->withHeaders($headers)
            ->post('/api/fleet', ['key' => (string) Str::uuid(), 'action' => 'signin'], ['Content-Type' => 'text/plain'])
            ->assertForbidden();

        $this->postFleet(['action' => 'signin', 'padding' => str_repeat('x', 2_850_001)])
            ->assertStatus(413);

        $this->actingAs(User::factory()->create(['is_admin' => true]));
        $this->postFleet([
            'action' => 'subscribe',
            'endpoint' => 'https://fcm.googleapis.com.attacker.test/token',
        ])->assertBadRequest();
    }

    public function test_admin_can_load_dashboard_and_read_synced_member_summary(): void
    {
        $pilot = User::factory()->create();
        $this->actingAs($pilot);
        $this->postFleet(['action' => 'signin'])->assertOk();
        $admin = User::factory()->create(['is_admin' => true]);
        $this->actingAs($admin);

        $this->withoutVite()->get('/admin')->assertOk()->assertSee('fleet-admin', false);
        $this->getJson('/api/fleet?view=summary')
            ->assertOk()
            ->assertJsonPath('members.0.email', $pilot->email)
            ->assertJsonPath('members.0.available', 5000);
    }

    public function test_admin_and_member_accounts_are_strictly_separated(): void
    {
        $password = 'correct-horse-battery';
        $admin = User::factory()->create([
            'email' => 'admin@example.test',
            'password' => Hash::make($password),
            'is_admin' => true,
        ]);

        $this->post('/login', [
            'email' => $admin->email,
            'password' => $password,
            'return_to' => '/?sync=1',
        ])->assertRedirect('/admin');
        $this->assertAuthenticatedAs($admin);
        $this->get('/')->assertRedirect('/admin');
        $this->get('/sync')->assertRedirect('/admin');
        $this->getJson('/api/fleet?view=mine')->assertForbidden();
        $this->postFleet(['action' => 'signin'])->assertForbidden();
        $this->get('/operations/'.Str::uuid())->assertForbidden();
        $this->assertDatabaseMissing('members', ['user_id' => $admin->id]);
        $this->withoutVite()->get('/admin')->assertOk();
        $this->get('/signout-with-chatgpt')
            ->assertOk()
            ->assertSee('Sign out?', false)
            ->assertSee('href="/admin"', false);

        $this->post('/logout')->assertRedirect('/');
        $member = User::factory()->create();
        $this->actingAs($member);
        $this->get('/')
            ->assertOk()
            ->assertSee('<meta property="og:image" content="'.e(asset('preview.jpeg')).'">', false)
            ->assertSee('<meta name="twitter:image" content="'.e(asset('preview.jpeg')).'">', false)
            ->assertSee('<meta name="twitter:card" content="summary_large_image">', false);
        $this->get('/admin')->assertForbidden();
        $this->getJson('/api/fleet?view=summary')->assertForbidden();
    }

    private function postFleet(array $body)
    {
        return $this->withHeaders([
            'Origin' => rtrim(config('app.url'), '/'),
            'X-Fleet-Request' => '1',
        ])->postJson('/api/fleet', ['key' => (string) Str::uuid(), ...$body]);
    }
}

<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

final class PromotionTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_publish_pause_and_delete_a_promotion(): void
    {
        $this->actingAs(User::factory()->create(['is_admin' => true]));
        $this->withoutVite()->get('/admin/promotions')->assertOk()->assertSee('Promotions & offers');

        $start = now('Asia/Manila')->subMinute()->format('Y-m-d\TH:i');
        $end = now('Asia/Manila')->addDay()->format('Y-m-d\TH:i');
        $this->post('/admin/promotions', [
            'kind' => 'subscription',
            'title' => 'Current subscription offer',
            'message' => 'A verified, time-limited subscription offer.',
            'starts_at' => $start,
            'ends_at' => $end,
            'active' => '1',
        ])->assertRedirect(route('admin.promotions'));

        $promotion = DB::table('promotions')->first();
        $this->assertNotNull($promotion);
        $this->assertTrue((bool) $promotion->active);

        $this->put('/admin/promotions/'.$promotion->id, [
            'kind' => 'worker_upgrade',
            'title' => 'Updated worker offer',
            'message' => 'Updated details.',
            'active' => '1',
        ])->assertRedirect(route('admin.promotions'));
        $this->assertDatabaseHas('promotions', [
            'id' => $promotion->id,
            'kind' => 'worker_upgrade',
            'title' => 'Updated worker offer',
        ]);

        $this->post('/admin/promotions/'.$promotion->id.'/toggle')
            ->assertRedirect(route('admin.promotions'));
        $this->assertDatabaseHas('promotions', ['id' => $promotion->id, 'active' => false]);

        $this->delete('/admin/promotions/'.$promotion->id)
            ->assertRedirect(route('admin.promotions'));
        $this->assertDatabaseMissing('promotions', ['id' => $promotion->id]);
    }

    public function test_member_fleet_only_includes_active_promotions_in_their_availability_window(): void
    {
        $user = User::factory()->create();
        $user->forceFill(['pin_hash' => null])->save();
        $this->actingAs($user);
        $setup = $this->post('/pin/setup', [
            'pin' => '4826',
            'pin_confirmation' => '4826',
            'return_to' => '/',
        ])->assertRedirect('/');
        $cookie = $setup->getCookie('fleet_pin_device');
        $this->assertNotNull($cookie);
        $this->withCookie('fleet_pin_device', $cookie->getValue());

        $this->withHeaders([
            'Origin' => rtrim(config('app.url'), '/'),
            'X-Fleet-Request' => '1',
        ])->postJson('/api/fleet', [
            'key' => (string) Str::uuid(),
            'action' => 'signin',
        ])->assertOk();

        $this->insertPromotion('Available offer', true, now('UTC')->subHour(), now('UTC')->addHour());
        $this->insertPromotion('Scheduled offer', true, now('UTC')->addHour(), now('UTC')->addDay());
        $this->insertPromotion('Expired offer', true, now('UTC')->subDay(), now('UTC')->subHour());
        $this->insertPromotion('Paused offer', false, null, null);

        $first = $this->getJson('/api/fleet?view=mine')
            ->assertOk()
            ->assertJsonCount(1, 'promotions')
            ->assertJsonPath('promotions.0.title', 'Available offer');
        $revision = $first->json('revision');

        $this->getJson('/api/fleet?view=mine&revision='.urlencode($revision))
            ->assertOk()
            ->assertExactJson(['unchanged' => true]);

        $this->insertPromotion('New active offer', true, now('UTC')->subMinute(), now('UTC')->addDay());
        $this->getJson('/api/fleet?view=mine&revision='.urlencode($revision))
            ->assertOk()
            ->assertJsonCount(2, 'promotions');
    }

    public function test_regular_members_cannot_manage_promotions(): void
    {
        $this->actingAs(User::factory()->create());

        $this->withoutVite()->get('/admin/promotions')->assertForbidden();
        $this->post('/admin/promotions', [
            'kind' => 'announcement',
            'title' => 'Not allowed',
            'message' => 'Only administrators may publish this.',
        ])->assertForbidden();
    }

    public function test_member_can_save_and_retrieve_gcash_and_maya_numbers(): void
    {
        $user = User::factory()->create();
        $user->forceFill(['pin_hash' => null])->save();
        $this->actingAs($user);
        $setup = $this->post('/pin/setup', [
            'pin' => '4826',
            'pin_confirmation' => '4826',
            'return_to' => '/',
        ])->assertRedirect('/');
        $cookie = $setup->getCookie('fleet_pin_device');
        $this->assertNotNull($cookie);
        $this->withCookie('fleet_pin_device', $cookie->getValue());

        $this->withHeaders([
            'Origin' => rtrim(config('app.url'), '/'),
            'X-Fleet-Request' => '1',
        ])->postJson('/api/fleet', [
            'key' => (string) Str::uuid(),
            'action' => 'signin',
        ])->assertOk();

        $account = $this->getJson('/api/fleet?view=mine')->assertOk()->json();
        $payout = $this->postFleet([
            'action' => 'payout',
            'channel' => 'Maya',
            'gcashNumber' => '09171234567',
            'mayaNumber' => '09981234567',
            'account' => $account['id'],
            'version' => $account['version'],
        ]);
        $this->assertSame(200, $payout->status(), $payout->getContent());

        $mine = $this->getJson('/api/fleet?view=mine')->assertOk();
        $mine->assertJsonPath('pilot.payout', 'Maya')
            ->assertJsonPath('pilot.gcashNumber', '09171234567')
            ->assertJsonPath('pilot.mayaNumber', '09981234567');
    }

    private function postFleet(array $body)
    {
        return $this->withHeaders([
            'Origin' => rtrim(config('app.url'), '/'),
            'X-Fleet-Request' => '1',
        ])->postJson('/api/fleet', ['key' => (string) Str::uuid(), ...$body]);
    }

    private function insertPromotion(string $title, bool $active, mixed $startsAt, mixed $endsAt): void
    {
        DB::table('promotions')->insert([
            'id' => (string) Str::uuid(),
            'title' => $title,
            'message' => $title.' details.',
            'kind' => 'announcement',
            'active' => $active,
            'starts_at' => $startsAt?->format('Y-m-d H:i:s'),
            'ends_at' => $endsAt?->format('Y-m-d H:i:s'),
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }
}

<?php

namespace App\Http\Controllers;

use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Illuminate\View\View;

class PromotionController extends Controller
{
    private const TIMEZONE = 'Asia/Manila';

    public function index(): View
    {
        $this->authorizeAdmin();

        return view('admin.promotions', [
            'promotions' => DB::table('promotions')->orderByDesc('created_at')->get(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $this->authorizeAdmin();
        $values = $this->validatePromotion($request);

        $now = now();
        DB::table('promotions')->insert($this->databaseValues($values, $request) + [
            'id' => (string) Str::uuid(),
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        return redirect()->route('admin.promotions')->with('status', 'Promotion saved.');
    }

    public function update(Request $request, string $promotion): RedirectResponse
    {
        $this->authorizeAdmin();
        abort_unless(DB::table('promotions')->where('id', $promotion)->exists(), 404);
        $values = $this->validatePromotion($request);

        DB::table('promotions')->where('id', $promotion)->update(
            $this->databaseValues($values, $request) + ['updated_at' => now()]
        );

        return redirect()->route('admin.promotions')->with('status', 'Promotion updated.');
    }

    public function toggle(string $promotion): RedirectResponse
    {
        $this->authorizeAdmin();

        $row = DB::table('promotions')->where('id', $promotion)->first();
        abort_unless($row, 404);
        DB::table('promotions')->where('id', $promotion)->update([
            'active' => ! (bool) $row->active,
            'updated_at' => now(),
        ]);

        return redirect()->route('admin.promotions')->with('status', 'Promotion status updated.');
    }

    public function destroy(string $promotion): RedirectResponse
    {
        $this->authorizeAdmin();
        abort_unless(DB::table('promotions')->where('id', $promotion)->exists(), 404);
        DB::table('promotions')->where('id', $promotion)->delete();

        return redirect()->route('admin.promotions')->with('status', 'Promotion deleted.');
    }

    private function authorizeAdmin(): void
    {
        abort_unless(auth()->user()?->is_admin, 403, 'Admin access required.');
    }

    private function utcDate(?string $value): ?string
    {
        return $value
            ? CarbonImmutable::parse($value, self::TIMEZONE)->utc()->format('Y-m-d H:i:s')
            : null;
    }

    private function validatePromotion(Request $request): array
    {
        $values = $request->validate([
            'title' => ['required', 'string', 'max:80'],
            'message' => ['required', 'string', 'max:240'],
            'kind' => ['required', 'in:subscription,worker_upgrade,announcement'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date'],
            'active' => ['nullable', 'boolean'],
        ]);

        $startsAt = $values['starts_at'] ?? null;
        $endsAt = $values['ends_at'] ?? null;
        if ($startsAt && $endsAt
            && CarbonImmutable::parse($endsAt, self::TIMEZONE)
                ->lessThanOrEqualTo(CarbonImmutable::parse($startsAt, self::TIMEZONE))) {
            throw ValidationException::withMessages(['ends_at' => 'The end time must be after the start time.']);
        }

        return $values;
    }

    private function databaseValues(array $values, Request $request): array
    {
        return [
            'title' => trim($values['title']),
            'message' => trim($values['message']),
            'kind' => $values['kind'],
            'active' => $request->boolean('active'),
            'starts_at' => $this->utcDate($values['starts_at'] ?? null),
            'ends_at' => $this->utcDate($values['ends_at'] ?? null),
        ];
    }
}

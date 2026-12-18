<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\FleetPushNotifier;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Response;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

final class AuthController
{
    private const PIN_DEVICE_COOKIE = 'fleet_pin_device';
    private const PIN_DEVICE_MINUTES = 525600;
    private const PIN_MAX_ATTEMPTS = 5;
    private const PIN_LOCKOUT_MINUTES = 15;

    public function login(Request $request): RedirectResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);
        $credentials['email'] = mb_strtolower(trim($credentials['email']));

        if (! Auth::attempt($credentials)) {
            throw ValidationException::withMessages([
                'email' => 'These credentials do not match our records.',
            ]);
        }

        $request->session()->regenerate();
        $user = $request->user();

        if ($user->is_admin) {
            return redirect('/admin');
        }

        app(FleetPushNotifier::class)->sendToAdmins(
            'Zcash account login',
            ($user->name !== '' ? $user->name : $user->email).' logged in.',
            '/admin#alerts',
            'member-login-'.$user->id
        );

        config(['session.expire_on_close' => true]);
        $returnTo = $this->returnPath($request->input('return_to'));

        if (! $user->pin_hash) {
            return redirect()->route('pin.setup', ['return_to' => $returnTo]);
        }

        $token = $this->deviceTokenFor($user, $request);

        return $this->withPinDeviceCookie(redirect()->to($returnTo), $token, $request);
    }

    public function register(Request $request): RedirectResponse
    {
        $fields = $request->validate([
            'name' => ['required', 'string', 'min:1', 'max:80'],
            'email' => ['required', 'string', 'email', 'max:254', 'unique:users,email'],
            'password' => ['required', 'string', 'min:10', 'confirmed'],
            'invite' => ['nullable', 'string', 'max:12', 'regex:/^[A-Za-z0-9]{12}$/'],
        ]);
        $fields['email'] = mb_strtolower(trim($fields['email']));
        $invite = Str::upper(trim((string) ($fields['invite'] ?? '')));
        unset($fields['invite']);

        $user = DB::transaction(function () use ($fields, $invite): User {
            $inviter = $invite === ''
                ? null
                : User::query()
                    ->where('referral_code', $invite)
                    ->where('is_admin', false)
                    ->lockForUpdate()
                    ->first();

            if ($invite !== '' && ! $inviter) {
                throw ValidationException::withMessages([
                    'invite' => 'That referral code is invalid.',
                ]);
            }

            $user = User::create($fields);
            if ($inviter) {
                $user->referred_by_id = $inviter->id;
                $user->save();
            }

            return $user;
        });
        Auth::login($user);
        $request->session()->regenerate();
        config(['session.expire_on_close' => true]);

        app(FleetPushNotifier::class)->sendToAdmins(
            'New Zcash account',
            ($user->name !== '' ? $user->name : $user->email).' created an account.',
            '/admin#alerts',
            'member-created-'.$user->id
        );

        return redirect()->route('pin.setup', [
            'return_to' => $this->returnPath($request->input('return_to')),
        ]);
    }

    public function showPinLogin(Request $request): RedirectResponse|Response
    {
        $device = $this->pinDevice($request);

        if (! $device) {
            return redirect()
                ->route('login.form', ['return_to' => '/?sync=1'])
                ->withCookie(cookie()->forget(self::PIN_DEVICE_COOKIE, config('session.path', '/'), config('session.domain')));
        }

        return response()->view('auth.pin', [
            'mode' => 'login',
            'returnTo' => $this->returnPath($request->query('return_to', '/?sync=1')),
        ])->header('Cache-Control', 'no-store');
    }

    public function showPinSetup(Request $request): RedirectResponse|Response
    {
        $user = $request->user();

        if ($user->is_admin) {
            return redirect('/admin');
        }

        if ($user->pin_hash) {
            return redirect()->to($this->returnPath($request->query('return_to', '/?sync=1')));
        }

        return response()->view('auth.pin', [
            'mode' => 'setup',
            'returnTo' => $this->returnPath($request->query('return_to', '/?sync=1')),
        ])->header('Cache-Control', 'no-store');
    }

    public function savePin(Request $request): RedirectResponse
    {
        $fields = $request->validate([
            'pin' => ['required', 'string', 'regex:/\A[0-9]{4}\z/'],
            'pin_confirmation' => ['required', 'same:pin'],
            'return_to' => ['nullable', 'string'],
        ]);
        $user = $request->user();

        if ($user->is_admin) {
            return redirect('/admin');
        }

        if ($user->pin_hash) {
            return redirect()->to($this->returnPath($fields['return_to'] ?? null));
        }

        $token = bin2hex(random_bytes(32));

        DB::transaction(function () use ($user, $fields, $token): void {
            $lockedUser = User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();

            if ($lockedUser->pin_hash) {
                $this->createPinDevice($lockedUser, $token);

                return;
            }

            $lockedUser->pin_hash = Hash::make($this->pepperedPin($fields['pin']));
            $lockedUser->save();
            $this->createPinDevice($lockedUser, $token);
        });

        Auth::setUser($user->refresh());
        $request->session()->regenerate();
        config(['session.expire_on_close' => true]);
        $response = redirect()->to($this->returnPath($fields['return_to'] ?? null));

        return $this->withPinDeviceCookie($response, $token, $request);
    }

    public function pinLogin(Request $request): RedirectResponse
    {
        $fields = $request->validate([
            'pin' => ['required', 'string', 'regex:/\A[0-9]{4}\z/'],
            'return_to' => ['nullable', 'string'],
        ]);
        $token = $request->cookie(self::PIN_DEVICE_COOKIE);

        if (! is_string($token) || ! preg_match('/\A[a-f0-9]{64}\z/', $token)) {
            return redirect()->route('login.form', ['return_to' => '/?sync=1']);
        }

        $tokenHash = hash('sha256', $token);
        $result = DB::transaction(function () use ($tokenHash, $fields): array {
            $device = DB::table('pin_devices')
                ->where('token_hash', $tokenHash)
                ->lockForUpdate()
                ->first();

            if (! $device) {
                return ['status' => 'missing'];
            }

            if ($device->locked_until && now()->lt($device->locked_until)) {
                return ['status' => 'locked'];
            }

            $user = User::query()->find($device->user_id);

            if (! $user || $user->is_admin || ! $user->pin_hash) {
                return ['status' => 'missing'];
            }

            if (! Hash::check($this->pepperedPin($fields['pin']), $user->pin_hash)) {
                $attempts = $device->locked_until ? 1 : (int) $device->failed_attempts + 1;
                $lockedUntil = $attempts >= self::PIN_MAX_ATTEMPTS
                    ? now()->addMinutes(self::PIN_LOCKOUT_MINUTES)
                    : null;

                DB::table('pin_devices')
                    ->where('id', $device->id)
                    ->update([
                        'failed_attempts' => $attempts,
                        'locked_until' => $lockedUntil,
                        'updated_at' => now(),
                    ]);

                return ['status' => $lockedUntil ? 'locked' : 'incorrect'];
            }

            DB::table('pin_devices')
                ->where('id', $device->id)
                ->update([
                    'failed_attempts' => 0,
                    'locked_until' => null,
                    'last_used_at' => now(),
                    'updated_at' => now(),
                ]);

            return ['status' => 'success', 'user' => $user];
        });

        if ($result['status'] === 'missing') {
            return redirect()->route('login.form', ['return_to' => '/?sync=1']);
        }

        if ($result['status'] === 'locked') {
            throw ValidationException::withMessages([
                'pin' => 'Too many attempts. PIN entry is temporarily locked; try again later.',
            ]);
        }

        if ($result['status'] !== 'success') {
            throw ValidationException::withMessages([
                'pin' => 'Incorrect PIN. Try again.',
            ]);
        }

        Auth::login($result['user']);
        $request->session()->regenerate();
        config(['session.expire_on_close' => true]);

        return redirect()->to($this->returnPath($fields['return_to'] ?? null));
    }

    public function hasRememberedPinDevice(Request $request): bool
    {
        return $this->pinDevice($request) !== null;
    }

    public function logout(Request $request): RedirectResponse
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/');
    }

    private function returnPath(mixed $value): string
    {
        if (! is_string($value)
            || ! str_starts_with($value, '/')
            || str_starts_with($value, '//')
            || str_contains($value, '\\')
            || str_contains($value, "\r")
            || str_contains($value, "\n")) {
            return '/';
        }

        $path = parse_url($value, PHP_URL_PATH);

        if (! is_string($path)
            || in_array($path, ['/login', '/login/form', '/register', '/logout', '/pin/login', '/pin/setup'], true)
            || $path === '/admin'
            || str_starts_with($path, '/admin/')) {
            return '/';
        }

        return $value;
    }

    private function pinDevice(Request $request): ?object
    {
        $token = $request->cookie(self::PIN_DEVICE_COOKIE);

        if (! is_string($token) || ! preg_match('/\A[a-f0-9]{64}\z/', $token)) {
            return null;
        }

        return DB::table('pin_devices')
            ->join('users', 'users.id', '=', 'pin_devices.user_id')
            ->where('pin_devices.token_hash', hash('sha256', $token))
            ->where('users.is_admin', false)
            ->select('pin_devices.*', 'users.pin_hash')
            ->first();
    }

    private function deviceTokenFor(User $user, Request $request): string
    {
        $current = $this->pinDevice($request);

        if ($current && (int) $current->user_id === (int) $user->id) {
            return (string) $request->cookie(self::PIN_DEVICE_COOKIE);
        }

        $token = bin2hex(random_bytes(32));
        $this->createPinDevice($user, $token);

        return $token;
    }

    private function createPinDevice(User $user, string $token): void
    {
        DB::table('pin_devices')->insert([
            'user_id' => $user->id,
            'token_hash' => hash('sha256', $token),
            'failed_attempts' => 0,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    private function pepperedPin(string $pin): string
    {
        return hash_hmac('sha256', $pin, (string) config('app.key'));
    }

    private function withPinDeviceCookie(RedirectResponse $response, string $token, Request $request): RedirectResponse
    {
        return $response->withCookie(cookie(
            self::PIN_DEVICE_COOKIE,
            $token,
            self::PIN_DEVICE_MINUTES,
            config('session.path', '/'),
            config('session.domain'),
            $request->isSecure(),
            true,
            false,
            'lax',
        ));
    }
}

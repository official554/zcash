<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

final class AuthController
{
    public function login(Request $request): RedirectResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);
        $credentials['email'] = mb_strtolower(trim($credentials['email']));

        if (! Auth::attempt($credentials, $request->boolean('remember'))) {
            throw ValidationException::withMessages([
                'email' => 'These credentials do not match our records.',
            ]);
        }

        $request->session()->regenerate();

        return redirect()->to($request->user()->is_admin
            ? '/admin'
            : $this->returnPath($request->input('return_to')));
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

        return redirect()->to($this->returnPath($request->input('return_to')));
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
            || in_array($path, ['/login', '/login/form', '/register', '/logout'], true)
            || $path === '/admin'
            || str_starts_with($path, '/admin/')) {
            return '/';
        }

        return $value;
    }
}

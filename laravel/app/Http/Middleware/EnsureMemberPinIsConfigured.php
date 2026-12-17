<?php

namespace App\Http\Middleware;

use App\Http\Controllers\AuthController;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

final class EnsureMemberPinIsConfigured
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user || $user->is_admin) {
            return $next($request);
        }

        config(['session.expire_on_close' => true]);

        if (Auth::viaRemember()) {
            Auth::logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            if (app(AuthController::class)->hasRememberedPinDevice($request)) {
                return redirect()->route('pin.login');
            }

            return redirect()->route('login.form', ['return_to' => '/?sync=1']);
        }

        if (! $user->pin_hash && ! $request->routeIs('pin.setup', 'pin.setup.store', 'logout')) {
            if ($request->expectsJson()) {
                return response()->json(['error' => 'Set up your PIN to continue.'], 403);
            }

            return redirect()->route('pin.setup');
        }

        return $next($request);
    }
}

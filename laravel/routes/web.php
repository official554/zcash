<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\FleetController;
use App\Http\Controllers\PromotionController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/', function (Request $request) {
    $user = $request->user();

    if ($user?->is_admin) {
        return redirect('/admin');
    }

    if (! $user) {
        if (app(AuthController::class)->hasRememberedPinDevice($request)) {
            return redirect()->route('pin.login', ['return_to' => '/']);
        }

        return redirect()->route('login', ['return_to' => '/']);
    }

    $html = file_get_contents(public_path('fleet.html'));

    abort_if($html === false, 500, 'Simulator page is unavailable.');

    $csrf = '<meta name="csrf-token" content="'.e(csrf_token()).'">';
    $html = str_replace('</head>', $csrf.'</head>', $html);
    $html = str_replace('content="/preview.jpeg"', 'content="'.e(asset('preview.jpeg')).'"', $html);
    $html = str_replace('</body>', view('components.auth-loading-screen')->render().'</body>', $html);

    return response($html)
        ->header('Cache-Control', 'no-store')
        ->header('X-Content-Type-Options', 'nosniff')
        ->header('Referrer-Policy', 'same-origin')
        ->header('Content-Security-Policy', "object-src 'none'; base-uri 'none'; form-action 'self'");
});

Route::get('/login', function (Request $request) {
    if (app(AuthController::class)->hasRememberedPinDevice($request)) {
        return redirect()->route('pin.login');
    }

    return redirect()->route('login.form', [
        'return_to' => $request->query('return_to', '/'),
    ]);
})->middleware('guest')->name('login');
Route::view('/login/form', 'auth.form', ['mode' => 'login'])->middleware('guest')->name('login.form');
Route::post('/login', [AuthController::class, 'login'])->middleware(['guest', 'throttle:10,1']);
Route::view('/register', 'auth.form', ['mode' => 'register'])->middleware('guest')->name('register');
Route::post('/register', [AuthController::class, 'register'])->middleware(['guest', 'throttle:5,1']);
Route::get('/pin/login', [AuthController::class, 'showPinLogin'])->middleware('guest')->name('pin.login');
Route::post('/pin/login', [AuthController::class, 'pinLogin'])->middleware(['guest', 'throttle:10,1']);
Route::get('/pin/setup', [AuthController::class, 'showPinSetup'])->middleware('auth')->name('pin.setup');
Route::post('/pin/setup', [AuthController::class, 'savePin'])->middleware(['auth', 'throttle:5,1'])->name('pin.setup.store');
Route::post('/logout', [AuthController::class, 'logout'])->middleware('auth')->name('logout');
Route::get('/api/zec-rate', [FleetController::class, 'zecRate'])->middleware('throttle:60,1');
Route::get('/sync', function (Request $request) {
    return $request->user()?->is_admin ? redirect('/admin') : redirect('/');
});
Route::get('/signout-with-chatgpt', function () {
    return view('auth.logout', [
        'cancelTo' => auth()->user()->is_admin ? '/admin' : '/',
    ]);
})->middleware('auth');

Route::match(['get', 'post'], '/api/fleet', [FleetController::class, 'handle'])
    ->middleware(['auth', 'member.pin', 'throttle:120,1']);

Route::get('/admin', function () {
    abort_unless(auth()->user()?->is_admin, 403, 'Admin access required.');

    return view('admin');
})->middleware('auth');
Route::get('/admin/promotions', [PromotionController::class, 'index'])
    ->middleware('auth')
    ->name('admin.promotions');
Route::post('/admin/promotions', [PromotionController::class, 'store'])
    ->middleware('auth')
    ->name('admin.promotions.store');
Route::put('/admin/promotions/{promotion}', [PromotionController::class, 'update'])
    ->middleware('auth')
    ->whereUuid('promotion')
    ->name('admin.promotions.update');
Route::post('/admin/promotions/{promotion}/toggle', [PromotionController::class, 'toggle'])
    ->middleware('auth')
    ->whereUuid('promotion')
    ->name('admin.promotions.toggle');
Route::delete('/admin/promotions/{promotion}', [PromotionController::class, 'destroy'])
    ->middleware('auth')
    ->whereUuid('promotion')
    ->name('admin.promotions.destroy');

require __DIR__.'/gridbot-web.php';

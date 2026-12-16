<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\FleetController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    if (auth()->user()?->is_admin) {
        return redirect('/admin');
    }

    $html = file_get_contents(public_path('fleet.html'));

    abort_if($html === false, 500, 'Simulator page is unavailable.');

    $csrf = '<meta name="csrf-token" content="'.e(csrf_token()).'">';
    $html = str_replace('</head>', $csrf.'</head>', $html);

    return response($html)
        ->header('Cache-Control', 'no-store')
        ->header('X-Content-Type-Options', 'nosniff')
        ->header('Referrer-Policy', 'same-origin')
        ->header('Content-Security-Policy', "object-src 'none'; base-uri 'none'; form-action 'self'");
});

Route::view('/login', 'auth.welcome')->middleware('guest')->name('login');
Route::view('/login/form', 'auth.form', ['mode' => 'login'])->middleware('guest')->name('login.form');
Route::post('/login', [AuthController::class, 'login'])->middleware(['guest', 'throttle:10,1']);
Route::view('/register', 'auth.form', ['mode' => 'register'])->middleware('guest')->name('register');
Route::post('/register', [AuthController::class, 'register'])->middleware(['guest', 'throttle:5,1']);
Route::post('/logout', [AuthController::class, 'logout'])->middleware('auth')->name('logout');
Route::get('/sync', function () {
    if (! auth()->check()) {
        return redirect()->route('login', ['return_to' => '/?sync=1']);
    }

    return auth()->user()->is_admin ? redirect('/admin') : redirect('/?sync=1');
});
Route::get('/signout-with-chatgpt', function () {
    return auth()->user()->is_admin ? redirect('/admin') : view('auth.logout');
})->middleware('auth');

Route::match(['get', 'post'], '/api/fleet', [FleetController::class, 'handle'])
    ->middleware(['auth', 'throttle:120,1']);

Route::get('/admin', function () {
    abort_unless(auth()->user()?->is_admin, 403, 'Admin access required.');

    return view('admin');
})->middleware('auth');

require __DIR__.'/gridbot-web.php';

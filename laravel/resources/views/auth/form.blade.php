<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <link rel="icon" type="image/svg+xml" href="/browser-icon.svg?v=1">
    <link rel="icon" type="image/png" sizes="256x256" href="/favicon.png?v=2">
    <link rel="manifest" href="/gridbot.webmanifest?v=pwa-3">
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=1">
    <script src="/browser-guards.js?v=1" defer></script>
    <meta name="theme-color" content="#090b10">
    <title>{{ $mode === 'register' ? 'Create account' : 'Sign in' }} · ZEC worker</title>
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="ZEC worker">
    <meta property="og:title" content="{{ $mode === 'register' ? 'ZEC crypto mining' : 'Sign in to ZEC worker' }}">
    <meta property="og:description" content="{{ $mode === 'register' ? 'Unlock the power of AI-Bots to mine ZEC more efficiently, securely, and reliably.' : 'Sign in to your ZEC worker account.' }}">
    <meta property="og:url" content="{{ request()->fullUrl() }}">
    <meta property="og:image" content="{{ asset('preview.jpeg') }}">
    <meta property="og:image:secure_url" content="{{ asset('preview.jpeg') }}">
    <meta property="og:image:type" content="image/jpeg">
    <meta property="og:image:width" content="2814">
    <meta property="og:image:height" content="1472">
    <meta property="og:image:alt" content="Zcash worker fleet preview">
    <meta name="twitter:title" content="{{ $mode === 'register' ? 'ZEC crypto mining' : 'Sign in to ZEC worker' }}">
    <meta name="twitter:description" content="{{ $mode === 'register' ? 'Unlock the power of AI-Bots to mine ZEC more efficiently, securely, and reliably.' : 'Sign in to your ZEC worker account.' }}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:image" content="{{ asset('preview.jpeg') }}">
    <meta name="twitter:image:alt" content="Zcash worker fleet preview">
    <link rel="preload" as="image" href="{{ asset('logo.png') }}">
    <link rel="stylesheet" href="/style.css?v=curtain-9">
    <link rel="stylesheet" href="/auth.css?v=coin-16">
    @if ($mode === 'login')
        <link rel="stylesheet" href="{{ asset('auth-loading.css') }}?v=7">
    @endif
</head>
<body class="account-page{{ $mode === 'login' ? ' login-page' : ' register-page' }}">
<main>
    <div class="gate gate-{{ $mode === 'register' ? 'signup' : 'login' }}">
        <a class="gate-back" href="{{ route('login', ['return_to' => request('return_to', '/')]) }}" aria-label="Back to welcome">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg>
        </a>
        <div class="gate-brand">
            <span class="gate-logo coin-art">
                <img src="/logo.png?v=1" width="2048" height="2048" alt="Zcash coin">
            </span>
            <h1>{{ $mode === 'register' ? 'Create account' : 'Log in' }}</h1>
            <p>{{ $mode === 'register' ? 'Create one account for your wallet and fleet. You will set a PIN next.' : 'Use your email and password to continue.' }}</p>
        </div>
        <form id="entry-form" method="post" action="{{ $mode === 'register' ? '/register' : '/login' }}" @if ($mode === 'login') data-auth-loading-form @endif>
            @csrf
            <input type="hidden" name="return_to" value="{{ old('return_to', request('return_to', '/')) }}">
            @if ($mode === 'register')
                <div class="entry-field">
                    <div class="entry-text">
                        <label for="name">Name</label>
                        <input id="name" name="name" value="{{ old('name') }}" autocomplete="name" required maxlength="80">
                    </div>
                </div>
                <div class="entry-field">
                    <div class="entry-text">
                        <label for="invite">Referral code <span>Optional</span></label>
                        <input id="invite" name="invite" value="{{ old('invite', request('invite')) }}" autocomplete="off" autocapitalize="characters" maxlength="12">
                    </div>
                </div>
            @endif
            <div class="entry-field">
                <div class="entry-text">
                    <label for="email">Email address</label>
                    <input id="email" name="email" type="email" value="{{ old('email') }}" autocomplete="email" required maxlength="254" autofocus>
                </div>
            </div>
            <div class="entry-field">
                <div class="entry-text">
                    <label for="password">Password</label>
                    <input id="password" name="password" type="password" autocomplete="{{ $mode === 'register' ? 'new-password' : 'current-password' }}" required @if ($mode === 'register') minlength="10" @endif>
                </div>
            </div>
            @if ($mode === 'register')
                <div class="entry-field">
                    <div class="entry-text">
                        <label for="password_confirmation">Confirm password</label>
                        <input id="password_confirmation" name="password_confirmation" type="password" autocomplete="new-password" required minlength="10">
                    </div>
                </div>
            @endif
            <div id="entry-error" role="alert">
                @if ($errors->any())
                    {{ $errors->first() }}
                @endif
            </div>
            <button type="submit" class="gate-gold gate-submit">{{ $mode === 'register' ? 'Create account' : 'Log in' }}</button>
        </form>
        <div class="gate-other gate-fade">
            <div class="gate-switch">
                @if ($mode === 'register')
                    <span>Already have an account?</span>
                    <a href="{{ route('login.form', ['return_to' => request('return_to', '/')]) }}">Log in</a>
                @else
                    <span>New here?</span>
                    <a href="{{ route('register', ['return_to' => request('return_to', '/')]) }}">Create account</a>
                @endif
            </div>
        </div>
    </div>
</main>
@if ($mode === 'login')
    <x-auth-loading-screen />
    <script src="{{ asset('auth-loading.js') }}?v=8" defer></script>
@endif
</body>
</html>

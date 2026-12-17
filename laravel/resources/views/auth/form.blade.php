<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <link rel="icon" type="image/jpeg" href="/bots/pwa.jpeg?v=pwa-1">
    <script src="/browser-guards.js?v=1" defer></script>
    <meta name="theme-color" content="#17181b">
    <title>{{ $mode === 'register' ? 'Create account' : 'Sign in' }} · ZEC worker</title>
    <meta property="og:title" content="ZEC worker">
    <meta name="twitter:title" content="ZEC worker">
    <link rel="preload" as="image" href="{{ $mode === 'register' ? '/icons/embossed-gold-zcash-coin.png' : '/zcash-logo.png' }}">
    <link rel="stylesheet" href="/style.css?v=curtain-9">
    <link rel="stylesheet" href="/auth.css?v=coin-12">
</head>
<body class="account-page">
<main>
    <div class="gate gate-{{ $mode === 'register' ? 'signup' : 'login' }}">
        <a class="gate-back" href="{{ route('login', ['return_to' => request('return_to', '/?sync=1')]) }}" aria-label="Back to welcome">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg>
        </a>
        <div class="gate-brand">
            <span class="gate-logo coin-art">
                @if ($mode === 'register')
                    <img src="/icons/embossed-gold-zcash-coin.png" width="1280" height="1280" alt="">
                @else
                    <img src="/zcash-logo.png" width="1200" height="1200" alt="Zcash Bot Mining logo">
                @endif
            </span>
            <h1>{{ $mode === 'register' ? 'Create new' : 'Log in' }}</h1>
            <p>{{ $mode === 'register' ? 'Create an account to sync your fleet.' : 'Use your email and password to continue.' }}</p>
        </div>
        <form id="entry-form" method="post" action="{{ $mode === 'register' ? '/register' : '/login' }}">
            @csrf
            <input type="hidden" name="return_to" value="{{ old('return_to', request('return_to', '/?sync=1')) }}">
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
            @else
                <div class="entry-options gate-fade">
                    <label><input type="checkbox" name="remember" value="1">Stay logged in</label>
                </div>
            @endif
            <div id="entry-error" role="alert">
                @if ($errors->any())
                    {{ $errors->first() }}
                @endif
            </div>
            <button type="submit" class="gate-gold gate-submit">{{ $mode === 'register' ? 'Create new' : 'Log in' }}</button>
        </form>
        <div class="gate-other gate-fade">
            <div class="gate-switch">
                @if ($mode === 'register')
                    <span>Already have an account?</span>
                    <a href="{{ route('login.form', ['return_to' => request('return_to', '/?sync=1')]) }}">Log in</a>
                @else
                    <span>New here?</span>
                    <a href="{{ route('register', ['return_to' => request('return_to', '/?sync=1')]) }}">Create new</a>
                @endif
            </div>
        </div>
    </div>
</main>
</body>
</html>

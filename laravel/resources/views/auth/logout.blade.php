<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <script src="/browser-guards.js?v=1" defer></script>
    <link rel="icon" type="image/svg+xml" href="/browser-icon.svg?v=1">
    <link rel="icon" type="image/png" sizes="256x256" href="/favicon.png?v=2">
    <link rel="manifest" href="/gridbot.webmanifest?v=pwa-3">
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=1">
    <title>Sign out · Zcash Fleet</title>
    <style>
        *{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#f4f7ff;color:#141936;font:16px/1.5 system-ui,sans-serif}
        main{width:min(100%,440px);padding:32px;background:#fff;border-radius:24px;box-shadow:0 12px 42px #233a8714}h1{margin:0 0 8px}p{color:#626984}
        button,a{display:inline-block;margin:18px 10px 0 0;padding:12px 18px;border:0;border-radius:12px;background:#315af5;color:white;font:inherit;font-weight:700;text-decoration:none;cursor:pointer}
        a{background:#edf1ff;color:#315af5}
    </style>
</head>
<body>
<main>
    <h1>Sign out?</h1>
    <p>Your account will be signed out. Any unimported browser profile stays on this device.</p>
    <form method="post" action="{{ route('logout') }}">
        @csrf
        <button type="submit">Sign out</button>
        <a href="{{ $cancelTo ?? '/' }}">Cancel</a>
    </form>
</main>
</body>
</html>

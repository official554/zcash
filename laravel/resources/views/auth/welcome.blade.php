<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#17181b">
    <script src="/browser-guards.js?v=1" defer></script>
    <link rel="icon" type="image/svg+xml" href="/browser-icon.svg?v=1">
    <link rel="icon" type="image/png" sizes="256x256" href="/favicon.png?v=2">
    <link rel="manifest" href="/gridbot.webmanifest?v=pwa-3">
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=1">
    <title>Welcome · ZEC worker</title>
    <meta property="og:title" content="ZEC worker">
    <meta property="og:image" content="{{ asset('preview.jpeg') }}">
    <meta property="og:image:width" content="2814">
    <meta property="og:image:height" content="1472">
    <meta property="og:image:alt" content="ZEC worker preview">
    <meta name="twitter:title" content="ZEC worker">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:image" content="{{ asset('preview.jpeg') }}">
    <meta name="twitter:image:alt" content="ZEC worker preview">
    <link rel="preload" as="image" href="/zcash-logo.png">
    <link rel="stylesheet" href="/style.css?v=curtain-9">
    <link rel="stylesheet" href="/auth.css?v=coin-10">
</head>
<body class="account-page welcome-page">
<main>
    <div class="gate gate-welcome">
        <div class="gate-brand">
            <span class="gate-logo coin-art">
                <img src="/zcash-logo.png" width="1200" height="1200" alt="Zcash Bot Mining logo">
            </span>
            <h1>Unleash the power of AI-driven crypto mining with intelligent bots.</h1>
        </div>
        <div class="gate-start gate-fade">
            <a class="gate-gold" href="{{ route('login.form', ['return_to' => request('return_to', '/')]) }}">Log in</a>
            <a class="gate-outline" href="{{ route('register', ['return_to' => request('return_to', '/')]) }}">Create new</a>
        </div>
        <div class="gate-signature gate-fade">ZEC worker</div>
    </div>
</main>
<div class="welcome-bottom-bar" aria-hidden="true"></div>
</body>
</html>

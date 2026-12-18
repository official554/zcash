<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#17181b">
    <script src="/browser-guards.js?v=1" defer></script>
    <link rel="icon" type="image/png" sizes="128x128" href="/zcash-favicon-128.png?v=logo-1">
    <link rel="apple-touch-icon" sizes="180x180" href="/pwa-180.png?v=pwa-1">
    <title>Welcome · ZEC worker</title>
    <meta property="og:title" content="ZEC worker">
    <meta name="twitter:title" content="ZEC worker">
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
            <a class="gate-gold" href="{{ route('login.form', ['return_to' => request('return_to', '/?sync=1')]) }}">Log in</a>
            <a class="gate-outline" href="{{ route('register', ['return_to' => request('return_to', '/?sync=1')]) }}">Create new</a>
        </div>
        <div class="gate-signature gate-fade">ZEC worker</div>
    </div>
</main>
<div class="welcome-bottom-bar" aria-hidden="true"></div>
</body>
</html>

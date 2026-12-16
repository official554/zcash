<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#17181b">
    <link rel="icon" type="image/jpeg" href="/bots/pwa.jpeg?v=pwa-1">
    <title>Welcome · Zcash Worker</title>
    <meta property="og:title" content="Zcash Worker">
    <meta name="twitter:title" content="Zcash Worker">
    <link rel="preload" as="image" href="/icons/cash-miner.webp">
    <link rel="stylesheet" href="/style.css?v=curtain-5">
    <link rel="stylesheet" href="/auth.css">
</head>
<body class="account-page">
<main>
    <div class="gate gate-welcome">
        <div class="gate-brand">
            <span class="gate-logo miner-art">
                <img src="/icons/cash-miner.webp" width="2048" height="2048" alt="Cash mining robot">
            </span>
            <h1>Welcome</h1>
        </div>
        <div class="gate-start gate-fade">
            <a class="gate-gold" href="{{ route('login.form', ['return_to' => request('return_to', '/?sync=1')]) }}">Log in</a>
            <a class="gate-outline" href="{{ route('register', ['return_to' => request('return_to', '/?sync=1')]) }}">Create new</a>
        </div>
        <div class="gate-signature gate-fade">Zcash worker</div>
    </div>
</main>
</body>
</html>

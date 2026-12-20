<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <script src="/browser-guards.js?v=1" defer></script>
    <link rel="icon" type="image/png" sizes="256x256" href="/favicon.png?v=1">
    <link rel="apple-touch-icon" sizes="180x180" href="/logo.png?v=logo-2">
    <title>Fleet administration</title>
    @vite(['resources/css/admin.css', 'resources/js/admin.tsx'])
</head>
<body>
    <div id="fleet-admin"></div>
</body>
</html>

<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <link rel="icon" type="image/svg+xml" href="/browser-icon.svg?v=1">
    <title>Manage promotions · Fleet administration</title>
    @vite(['resources/css/admin.css'])
</head>
<body>
<main class="promotion-manager">
    <header class="between promotion-toolbar">
        <div>
            <a href="/admin" class="promotion-back">← Administration</a>
            <h1>Promotions &amp; offers</h1>
            <p>Publish only verified offers and announcements. Active dates use Manila time.</p>
        </div>
        <a href="/" class="promotion-back">Open simulator</a>
    </header>

    @if (session('status'))
        <p class="success" role="status">{{ session('status') }}</p>
    @endif
    @if ($errors->any())
        <div class="warning" role="alert">
            @foreach ($errors->all() as $error)
                <span>{{ $error }}</span>
            @endforeach
        </div>
    @endif

    <section class="box promotion-editor">
        <div class="heading"><h2>Create a promotion</h2></div>
        <form method="post" action="{{ route('admin.promotions.store') }}">
            @csrf
            <label>Promotion type
                <select name="kind" required>
                    <option value="subscription" @selected(old('kind') === 'subscription')>Subscription offer</option>
                    <option value="worker_upgrade" @selected(old('kind') === 'worker_upgrade')>Worker upgrade</option>
                    <option value="announcement" @selected(old('kind') === 'announcement')>Platform announcement</option>
                </select>
            </label>
            <label>Title
                <input name="title" maxlength="80" required value="{{ old('title') }}">
            </label>
            <label>Message
                <textarea name="message" maxlength="240" rows="3" required>{{ old('message') }}</textarea>
            </label>
            <div class="promotion-dates">
                <label>Starts at (optional)
                    <input type="datetime-local" name="starts_at" value="{{ old('starts_at') }}">
                </label>
                <label>Ends at (optional)
                    <input type="datetime-local" name="ends_at" value="{{ old('ends_at') }}">
                </label>
            </div>
            <label class="promotion-publish">
                <input type="checkbox" name="active" value="1" @checked(old('active'))>
                Publish during the selected date range
            </label>
            <button type="submit" class="primary">Save promotion</button>
        </form>
    </section>

    <section class="box promotion-list">
        <div class="heading"><h2>Managed promotions</h2></div>
        @forelse ($promotions as $promotion)
            @php
                $now = now('UTC');
                $starts = $promotion->starts_at ? \Illuminate\Support\Carbon::parse($promotion->starts_at, 'UTC') : null;
                $ends = $promotion->ends_at ? \Illuminate\Support\Carbon::parse($promotion->ends_at, 'UTC') : null;
                $isLive = $promotion->active && (!$starts || $starts->lte($now)) && (!$ends || $ends->gt($now));
            @endphp
            <article class="promotion-row">
                <div class="promotion-row-copy">
                    <div class="between">
                        <h3>{{ $promotion->title }}</h3>
                        <span class="badge {{ $isLive ? 'approved' : 'cancelled' }}">{{ $isLive ? 'Live' : ($promotion->active ? 'Scheduled or expired' : 'Paused') }}</span>
                    </div>
                    <small>{{ str($promotion->kind)->replace('_', ' ')->title() }}</small>
                    <p>{{ $promotion->message }}</p>
                    <small>
                        Starts: {{ $starts ? $starts->setTimezone('Asia/Manila')->format('M j, Y g:i A') : 'Immediately' }}
                        · Ends: {{ $ends ? $ends->setTimezone('Asia/Manila')->format('M j, Y g:i A') : 'No expiry' }}
                    </small>
                </div>
                <div class="promotion-row-actions">
                    <details class="promotion-edit">
                        <summary>Edit</summary>
                        <form method="post" action="{{ route('admin.promotions.update', $promotion->id) }}">
                            @csrf
                            @method('put')
                            <label>Promotion type
                                <select name="kind" required>
                                    <option value="subscription" @selected($promotion->kind === 'subscription')>Subscription offer</option>
                                    <option value="worker_upgrade" @selected($promotion->kind === 'worker_upgrade')>Worker upgrade</option>
                                    <option value="announcement" @selected($promotion->kind === 'announcement')>Platform announcement</option>
                                </select>
                            </label>
                            <label>Title<input name="title" maxlength="80" required value="{{ $promotion->title }}"></label>
                            <label>Message<textarea name="message" maxlength="240" rows="3" required>{{ $promotion->message }}</textarea></label>
                            <div class="promotion-dates">
                                <label>Starts at (Manila time)
                                    <input type="datetime-local" name="starts_at" value="{{ $starts?->setTimezone('Asia/Manila')->format('Y-m-d\TH:i') }}">
                                </label>
                                <label>Ends at (Manila time)
                                    <input type="datetime-local" name="ends_at" value="{{ $ends?->setTimezone('Asia/Manila')->format('Y-m-d\TH:i') }}">
                                </label>
                            </div>
                            <label class="promotion-publish">
                                <input type="checkbox" name="active" value="1" @checked($promotion->active)>
                                Publish during the selected date range
                            </label>
                            <button type="submit" class="primary">Update</button>
                        </form>
                    </details>
                    <form method="post" action="{{ route('admin.promotions.toggle', $promotion->id) }}">
                        @csrf
                        <button type="submit">{{ $promotion->active ? 'Pause' : 'Publish' }}</button>
                    </form>
                    <form method="post" action="{{ route('admin.promotions.destroy', $promotion->id) }}" onsubmit="return confirm('Delete this promotion?')">
                        @csrf
                        @method('delete')
                        <button type="submit" class="danger">Delete</button>
                    </form>
                </div>
            </article>
        @empty
            <div class="empty">No promotions have been created.</div>
        @endforelse
    </section>
</main>
</body>
</html>

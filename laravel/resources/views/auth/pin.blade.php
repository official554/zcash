<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <meta name="theme-color" content="#101522">
    <title>{{ $mode === 'setup' ? 'Set up your PIN' : 'Enter your PIN' }} · ZEC worker</title>
    <link rel="preload" as="image" href="{{ asset('logo.png') }}">
    <link rel="icon" type="image/svg+xml" href="/browser-icon.svg?v=1">
    <link rel="icon" type="image/png" sizes="256x256" href="/favicon.png?v=2">
    <link rel="manifest" href="/gridbot.webmanifest?v=pwa-3">
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=1">
    <link rel="stylesheet" href="/pin.css?v=13">
    @if ($mode === 'login')
        <link rel="stylesheet" href="{{ asset('auth-loading.css') }}?v=7">
    @endif
</head>
<body class="pin-page">
    <div class="pin-curtain" aria-hidden="true"></div>
    <main class="pin-screen">
        <div class="pin-logo"><img src="/logo.png?v=1" alt="Zcash coin"></div>
        <p class="pin-eyebrow">{{ $mode === 'setup' ? 'SECURE YOUR ACCOUNT' : 'WELCOME BACK' }}</p>
        <h1 class="pin-title">
            {{ $mode === 'setup' ? 'Set up your' : 'Enter' }} <span>PIN</span>
        </h1>
        <p class="pin-subtitle">
            {{ $mode === 'setup' ? 'Choose a 4-digit security PIN for this account.' : 'Enter your 4-digit security PIN to unlock.' }}
        </p>

        <form class="pin-form" method="post" action="{{ $mode === 'setup' ? route('pin.setup') : route('pin.login') }}" id="pinForm" @if ($mode === 'login') data-auth-loading-form @endif>
            @csrf
            <input type="hidden" name="return_to" value="{{ $returnTo }}">
            <input type="hidden" name="pin" id="pinValue">
            @if ($mode === 'setup')
                <input type="hidden" name="pin_confirmation" id="pinConfirmation">
            @endif

            <div class="pin-slots{{ $errors->has('pin') ? ' is-error' : '' }}" id="pinSlots" role="group" aria-label="4-digit PIN entry, 0 of 4 digits entered">
                @for ($slot = 0; $slot < 4; $slot++)
                    <div class="pin-slot{{ $slot === 0 ? ' is-active' : '' }}"><span class="pin-digit"></span></div>
                @endfor
            </div>
            <p class="pin-status" id="pinStatus" role="status" aria-live="polite">@error('pin'){{ $message }}@enderror</p>

            <div class="pin-keypad" id="pinKeypad" role="group" aria-label="PIN keypad">
                @foreach (['1', '2', '3', '4', '5', '6', '7', '8', '9'] as $digit)
                    <button class="pin-key" type="button" data-digit="{{ $digit }}">{{ $digit }}</button>
                @endforeach
                <button class="pin-key pin-key-action" type="button" data-action="clear" aria-label="Clear PIN">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="m9 9 6 6m0-6-6 6"/></svg>
                </button>
                <button class="pin-key" type="button" data-digit="0">0</button>
                <button class="pin-key pin-key-action" type="button" data-action="backspace" aria-label="Delete last digit">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zM18 9l-6 6m0-6 6 6"/></svg>
                </button>
            </div>
            <button type="submit" class="pin-hidden-submit">Continue</button>
        </form>

        <footer class="pin-footer">
            <button class="pin-text-button" type="button" id="toggleReveal" aria-pressed="false">Show PIN</button>
            @if ($mode === 'login')
                <a class="pin-link" href="{{ route('login.form', ['return_to' => $returnTo]) }}">Use email and password</a>
            @else
                <form method="post" action="{{ route('logout') }}">
                    @csrf
                    <button class="pin-link" type="submit">Sign out</button>
                </form>
            @endif
        </footer>
    </main>
    @if ($mode === 'login')
        <x-auth-loading-screen />
        <script src="{{ asset('auth-loading.js') }}?v=8" defer></script>
    @endif
    <script>
        (() => {
            const mode = @json($mode);
            const form = document.getElementById('pinForm');
            const slots = Array.from(document.querySelectorAll('.pin-slot'));
            const keypad = document.getElementById('pinKeypad');
            const status = document.getElementById('pinStatus');
            const valueField = document.getElementById('pinValue');
            const confirmField = document.getElementById('pinConfirmation');
            const reveal = document.getElementById('toggleReveal');
            let pin = '';
            let firstPin = '';
            let confirming = false;
            let busy = false;
            let revealed = false;

            function render() {
                slots.forEach((slot, index) => {
                    const filled = index < pin.length;
                    slot.classList.toggle('is-filled', filled);
                    slot.classList.toggle('is-active', !busy && index === pin.length);
                    slot.querySelector('.pin-digit').textContent = filled ? pin[index] : '';
                });
                document.getElementById('pinSlots').classList.toggle('is-revealed', revealed);
                document.getElementById('pinSlots').setAttribute(
                    'aria-label',
                    `4-digit PIN entry, ${pin.length} of 4 digits entered`
                );
            }

            function finishEntry() {
                if (busy) return;
                if (mode === 'setup' && !confirming) {
                    firstPin = pin;
                    pin = '';
                    confirming = true;
                    status.textContent = 'Enter your PIN once more to confirm.';
                    render();
                    return;
                }

                if (mode === 'setup' && pin !== firstPin) {
                    firstPin = '';
                    pin = '';
                    confirming = false;
                    status.textContent = 'Those PINs did not match. Choose a PIN and try again.';
                    const group = document.getElementById('pinSlots');
                    group.classList.add('is-error');
                    setTimeout(() => group.classList.remove('is-error'), 450);
                    render();
                    return;
                }

                valueField.value = mode === 'setup' ? firstPin : pin;
                if (confirmField) confirmField.value = pin;
                busy = true;
                keypad.querySelectorAll('button').forEach(button => button.disabled = true);
                form.requestSubmit();
            }

            function addDigit(digit) {
                if (busy || pin.length >= 4) return;
                pin += digit;
                status.textContent = '';
                render();
                if (pin.length === 4) setTimeout(finishEntry, 100);
            }

            keypad.addEventListener('click', event => {
                const button = event.target.closest('button');
                if (!button || button.disabled || busy) return;
                if (navigator.vibrate) navigator.vibrate(8);
                button.classList.remove('is-pressed');
                void button.offsetWidth;
                button.classList.add('is-pressed');
                setTimeout(() => button.classList.remove('is-pressed'), 180);
                if (button.dataset.digit !== undefined) addDigit(button.dataset.digit);
                if (button.dataset.action === 'clear') {
                    pin = '';
                    status.textContent = '';
                    render();
                }
                if (button.dataset.action === 'backspace') {
                    pin = pin.slice(0, -1);
                    status.textContent = '';
                    render();
                }
            });

            document.addEventListener('keydown', event => {
                if (event.ctrlKey || event.metaKey || event.altKey || busy) return;
                if (/^[0-9]$/.test(event.key)) {
                    event.preventDefault();
                    addDigit(event.key);
                } else if (event.key === 'Backspace') {
                    pin = pin.slice(0, -1);
                    status.textContent = '';
                    render();
                } else if (event.key === 'Escape' || event.key === 'Delete') {
                    pin = '';
                    status.textContent = '';
                    render();
                }
            });

            document.addEventListener('paste', event => {
                if (busy) return;
                const pasted = (event.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 4);
                if (!pasted) return;
                event.preventDefault();
                pin = pasted;
                render();
                if (pin.length === 4) setTimeout(finishEntry, 100);
            });

            reveal.addEventListener('click', () => {
                revealed = !revealed;
                reveal.setAttribute('aria-pressed', String(revealed));
                reveal.textContent = revealed ? 'Hide PIN' : 'Show PIN';
                render();
            });

            form.addEventListener('auth:login-error', event => {
                busy = false;
                pin = '';
                firstPin = '';
                confirming = false;
                valueField.value = '';
                if (confirmField) confirmField.value = '';
                status.textContent = event.detail.message;
                document.getElementById('pinSlots').classList.add('is-error');
                keypad.querySelectorAll('button').forEach(button => button.disabled = false);
                setTimeout(() => document.getElementById('pinSlots').classList.remove('is-error'), 450);
                render();
            });

            render();
        })();
    </script>
</body>
</html>

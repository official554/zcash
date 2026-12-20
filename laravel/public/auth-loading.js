(() => {
    const formSelectors = 'form[data-auth-loading-form]';
    const dashboardRevealKey = 'fleet.auth-dashboard-reveal';
    const loader = document.getElementById('auth-loading-screen');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let dashboardTransitionStarted = false;

    if (!loader) return;

    function destinationDocument(markup) {
        return new DOMParser().parseFromString(markup, 'text/html');
    }

    function serverError(document) {
        return document.querySelector('#entry-error, #pinStatus')?.textContent.trim() || '';
    }

    function setSubmitting(form, submitting) {
        form.dataset.authSubmitting = String(submitting);
        form.querySelectorAll('button[type="submit"], input[type="submit"]').forEach(button => {
            button.disabled = submitting;
            button.setAttribute('aria-busy', String(submitting));
        });
    }

    function showLoader() {
        document.documentElement.classList.add('auth-loading-active');
        document.body.classList.add('auth-loading-active');
        loader.hidden = false;
        loader.setAttribute('aria-hidden', 'false');
        requestAnimationFrame(() => loader.classList.add('is-visible'));
    }

    function hideDashboardLoader(wait) {
        window.setTimeout(() => {
            document.body.classList.add('auth-dashboard-ready');
            loader.classList.add('is-leaving');
            loader.classList.remove('is-visible');
            document.documentElement.classList.remove('auth-loading-active');
            document.body.classList.remove('auth-loading-active');
            window.setTimeout(() => {
                loader.hidden = true;
                loader.setAttribute('aria-hidden', 'true');
                loader.classList.remove('is-leaving');
            }, 460);
        }, wait);
    }

    function startDashboardTransition(minimumDuration = true) {
        delete document.documentElement.dataset.fleetConnectPending;
        if (dashboardTransitionStarted) return;
        dashboardTransitionStarted = true;
        const startedAt = performance.now();
        let finished = false;
        const finish = failed => {
            if (finished) return;
            finished = true;
            const minimum = minimumDuration ? (reducedMotion.matches ? 320 : 1800) : 0;
            const wait = failed ? 0 : Math.max(0, minimum - (performance.now() - startedAt));
            hideDashboardLoader(wait);
        };

        showLoader();
        document.addEventListener('fleet:dashboard-ready', () => finish(false), { once: true });
        document.addEventListener('fleet:dashboard-error', () => finish(true), { once: true });
        if (document.documentElement.dataset.fleetReady === 'true') finish(false);
        if (document.documentElement.dataset.fleetFailed === 'true') finish(true);
    }

    function reportError(form, message) {
        if (form.id === 'pinForm') {
            form.dispatchEvent(new CustomEvent('auth:login-error', { detail: { message } }));
            return;
        }

        const error = document.getElementById('entry-error');
        if (error) error.textContent = message;
    }

    function beginTransition(destination) {
        const isDashboard = new URL(destination).pathname === '/';
        if (isDashboard) {
            try {
                sessionStorage.setItem(dashboardRevealKey, '1');
            } catch {
                // Session storage is optional; the login transition still works without it.
            }
        }

        showLoader();
        window.setTimeout(
            () => window.location.replace(destination),
            isDashboard ? (reducedMotion.matches ? 100 : 420) : (reducedMotion.matches ? 280 : 1800)
        );
    }

    async function submitLogin(form) {
        if (form.dataset.authSubmitting === 'true') return;

        form.dataset.authSubmitting = 'true';
        try {
            sessionStorage.removeItem(dashboardRevealKey);
        } catch {
            // Session storage is optional.
        }
        setSubmitting(form, true);

        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 30000);
        try {
            const response = await fetch(form.action, {
                method: 'POST',
                body: new FormData(form),
                credentials: 'same-origin',
                cache: 'no-store',
                signal: controller.signal,
                headers: { Accept: 'text/html,application/xhtml+xml' }
            });
            const markup = await response.text();
            const nextPage = destinationDocument(markup);
            const destination = new URL(response.url || form.action, window.location.href);
            const message = serverError(nextPage);
            const nextHasLoginForm = Boolean(nextPage.querySelector('#entry-form, #pinForm'));
            const isPinSetup = destination.pathname.replace(/\/+$/, '') === '/pin/setup';
            const isSuccessfulRedirect = response.ok && response.redirected && !message
                && (!nextHasLoginForm || isPinSetup);

            if (isSuccessfulRedirect) {
                beginTransition(destination.href);
                return;
            }

            if (response.redirected && nextHasLoginForm && !message) {
                window.location.assign(destination.href);
                return;
            }

            reportError(form, message || (response.ok
                ? 'Sign-in could not be completed. Please try again.'
                : 'Unable to sign in. Check your connection and try again.'));
            setSubmitting(form, false);
        } catch {
            reportError(form, 'Unable to sign in. Check your connection and try again.');
            setSubmitting(form, false);
        } finally {
            window.clearTimeout(timeout);
        }
    }

    document.querySelectorAll(formSelectors).forEach(form => {
        form.addEventListener('submit', event => {
            event.preventDefault();
            void submitLogin(form);
        });
    });

    const loginSyncPending = new URLSearchParams(window.location.search).get('sync') === '1';
    document.addEventListener('fleet:dashboard-connect-start', () => startDashboardTransition(false), { once: true });
    if (document.documentElement.dataset.authRevealPending === '1' || loginSyncPending) {
        delete document.documentElement.dataset.authRevealPending;
        startDashboardTransition();
    } else if (document.documentElement.dataset.fleetConnectPending === '1') {
        startDashboardTransition(false);
    }
})();

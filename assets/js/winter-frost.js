(function () {
    'use strict';

    if (document.getElementById('cpb-snow-canvas')) return;

    const STORAGE_KEY = 'cpb-winter-snow';
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');

    function readPref() {
        try {
            return localStorage.getItem(STORAGE_KEY) !== 'off';
        } catch (_) {
            return true;
        }
    }

    function savePref(enabled) {
        try {
            localStorage.setItem(STORAGE_KEY, enabled ? 'on' : 'off');
        } catch (_) {
            /* ignore storage errors in restricted static contexts */
        }
    }

    let snowEnabled = readPref();
    if (!snowEnabled) {
        document.documentElement.dataset.cpbSnow = 'off';
    }

    const canvas = document.createElement('canvas');
    canvas.id = 'cpb-snow-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.append(canvas);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let flakes = [];
    let rafId = 0;
    let lastTime = 0;

    function createFlake(randomY) {
        const radius = 1.0 + Math.random() * 1.9;
        return {
            x: Math.random() * width,
            y: randomY ? Math.random() * height : -10,
            r: radius,
            speedY: 16 + radius * 11 + Math.random() * 10,
            driftAmp: 8 + Math.random() * 14,
            driftFreq: 0.4 + Math.random() * 0.7,
            phase: Math.random() * Math.PI * 2,
            alpha: 0.16 + Math.random() * 0.34,
            icy: Math.random() < 0.35
        };
    }

    function resize() {
        width = window.innerWidth;
        height = window.innerHeight;
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const targetCount = Math.min(36, Math.max(16, Math.floor(width / 42)));
        if (flakes.length === 0) {
            for (let i = 0; i < targetCount; i++) flakes.push(createFlake(true));
        } else if (flakes.length < targetCount) {
            while (flakes.length < targetCount) flakes.push(createFlake(true));
        } else if (flakes.length > targetCount) {
            flakes.length = targetCount;
        }
    }

    function tick(now) {
        if (!snowEnabled || document.hidden || (reducedMotion && reducedMotion.matches)) {
            rafId = 0;
            return;
        }

        const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.05) : 0.016;
        lastTime = now;

        ctx.clearRect(0, 0, width, height);
        const t = now * 0.001;

        for (let i = 0; i < flakes.length; i++) {
            const f = flakes[i];
            f.y += f.speedY * dt;
            const swayX = f.x + Math.sin(t * f.driftFreq + f.phase) * f.driftAmp;

            if (f.y > height + 8) {
                flakes[i] = createFlake(false);
                continue;
            }

            ctx.beginPath();
            ctx.arc(swayX, f.y, f.r, 0, Math.PI * 2);
            ctx.fillStyle = f.icy
                ? `rgba(186, 230, 253, ${f.alpha})`
                : `rgba(248, 250, 252, ${f.alpha})`;
            ctx.fill();
        }

        rafId = window.requestAnimationFrame(tick);
    }

    function start() {
        if (rafId || !snowEnabled || document.hidden || (reducedMotion && reducedMotion.matches)) return;
        lastTime = 0;
        rafId = window.requestAnimationFrame(tick);
    }

    function stop() {
        if (rafId) {
            window.cancelAnimationFrame(rafId);
            rafId = 0;
        }
        ctx.clearRect(0, 0, width, height);
    }

    function mountToggle() {
        const footerBottom = document.querySelector('.cpb-footer__bottom');
        if (!footerBottom || footerBottom.querySelector('.cpb-winter-toggle')) return;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cpb-winter-toggle';

        function syncButton() {
            const active = snowEnabled && !(reducedMotion && reducedMotion.matches);
            btn.setAttribute('aria-pressed', String(active));
            btn.textContent = active ? '❄ Snow: On' : '❄ Snow: Off';
            if (reducedMotion && reducedMotion.matches) {
                btn.title = 'Disabled by your system reduced-motion setting';
            } else {
                btn.title = 'Toggle gentle winter snowfall';
            }
        }

        btn.addEventListener('click', function () {
            snowEnabled = !snowEnabled;
            savePref(snowEnabled);
            document.documentElement.dataset.cpbSnow = snowEnabled ? 'on' : 'off';
            syncButton();
            if (snowEnabled) start();
            else stop();
        });

        syncButton();
        footerBottom.append(btn);
    }

    resize();
    mountToggle();

    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', function () {
        if (document.hidden) stop();
        else start();
    });

    if (reducedMotion && typeof reducedMotion.addEventListener === 'function') {
        reducedMotion.addEventListener('change', function () {
            mountToggle();
            if (reducedMotion.matches) stop();
            else start();
        });
    }

    start();
})();

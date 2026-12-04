/**
 * VYAS ASTRA — Studio UX Layer (Unicorn Design Studio & AppShell v2)
 * 1. Ctrl+K / Cmd+K Command Palette (12 modules + quick actions, full keyboard ↑↓↵ Esc)
 * 2. Offline / Online Resilience Banner with aria-live="polite"
 * 3. Automatic WCAG 2.2 AA+ Skip-to-Main Link + aria-live announcer
 */
(function (global) {
    'use strict';

    var ITEMS = [
        { title: 'मुख्य कुण्डली (Home Cockpit)', sub: 'D-1, D-9, D-10, 56-पृष्ठ PDF व AI आचार्य', url: '/', keys: 'home kundli chart lagna' },
        { title: 'दैनिक पंचांग व मुहूर्त', sub: 'तिथि, नक्षत्र, योग, करण, राहुकाल व अभिजीत', url: '/panchang/', keys: 'panchang muhurat tithi' },
        { title: 'विंशोत्तरी दशा चक्र (5-Level)', sub: 'महादशा, अंतर्दशा, प्रत्यंतर, सूक्ष्म व प्राणदशा', url: '/dasha/', keys: 'dasha vimshottari mahadasha' },
        { title: 'KP पद्धति व 1-249 होरारी', sub: 'कस्पल सब-लॉर्ड, 6-School व सीधा हिंदी निष्कर्ष', url: '/kp-astrology/', keys: 'kp horary 249 cuspal sublord' },
        { title: 'भावात् भावम् (144 योग व दृष्टि)', sub: 'भाव से भाव विश्लेषण व ग्रह दृष्टि', url: '/bhavat-bhavam/', keys: 'bhavat bhavam drishti 144' },
        { title: 'जैमिनी ज्योतिष (कारकांश व चर कारक)', sub: 'AK, AmK, स्वांश व जैमिनी उपदेश सूत्र', url: '/jaimini-astrology/', keys: 'jaimini karakamsha chara karaka' },
        { title: 'भृगु नन्दी नाड़ी (BNN)', sub: '1-5-9 तत्त्व संरेखण व जीव-कर्म रेखा', url: '/nadi-astrology/', keys: 'bnn nadi bhrigu' },
        { title: 'अष्टकवर्ग (SAV / BAV / प्रस्तार)', sub: '337 बिंदु, त्रिकोण व एकाधिपत्य शोधन', url: '/ashtakavarga/', keys: 'ashtakavarga sav bav' },
        { title: 'ताजिक वर्षफल (Varshphal)', sub: 'मुंथा, वर्षेश, सहम व 16 ताजिक योग', url: '/varshphal/', keys: 'varshphal tajik muntha' },
        { title: 'प्रश्न कुण्डली (Prashna)', sub: 'तात्कालिक प्रश्न लग्न व मूक प्रश्न', url: '/prashna-kundli/', keys: 'prashna horary question' },
        { title: 'गुण मिलान (Kundli Matching)', sub: 'अष्टकूट 36 गुण व मांगलिक दोष परीक्षण', url: '/kundli-matching/', keys: 'matching marriage guna milan' },
        { title: 'कुण्डली वॉल्ट (Saved Profiles)', sub: 'सुरक्षित कुण्डलियाँ व क्लाउड सिंक', url: '/saved-kundli/', keys: 'saved vault profiles' },
        { title: 'थीम बदलें (Light / Dark Mode)', sub: 'दिन या रात्रि मोड में तुरंत बदलें', action: 'theme', keys: 'theme dark light mode' }
    ];

    var _selIdx = 0;
    var _filtered = ITEMS.slice();
    var _lastFocus = null;

    function announce(msg) {
        var el = document.getElementById('vyasAriaLive');
        if (el) {
            el.textContent = '';
            setTimeout(function () { el.textContent = msg; }, 30);
        }
    }

    function ensureChrome() {
        if (!document.getElementById('vyasAriaLive')) {
            var live = document.createElement('div');
            live.id = 'vyasAriaLive';
            live.setAttribute('aria-live', 'polite');
            live.setAttribute('aria-atomic', 'true');
            live.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;';
            document.body.appendChild(live);
        }
        if (!document.querySelector('.vyas-skip-link')) {
            var target = document.querySelector('main, #main-content, .cockpit-container, .container');
            if (target && !target.id) target.id = 'main-content';
            if (target) {
                var a = document.createElement('a');
                a.href = '#' + target.id;
                a.className = 'vyas-skip-link';
                a.style.cssText = 'position:fixed;top:-120px;left:16px;z-index:100000;padding:10px 18px;border-radius:999px;background:#d4af37;color:#0f172a;font-weight:800;font-size:0.88rem;text-decoration:none;';
                a.addEventListener('focus', function () { a.style.top = '14px'; });
                a.addEventListener('blur', function () { a.style.top = '-120px'; });
                a.textContent = 'मुख्य सामग्री पर जाएँ (Skip to content)';
                document.body.insertBefore(a, document.body.firstChild);
            }
        }
    }

    function toggleThemeAction() {
        var btn = document.getElementById('themeToggleBtn') || document.getElementById('vyasSubpageThemeBtn') || document.getElementById('mThemeToggleBtn');
        if (btn) {
            btn.click();
            announce('थीम बदल दी गई');
            return;
        }
        var cur = document.documentElement.getAttribute('data-theme') || 'light';
        var next = cur === 'light' ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', next);
        try { localStorage.setItem('vyas_desktop_theme', next); } catch (e) {}
        announce('थीम बदल दी गई');
    }

    function runItem(item) {
        closePalette();
        if (!item) return;
        if (item.action === 'theme') {
            toggleThemeAction();
        } else if (item.url) {
            window.location.href = item.url;
        }
    }

    function renderList() {
        var list = document.getElementById('vyasCmdList');
        if (!list) return;
        if (!_filtered.length) {
            list.innerHTML = '<div style="padding:18px;text-align:center;color:var(--text-muted,#64748b);font-size:0.88rem;">कोई परिणाम नहीं मिला।</div>';
            return;
        }
        list.innerHTML = _filtered.map(function (it, idx) {
            var active = idx === _selIdx;
            return '<div role="option" aria-selected="' + (active ? 'true' : 'false') + '" data-idx="' + idx + '" ' +
                'style="padding:10px 14px;border-radius:10px;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:10px;' +
                'background:' + (active ? 'rgba(212,175,55,0.16)' : 'transparent') + ';border:1px solid ' + (active ? 'rgba(212,175,55,0.45)' : 'transparent') + ';">' +
                '<div><div style="font-weight:700;font-size:0.92rem;color:var(--text-primary,#0f172a);">' + it.title + '</div>' +
                '<div style="font-size:0.78rem;color:var(--text-muted,#64748b);">' + it.sub + '</div></div>' +
                '<span style="font-size:0.74rem;color:var(--gold-classic,#92400e);font-weight:700;">↵</span></div>';
        }).join('');

        Array.prototype.forEach.call(list.children, function (row) {
            row.addEventListener('click', function () {
                var idx = parseInt(row.getAttribute('data-idx'), 10);
                runItem(_filtered[idx]);
            });
            row.addEventListener('mouseenter', function () {
                _selIdx = parseInt(row.getAttribute('data-idx'), 10) || 0;
                renderList();
            });
        });
    }

    function openPalette() {
        var dlg = document.getElementById('vyasCmdPalette');
        if (!dlg) {
            dlg = document.createElement('div');
            dlg.id = 'vyasCmdPalette';
            dlg.setAttribute('role', 'dialog');
            dlg.setAttribute('aria-modal', 'true');
            dlg.setAttribute('aria-label', 'त्वरित नेविगेशन कमांड पैलेट');
            dlg.style.cssText = 'position:fixed;inset:0;z-index:99998;background:rgba(2,6,23,0.62);backdrop-filter:blur(8px);display:flex;align-items:flex-start;justify-content:center;padding:12vh 16px 16px;';
            dlg.innerHTML =
                '<div style="width:100%;max-width:560px;background:var(--bg-card,#ffffff);color:var(--text-primary,#0f172a);border:1.5px solid var(--border-gold,rgba(180,134,11,0.35));border-radius:16px;box-shadow:0 24px 60px rgba(0,0,0,0.38);overflow:hidden;">' +
                '  <div style="display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid var(--border-subtle,rgba(15,23,42,0.12));">' +
                '    <span style="font-size:0.82rem;font-weight:800;color:var(--gold-classic,#92400e);padding:2px 7px;border-radius:6px;border:1px solid var(--border-gold,rgba(180,134,11,0.35));">⌘K</span>' +
                '    <input id="vyasCmdInput" type="search" placeholder="पेज या टूल खोजें (जैसे KP, दशा, पंचांग, थीम)..." autocomplete="off" style="flex:1;border:none;outline:none;background:transparent;color:var(--text-primary,#0f172a);font-size:16px;">' +
                '    <button type="button" id="vyasCmdClose" aria-label="बंद करें" style="background:none;border:none;color:var(--text-muted,#64748b);font-size:1rem;cursor:pointer;padding:6px 10px;min-width:44px;min-height:44px;">Esc</button>' +
                '  </div>' +
                '  <div id="vyasCmdList" role="listbox" style="max-height:52dvh;overflow-y:auto;padding:8px;"></div>' +
                '</div>';
            document.body.appendChild(dlg);
            dlg.addEventListener('click', function (e) { if (e.target === dlg) closePalette(); });
            document.getElementById('vyasCmdClose').addEventListener('click', closePalette);
            var inp = document.getElementById('vyasCmdInput');
            inp.addEventListener('input', function () {
                var q = inp.value.trim().toLowerCase();
                _filtered = !q ? ITEMS.slice() : ITEMS.filter(function (it) {
                    return (it.title + ' ' + it.sub + ' ' + it.keys).toLowerCase().indexOf(q) !== -1;
                });
                _selIdx = 0;
                renderList();
            });
            inp.addEventListener('keydown', function (e) {
                if (e.key === 'ArrowDown') { e.preventDefault(); _selIdx = Math.min(_selIdx + 1, Math.max(0, _filtered.length - 1)); renderList(); }
                else if (e.key === 'ArrowUp') { e.preventDefault(); _selIdx = Math.max(_selIdx - 1, 0); renderList(); }
                else if (e.key === 'Enter') { e.preventDefault(); runItem(_filtered[_selIdx]); }
                else if (e.key === 'Escape') { e.preventDefault(); closePalette(); }
            });
        }
        _lastFocus = document.activeElement;
        _filtered = ITEMS.slice();
        _selIdx = 0;
        dlg.style.display = 'flex';
        var input = document.getElementById('vyasCmdInput');
        if (input) { input.value = ''; setTimeout(function () { input.focus(); }, 20); }
        renderList();
    }

    function closePalette() {
        var dlg = document.getElementById('vyasCmdPalette');
        if (dlg) dlg.style.display = 'none';
        if (_lastFocus && typeof _lastFocus.focus === 'function') {
            try { _lastFocus.focus(); } catch (e) {}
        }
    }

    function updateOfflineBanner() {
        var id = 'vyasOfflineBanner';
        var existing = document.getElementById(id);
        if (navigator.onLine) {
            if (existing) existing.remove();
            return;
        }
        if (!existing) {
            var b = document.createElement('div');
            b.id = id;
            b.setAttribute('role', 'status');
            b.setAttribute('aria-live', 'polite');
            b.style.cssText = 'position:fixed;bottom:16px;left:16px;z-index:99997;padding:10px 14px;border-radius:10px;background:var(--bg-card,#ffffff);color:var(--text-primary,#0f172a);border:1.5px solid #d97706;box-shadow:0 8px 24px rgba(0,0,0,0.22);font-size:0.84rem;font-weight:700;';
            b.textContent = 'ऑफ़लाइन मोड सक्रिय — स्थानीय कुण्डली गणना व सुरक्षित प्रोफ़ाइल उपलब्ध हैं।';
            document.body.appendChild(b);
        }
    }

    document.addEventListener('keydown', function (e) {
        if ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 'k') {
            e.preventDefault();
            var dlg = document.getElementById('vyasCmdPalette');
            if (dlg && dlg.style.display === 'flex') closePalette();
            else openPalette();
        }
    });

    window.addEventListener('offline', updateOfflineBanner);
    window.addEventListener('online', updateOfflineBanner);

    function checkHashTrigger() {
        if (window.location.hash === '#kundli-calc' && global.VyasDesktop && typeof global.VyasDesktop.openNewProfileModal === 'function') {
            setTimeout(function () { global.VyasDesktop.openNewProfileModal(); }, 250);
        }
    }

    function initSmoothNavigation() {
        var prefetched = {};
        function prefetch(url) {
            if (!url || prefetched[url]) return;
            prefetched[url] = true;
            try {
                var l = document.createElement('link');
                l.rel = 'prefetch';
                l.href = url;
                document.head.appendChild(l);
            } catch (e) {}
        }
        document.addEventListener('pointerenter', function (e) {
            var a = e.target && e.target.closest ? e.target.closest('a[href^="/"]') : null;
            if (a && a.getAttribute('href').indexOf('javascript:') === -1) prefetch(a.href);
        }, true);
        document.addEventListener('touchstart', function (e) {
            var a = e.target && e.target.closest ? e.target.closest('a[href^="/"]') : null;
            if (a && a.getAttribute('href').indexOf('javascript:') === -1) prefetch(a.href);
        }, { passive: true, capture: true });
        document.addEventListener('click', function (e) {
            var a = e.target && e.target.closest ? e.target.closest('a[href^="/"]') : null;
            if (!a || a.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey) return;
            var href = a.getAttribute('href') || '';
            if (!href || href.indexOf('javascript:') === 0 || href.indexOf('#') === 0) return;
            if (document.body && !('startViewTransition' in document)) {
                document.body.classList.add('vyas-page-leaving');
            }
        });
    }

    function initUniversalSwipe() {
        if (global.__vyasSwipeBound) return;
        global.__vyasSwipeBound = true;
        var PAGES = [
            { path: '/', name: 'जन्म कुण्डली' },
            { path: '/panchang/', name: 'वैदिक पंचांग' },
            { path: '/dasha/', name: 'दशा चक्र' },
            { path: '/kp-astrology/', name: 'KP पद्धति' },
            { path: '/jaimini-astrology/', name: 'जैमिनी ज्योतिष' },
            { path: '/nadi-astrology/', name: 'BNN नाड़ी' },
            { path: '/ashtakavarga/', name: 'अष्टकवर्ग चक्र' },
            { path: '/varshphal/', name: 'ताजिक वर्षफल' },
            { path: '/prashna-kundli/', name: 'प्रश्न कुण्डली' },
            { path: '/kundli-matching/', name: 'गुण मिलान' },
            { path: '/saved-kundli/', name: 'कुण्डली वॉल्ट' }
        ];
        function curIdx() {
            var p = (location.pathname || '/').replace(/\/index\.html$/i, '/').replace(/\/+$/, '') + '/';
            if (p === '//' || p === '/') return 0;
            for (var i = 1; i < PAGES.length; i++) {
                if (p === PAGES[i].path || p.indexOf(PAGES[i].path) !== -1) return i;
            }
            return 0;
        }
        var sx = 0, sy = 0, st = 0;
        window.addEventListener('touchstart', function (e) {
            if (!e.touches || e.touches.length !== 1) return;
            sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = Date.now();
        }, { passive: true });
        window.addEventListener('touchend', function (e) {
            if (!e.changedTouches || e.changedTouches.length !== 1) return;
            var dx = e.changedTouches[0].clientX - sx;
            var dy = e.changedTouches[0].clientY - sy;
            if (Math.abs(dx) < 65 || (Date.now() - st) > 600 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
            var t = e.target;
            if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA' || (t.closest && (t.closest('.table-wrap') || t.closest('.no-swipe') || t.closest('.varga-chips'))))) return;
            var idx = curIdx();
            var target = (dx < 0 && idx < PAGES.length - 1) ? PAGES[idx + 1] : ((dx > 0 && idx > 0) ? PAGES[idx - 1] : null);
            if (!target) return;
            var toast = document.getElementById('vyasSwipeToast');
            if (!toast) {
                toast = document.createElement('div');
                toast.id = 'vyasSwipeToast';
                toast.style.cssText = 'position:fixed;bottom:78px;left:50%;transform:translateX(-50%);background:rgba(12,19,36,0.95);border:1px solid #d4af37;color:#fcedaa;padding:8px 18px;border-radius:24px;font-size:0.82rem;font-weight:700;box-shadow:0 8px 24px rgba(0,0,0,0.6);z-index:99999;pointer-events:none;';
                document.body.appendChild(toast);
            }
            toast.textContent = (dx < 0 ? '◂ ' : '') + target.name + (dx > 0 ? ' ▸' : '') + ' लोड हो रहा है...';
            setTimeout(function () { location.href = target.path; }, 140);
        }, { passive: true });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () { ensureChrome(); updateOfflineBanner(); checkHashTrigger(); initSmoothNavigation(); initUniversalSwipe(); });
    } else {
        ensureChrome();
        updateOfflineBanner();
        checkHashTrigger();
        initSmoothNavigation();
        initUniversalSwipe();
    }

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
            document.querySelectorAll('.modal-overlay.active').forEach(function (m) {
                m.classList.remove('active');
                m.style.display = 'none';
            });
            document.querySelectorAll('.vyas-cat-group.open').forEach(function (g) {
                g.classList.remove('open');
            });
        }
    });

    global.VyasStudioUX = { openPalette: openPalette, closePalette: closePalette, announce: announce };
})(window);

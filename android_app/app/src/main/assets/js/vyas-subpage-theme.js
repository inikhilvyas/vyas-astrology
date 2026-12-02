/**
 * VYAS ASTRA — Universal Sub-Page Light/Dark Theme Controller
 * Syncs with Home Page (`vyas_desktop_theme`), adds a Theme Toggle button
 * to every sub-page, and adapts hardcoded dark surfaces in Light Mode.
 */
(function () {
    'use strict';
    var STORAGE_KEY = 'vyas_desktop_theme';
    var _timer = null;

    function getTheme() {
        try {
            return localStorage.getItem(STORAGE_KEY) || 'dark';
        } catch (e) {
            return 'dark';
        }
    }

    function parseRgb(str) {
        if (!str) return null;
        var m = str.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/i);
        if (!m) return null;
        return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
    }

    function lum(c) {
        return (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255;
    }

    function syncSurfaces() {
        var isLight = document.documentElement.getAttribute('data-theme') === 'light';
        var nodes = document.querySelectorAll('section, div, table, thead, tbody, tr, th, td, nav, header, footer, aside, article, p, span, b, strong, h1, h2, h3, h4, label, li, button, a, input, select, textarea');
        for (var i = 0; i < nodes.length; i++) {
            var el = nodes[i];
            if (el.closest && el.closest('svg')) continue;
            if (el.id === 'vyasSubpageThemeBtn') continue;
            if (el.classList && (el.classList.contains('gold-btn') || el.classList.contains('badge-tag') || el.classList.contains('badge-exalted'))) continue;

            if (isLight) {
                var cs = window.getComputedStyle(el);
                var bg = parseRgb(cs.backgroundColor);
                if (bg && bg.a > 0.35 && lum(bg) < 0.24) {
                    if (!el.hasAttribute('data-vyas-orig-bg')) {
                        el.setAttribute('data-vyas-orig-bg', el.style.background || '');
                        el.setAttribute('data-vyas-orig-bgc', el.style.backgroundColor || '');
                    }
                    var tag = el.tagName;
                    var targetBg = (tag === 'TH' || tag === 'THEAD') ? '#F1EDE2' : ((tag === 'TD' || tag === 'TR') ? 'transparent' : '#FFFFFF');
                    el.style.setProperty('background', targetBg, 'important');
                    el.style.setProperty('background-color', targetBg, 'important');
                    if (el.style.borderColor || cs.borderTopWidth !== '0px') {
                        el.style.setProperty('border-color', 'rgba(180, 134, 11, 0.25)', 'important');
                    }
                }
                var fg = parseRgb(cs.color);
                if (fg && fg.a > 0.4 && lum(fg) > 0.65) {
                    if (!el.hasAttribute('data-vyas-orig-col')) {
                        el.setAttribute('data-vyas-orig-col', el.style.color || '');
                    }
                    el.style.setProperty('color', '#0F172A', 'important');
                }
            } else {
                if (el.hasAttribute('data-vyas-orig-bg')) {
                    el.style.background = el.getAttribute('data-vyas-orig-bg');
                    el.style.backgroundColor = el.getAttribute('data-vyas-orig-bgc');
                    el.style.removeProperty('border-color');
                    el.removeAttribute('data-vyas-orig-bg');
                    el.removeAttribute('data-vyas-orig-bgc');
                }
                if (el.hasAttribute('data-vyas-orig-col')) {
                    el.style.color = el.getAttribute('data-vyas-orig-col');
                    el.removeAttribute('data-vyas-orig-col');
                }
            }
        }

        // Also adapt Kundli SVGs on sub-pages between Dark & Light themes
        var svgs = document.querySelectorAll('svg');
        for (var s = 0; s < svgs.length; s++) {
            var svg = svgs[s];
            if (svg.getAttribute('width') && parseInt(svg.getAttribute('width'), 10) < 120) continue;
            var stops = svg.querySelectorAll('stop');
            for (var st = 0; st < stops.length; st++) {
                var stopEl = stops[st];
                if (isLight) {
                    var sc = (stopEl.getAttribute('stop-color') || '').toLowerCase();
                    if (/^#0[0-9a-f]{5}$|^#1[0-9a-f]{5}$/.test(sc)) {
                        if (!stopEl.hasAttribute('data-vyas-orig-stop')) stopEl.setAttribute('data-vyas-orig-stop', sc);
                        stopEl.setAttribute('stop-color', st === 0 ? '#FCFAF6' : '#EFECE4');
                    }
                } else if (stopEl.hasAttribute('data-vyas-orig-stop')) {
                    stopEl.setAttribute('stop-color', stopEl.getAttribute('data-vyas-orig-stop'));
                    stopEl.removeAttribute('data-vyas-orig-stop');
                }
            }
            var svgEls = svg.querySelectorAll('rect, line, text, tspan');
            for (var se = 0; se < svgEls.length; se++) {
                var sel = svgEls[se];
                if (isLight) {
                    var fl = (sel.getAttribute('fill') || '').toLowerCase();
                    if (sel.tagName === 'rect' && /^#0[0-9a-f]{5}$|^#1[0-9a-f]{5}$/.test(fl)) {
                        if (!sel.hasAttribute('data-vyas-orig-fill')) sel.setAttribute('data-vyas-orig-fill', fl);
                        sel.setAttribute('fill', '#FCFAF6');
                    } else if ((sel.tagName === 'text' || sel.tagName === 'tspan') && (fl === '#f0f9ff' || fl === '#f8fafc' || fl === '#e2e8f0' || fl === '#ffffff' || fl === '#fff' || fl === '#38bdf8' || fl === '#94a3b8')) {
                        if (!sel.hasAttribute('data-vyas-orig-fill')) sel.setAttribute('data-vyas-orig-fill', fl);
                        sel.setAttribute('fill', fl === '#38bdf8' ? '#B45309' : (fl === '#94a3b8' ? '#475569' : '#1B2E4B'));
                    }
                    var sk = (sel.getAttribute('stroke') || '').toLowerCase();
                    if (sk === '#38bdf8' || sk === '#0284c7') {
                        if (!sel.hasAttribute('data-vyas-orig-stroke')) sel.setAttribute('data-vyas-orig-stroke', sk);
                        sel.setAttribute('stroke', sk === '#0284c7' ? '#B58A45' : '#243A59');
                    }
                } else {
                    if (sel.hasAttribute('data-vyas-orig-fill')) {
                        sel.setAttribute('fill', sel.getAttribute('data-vyas-orig-fill'));
                        sel.removeAttribute('data-vyas-orig-fill');
                    }
                    if (sel.hasAttribute('data-vyas-orig-stroke')) {
                        sel.setAttribute('stroke', sel.getAttribute('data-vyas-orig-stroke'));
                        sel.removeAttribute('data-vyas-orig-stroke');
                    }
                }
            }
        }
    }

    function applyTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        try { localStorage.setItem(STORAGE_KEY, theme); } catch (e) {}
        var btn = document.getElementById('vyasSubpageThemeBtn');
        if (btn) {
            var moonSvg = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" style="vertical-align:-2px;"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
            var sunSvg = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" style="vertical-align:-2px;"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>';
            btn.innerHTML = (theme === 'light') ? (moonSvg + ' <span>डार्क मोड</span>') : (sunSvg + ' <span>लाइट मोड</span>');
            btn.style.background = (theme === 'light') ? '#0F172A' : 'rgba(212,175,55,0.16)';
            btn.style.color = (theme === 'light') ? '#FFFFFF' : '#FDE68A';
            btn.style.borderColor = (theme === 'light') ? '#0F172A' : 'rgba(212,175,55,0.45)';
        }
        syncSurfaces();
    }

    function injectToggleButton() {
        if (document.getElementById('vyasSubpageThemeBtn')) return;
        var btn = document.createElement('button');
        btn.id = 'vyasSubpageThemeBtn';
        btn.type = 'button';
        btn.style.cssText = 'padding:6px 12px; border-radius:999px; border:1px solid rgba(212,175,55,0.45); font-size:0.8rem; font-weight:700; cursor:pointer; white-space:nowrap; transition:transform 0.2s ease, background-color 0.2s ease, border-color 0.2s ease;';
        btn.onclick = function () {
            var cur = document.documentElement.getAttribute('data-theme') || 'dark';
            applyTheme(cur === 'dark' ? 'light' : 'dark');
        };

        var headerRight = document.querySelector('.top-header > div:last-child, header > div:last-child, .header-actions');
        if (headerRight) {
            headerRight.style.display = 'flex';
            headerRight.style.alignItems = 'center';
            headerRight.style.gap = '8px';
            headerRight.insertBefore(btn, headerRight.firstChild);
        } else {
            btn.style.position = 'fixed';
            btn.style.top = '12px';
            btn.style.right = '12px';
            btn.style.zIndex = '9999';
            document.body.appendChild(btn);
        }
        applyTheme(getTheme());
    }

    // Apply immediately to avoid dark flash
    document.documentElement.setAttribute('data-theme', getTheme());

    function unifyAppShellNav() {
        var strip = document.querySelector('.vyas-portal-pill-strip');
        if (!strip || strip.dataset.vyasUnified === '1') return;
        strip.dataset.vyasUnified = '1';
        var path = window.location.pathname || '/';
        function act(p) { return path.indexOf(p) !== -1 ? ' active' : ''; }
        strip.innerHTML =
            '<a href="/" class="portal-pill' + (path === '/' ? ' active' : '') + '"><span>कुण्डली</span></a>' +
            '<div class="vyas-cat-group">' +
            '  <button type="button" class="portal-pill vyas-cat-trigger" aria-expanded="false"><span>दशा एवं फलित ▾</span></button>' +
            '  <div class="vyas-cat-menu">' +
            '    <a href="/dasha/" class="vyas-cat-link' + act('/dasha') + '">5-स्तरीय दशा चक्र<span>महादशा, अंतर्दशा, प्रत्यंतर व प्राणदशा</span></a>' +
            '    <a href="/bhavat-bhavam/" class="vyas-cat-link' + act('/bhavat-bhavam') + '">भावात् भावम् (144 योग)<span>भाव से भाव व दृष्टि विश्लेषण</span></a>' +
            '    <a href="/ashtakavarga/" class="vyas-cat-link' + act('/ashtakavarga') + '">अष्टकवर्ग (337 बिंदु)<span>SAV, BAV व प्रस्तार शोधन</span></a>' +
            '  </div>' +
            '</div>' +
            '<div class="vyas-cat-group">' +
            '  <button type="button" class="portal-pill vyas-cat-trigger" aria-expanded="false"><span>KP व नाड़ी तंत्र ▾</span></button>' +
            '  <div class="vyas-cat-menu">' +
            '    <a href="/kp-astrology/" class="vyas-cat-link' + act('/kp-astrology') + '">KP पद्धति व 1-249 होरारी<span>कस्पल सब-लॉर्ड व सीधा हिंदी निष्कर्ष</span></a>' +
            '    <a href="/jaimini-astrology/" class="vyas-cat-link' + act('/jaimini-astrology') + '">जैमिनी ज्योतिष<span>कारकांश, स्वांश व 7 चर कारक</span></a>' +
            '    <a href="/nadi-astrology/" class="vyas-cat-link' + act('/nadi-astrology') + '">भृगु नन्दी नाड़ी (BNN)<span>1-5-9 तत्त्व व जीव-कर्म रेखा</span></a>' +
            '  </div>' +
            '</div>' +
            '<div class="vyas-cat-group">' +
            '  <button type="button" class="portal-pill vyas-cat-trigger" aria-expanded="false"><span>मुहूर्त, मिलान व प्रश्न ▾</span></button>' +
            '  <div class="vyas-cat-menu">' +
            '    <a href="/panchang/" class="vyas-cat-link' + act('/panchang') + '">दैनिक पंचांग व मुहूर्त<span>तिथि, नक्षत्र, राहुकाल व अभिजीत</span></a>' +
            '    <a href="/kundli-matching/" class="vyas-cat-link' + act('/kundli-matching') + '">36 गुण मिलान<span>अष्टकूट व मांगलिक दोष परीक्षण</span></a>' +
            '    <a href="/varshphal/" class="vyas-cat-link' + act('/varshphal') + '">ताजिक वर्षफल<span>मुंथा, वर्षेश व 16 ताजिक योग</span></a>' +
            '    <a href="/prashna-kundli/" class="vyas-cat-link' + act('/prashna-kundli') + '">प्रश्न कुण्डली<span>तात्कालिक प्रश्न लग्न व मूक प्रश्न</span></a>' +
            '  </div>' +
            '</div>' +
            '<a href="/saved-kundli/" class="portal-pill' + act('/saved-kundli') + '"><span>कुण्डली वॉल्ट</span></a>' +
            '<button type="button" class="portal-pill" onclick="if(window.VyasStudioUX)VyasStudioUX.openPalette();" title="त्वरित खोज (Ctrl+K)"><span>⌘K खोजें</span></button>';

        var canHover = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
        strip.querySelectorAll('.vyas-cat-trigger').forEach(function (tBtn) {
            var grp = tBtn.closest('.vyas-cat-group');
            var closeTimer = null;
            if (canHover && grp) {
                grp.addEventListener('mouseenter', function () {
                    clearTimeout(closeTimer);
                    strip.querySelectorAll('.vyas-cat-group').forEach(function (g) {
                        if (g !== grp) {
                            g.classList.remove('open');
                            var b = g.querySelector('.vyas-cat-trigger');
                            if (b) b.setAttribute('aria-expanded', 'false');
                        }
                    });
                    grp.classList.add('open');
                    tBtn.setAttribute('aria-expanded', 'true');
                });
                grp.addEventListener('mouseleave', function () {
                    closeTimer = setTimeout(function () {
                        grp.classList.remove('open');
                        tBtn.setAttribute('aria-expanded', 'false');
                    }, 150);
                });
            }
            tBtn.addEventListener('click', function (e) {
                e.stopPropagation();
                var open = !grp.classList.contains('open');
                strip.querySelectorAll('.vyas-cat-group').forEach(function (g) {
                    g.classList.remove('open');
                    var b = g.querySelector('.vyas-cat-trigger');
                    if (b) b.setAttribute('aria-expanded', 'false');
                });
                grp.classList.toggle('open', open);
                tBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
            });
        });
        document.addEventListener('click', function () {
            strip.querySelectorAll('.vyas-cat-group').forEach(function (g) {
                g.classList.remove('open');
                var b = g.querySelector('.vyas-cat-trigger');
                if (b) b.setAttribute('aria-expanded', 'false');
            });
        });
    }

    window.addEventListener('DOMContentLoaded', function () {
        if (!window.VyasStudioUX && !document.querySelector('script[src*="vyas-studio-ux.js?v=3.5"]')) {
            var sx = document.createElement('script');
            sx.src = '/js/vyas-studio-ux.js?v=3.5';
            sx.defer = true;
            document.head.appendChild(sx);
        }
        unifyAppShellNav();
        injectToggleButton();
        setTimeout(syncSurfaces, 120);
        var obs = new MutationObserver(function () {
            clearTimeout(_timer);
            _timer = setTimeout(syncSurfaces, 100);
        });
        if (document.body) {
            obs.observe(document.body, { childList: true, subtree: true });
        }
    });

    window.vyasSyncThemeSurfaces = syncSurfaces;
})();

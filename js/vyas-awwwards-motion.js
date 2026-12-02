/**
 * VYAS ASTRA — Awwwards Interactive Motion Layer
 * 1. Lenis Smooth Inertia Scroll synced with GSAP ScrollTrigger
 * 2. GSAP Staggered Scroll Reveals (GPU transform + opacity)
 * 3. 3D Perspective Tilt + Dynamic Cursor Spotlight Glare (hover: hover & pointer: fine only)
 * 4. Category Dropdown Navigation Controller (keyboard & click accessible)
 */
(function (global) {
    'use strict';

    var prefersReduced = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var canHover = global.matchMedia && global.matchMedia('(hover: hover) and (pointer: fine)').matches;

    function initCategoryDropdowns() {
        var triggers = document.querySelectorAll('.vyas-cat-trigger');
        function closeAll(except) {
            document.querySelectorAll('.vyas-cat-group').forEach(function (g) {
                if (g !== except) {
                    g.classList.remove('open');
                    var btn = g.querySelector('.vyas-cat-trigger');
                    if (btn) btn.setAttribute('aria-expanded', 'false');
                }
            });
        }
        triggers.forEach(function (btn) {
            var grp = btn.closest('.vyas-cat-group');
            var closeTimer = null;
            if (canHover && grp) {
                grp.addEventListener('mouseenter', function () {
                    clearTimeout(closeTimer);
                    closeAll(grp);
                    grp.classList.add('open');
                    btn.setAttribute('aria-expanded', 'true');
                });
                grp.addEventListener('mouseleave', function () {
                    closeTimer = setTimeout(function () {
                        grp.classList.remove('open');
                        btn.setAttribute('aria-expanded', 'false');
                    }, 150);
                });
            }
            btn.addEventListener('click', function (e) {
                e.stopPropagation();
                if (!grp) return;
                var willOpen = !grp.classList.contains('open');
                closeAll(grp);
                grp.classList.toggle('open', willOpen);
                btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
            });
        });
        document.addEventListener('click', function () { closeAll(null); });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') closeAll(null);
        });
    }

    function init3DTiltAndSpotlight() {
        if (!canHover || prefersReduced) return;
        var cards = document.querySelectorAll('.vyas-double-bezel');
        cards.forEach(function (card) {
            card.style.position = 'relative';
            card.style.transformStyle = 'preserve-3d';
            card.style.transition = 'transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.25s ease';
            card.addEventListener('mousemove', function (e) {
                var rect = card.getBoundingClientRect();
                var x = e.clientX - rect.left;
                var y = e.clientY - rect.top;
                var rx = ((y / rect.height) - 0.5) * -6;
                var ry = ((x / rect.width) - 0.5) * 6;
                card.style.transform = 'perspective(900px) rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg) translateY(-2px)';
                card.style.setProperty('--mx', x.toFixed(0) + 'px');
                card.style.setProperty('--my', y.toFixed(0) + 'px');
            });
            card.addEventListener('mouseleave', function () {
                card.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg) translateY(0px)';
            });
        });
    }

    function initLenisAndGSAP() {
        if (prefersReduced) return;
        if (typeof global.Lenis === 'function') {
            try {
                var lenis = new global.Lenis({ duration: 1.05, smoothWheel: true, touchMultiplier: 1.5 });
                if (global.gsap && global.ScrollTrigger) {
                    lenis.on('scroll', global.ScrollTrigger.update);
                    global.gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
                    global.gsap.ticker.lagSmoothing(0);
                } else {
                    var raf = function (t) { lenis.raf(t); global.requestAnimationFrame(raf); };
                    global.requestAnimationFrame(raf);
                }
                global._vyasLenis = lenis;
            } catch (e) {}
        }

        if (global.gsap && global.ScrollTrigger) {
            try {
                global.gsap.registerPlugin(global.ScrollTrigger);
                global.gsap.from('.vyas-ed-bento .vyas-bento-card', {
                    y: 22,
                    opacity: 0,
                    duration: 0.65,
                    stagger: 0.1,
                    ease: 'power3.out',
                    clearProps: 'transform,opacity',
                    scrollTrigger: { trigger: '.vyas-ed-bento', start: 'top 88%', once: true }
                });
                global.gsap.utils.toArray('.vyas-faq-item').forEach(function (item, idx) {
                    global.gsap.from(item, {
                        y: 16,
                        opacity: 0,
                        duration: 0.45,
                        delay: idx * 0.05,
                        ease: 'power2.out',
                        clearProps: 'transform,opacity',
                        scrollTrigger: { trigger: item, start: 'top 92%', once: true }
                    });
                });
            } catch (e) {}
        }
    }

    function initCurtainProof() {
        var box = document.getElementById('vyasCurtainProof');
        var range = document.getElementById('vyasCurtainRange');
        if (!box || !range) return;
        function setSplit(val) {
            var v = Math.max(12, Math.min(88, Number(val) || 50));
            box.style.setProperty('--split', v + '%');
        }
        range.addEventListener('input', function () { setSplit(range.value); });
        if (canHover) {
            box.addEventListener('mousemove', function (e) {
                var rect = box.getBoundingClientRect();
                var pct = ((e.clientX - rect.left) / rect.width) * 100;
                range.value = Math.round(pct);
                setSplit(pct);
            });
        }
    }

    function boot() {
        initCategoryDropdowns();
        init3DTiltAndSpotlight();
        initLenisAndGSAP();
        initCurtainProof();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }
})(window);

(function () {
    'use strict';
    var prefetched = {};

    function prefetchUrl(url) {
        if (!url || prefetched[url]) return;
        prefetched[url] = true;
        var link = document.createElement('link');
        link.rel = 'prefetch';
        link.href = url;
        document.head.appendChild(link);
    }

    function showFlashBar() {
        var bar = document.getElementById('vyasFlashProgress');
        if (!bar) {
            bar = document.createElement('div');
            bar.id = 'vyasFlashProgress';
            bar.style.cssText = 'position:fixed;top:0;left:0;height:2.5px;width:0%;z-index:999999;background:linear-gradient(90deg,#d4af37,#38bdf8,#10b981);transition:width 240ms cubic-bezier(0.16,1,0.3,1);pointer-events:none;box-shadow:0 0 8px rgba(212,175,55,0.7);';
            document.body.appendChild(bar);
        }
        requestAnimationFrame(function () { bar.style.width = '78%'; });
    }

    document.addEventListener('mouseover', function (e) {
        var a = e.target.closest('a[href^="/"]');
        if (a && a.getAttribute('href') && a.getAttribute('href').indexOf('#') !== 0) {
            prefetchUrl(a.href);
        }
    }, { passive: true });

    document.addEventListener('touchstart', function (e) {
        var a = e.target.closest('a[href^="/"]');
        if (a && a.getAttribute('href') && a.getAttribute('href').indexOf('#') !== 0) {
            prefetchUrl(a.href);
        }
    }, { passive: true });

    document.addEventListener('click', function (e) {
        var a = e.target.closest('a[href^="/"]');
        if (a && !a.target && a.getAttribute('href') && a.getAttribute('href').indexOf('#') !== 0) {
            showFlashBar();
        }
    });
})();

(function () {
    'use strict';
    var commands = [
        { label: 'नई जन्म-कुण्डली बनाएं (Create New Kundli)', k: 'Action', fn: function () { var b = document.querySelector('[onclick*="openNewKundli"], [onclick*="newKundli"], #btnNewKundli'); if (b) b.click(); else window.location.href = '/#kundli-calc'; } },
        { label: 'D-1 लग्न चक्र (Lagna Chart)', k: 'Varga', fn: function () { if (window.VyasDesktop && typeof VyasDesktop.switchVarga === 'function') VyasDesktop.switchVarga('d1'); } },
        { label: 'D-9 नवमांश चक्र (Navamsha)', k: 'Varga', fn: function () { if (window.VyasDesktop && typeof VyasDesktop.switchVarga === 'function') VyasDesktop.switchVarga('d9'); } },
        { label: 'D-10 दशमांश चक्र (Dashamsha)', k: 'Varga', fn: function () { if (window.VyasDesktop && typeof VyasDesktop.switchVarga === 'function') VyasDesktop.switchVarga('d10'); } },
        { label: 'KP पद्धति एवं 1-249 होरारी', k: 'Portal', fn: function () { window.location.href = '/kp-astrology/'; } },
        { label: 'भावात् भावम् (144 सूत्र)', k: 'Portal', fn: function () { window.location.href = '/bhavat-bhavam/'; } },
        { label: 'दैनिक पंचांग एवं मुहूर्त', k: 'Portal', fn: function () { window.location.href = '/panchang/'; } },
        { label: 'विंशोत्तरी दशा चक्र', k: 'Portal', fn: function () { window.location.href = '/dasha/'; } },
        { label: 'अष्टकूट गुण मिलान', k: 'Portal', fn: function () { window.location.href = '/kundli-matching/'; } }
    ];

    function ensureModal() {
        if (document.getElementById('vyasCmdBackdrop')) return;
        var div = document.createElement('div');
        div.id = 'vyasCmdBackdrop';
        div.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.65);backdrop-filter:blur(8px);z-index:99999;display:none;align-items:flex-start;justify-content:center;padding-top:12vh;';
        div.innerHTML = '<div style="width:100%;max-width:520px;margin:0 16px;background:var(--bg-surface,#13151C);border:1px solid rgba(212,175,55,0.35);border-radius:16px;box-shadow:0 24px 64px rgba(0,0,0,0.85);overflow:hidden;">' +
            '<input id="vyasCmdInput" placeholder="कमांड खोजें: D-9, KP, पंचांग, दशा, नई कुण्डली... (Esc से बंद करें)" style="width:100%;padding:14px 18px;background:transparent;border:none;border-bottom:1px solid rgba(255,255,255,0.08);color:var(--text-primary,#f8fafc);font-size:14px;outline:none;">' +
            '<div id="vyasCmdList" style="padding:8px;max-height:320px;overflow-y:auto;"></div>' +
            '</div>';
        div.addEventListener('click', function (e) { if (e.target === div) closeCmd(); });
        document.body.appendChild(div);
        document.getElementById('vyasCmdInput').addEventListener('input', function (e) { renderList(e.target.value); });
    }

    function renderList(q) {
        var listEl = document.getElementById('vyasCmdList');
        if (!listEl) return;
        var ql = (q || '').toLowerCase();
        var html = '';
        commands.forEach(function (c, i) {
            if (c.label.toLowerCase().indexOf(ql) !== -1 || c.k.toLowerCase().indexOf(ql) !== -1) {
                html += '<button data-cmd-idx="' + i + '" style="width:100%;text-align:left;padding:10px 12px;border-radius:10px;border:none;background:transparent;color:var(--text-secondary,#cbd5e1);font-size:13px;cursor:pointer;display:flex;justify-content:space-between;align-items:center;">' +
                    '<span>' + c.label + '</span>' +
                    '<span style="font-size:11px;color:#d4af37;font-family:monospace;">' + c.k + '</span>' +
                    '</button>';
            }
        });
        listEl.innerHTML = html || '<div style="padding:12px;color:#94a3b8;font-size:13px;text-align:center;">कोई कमांड नहीं मिला</div>';
        listEl.querySelectorAll('button[data-cmd-idx]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var idx = parseInt(btn.getAttribute('data-cmd-idx'), 10);
                closeCmd();
                if (commands[idx] && commands[idx].fn) commands[idx].fn();
            });
        });
    }

    function openCmd() {
        ensureModal();
        var bd = document.getElementById('vyasCmdBackdrop');
        bd.style.display = 'flex';
        var inp = document.getElementById('vyasCmdInput');
        inp.value = '';
        renderList('');
        setTimeout(function () { inp.focus(); }, 40);
    }

    function closeCmd() {
        var bd = document.getElementById('vyasCmdBackdrop');
        if (bd) bd.style.display = 'none';
    }

    window.VyasCommandPalette = { open: openCmd, close: closeCmd };

    window.addEventListener('keydown', function (e) {
        if ((e.metaKey || e.ctrlKey) && e.key && e.key.toLowerCase() === 'k') {
            e.preventDefault();
            openCmd();
        } else if (e.key === 'Escape') {
            closeCmd();
        }
    });
})();

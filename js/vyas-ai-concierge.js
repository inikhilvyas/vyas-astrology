/**
 * VYAS AI Concierge v2 — Conversational, Voice-Enabled & Tier-Aware (Free Queue / PRO Priority)
 * Replaces legacy canned/jargon chat interceptors cleanly.
 */
(function (global) {
    'use strict';

    var _voiceEnabled = false;
    var _recog = null;
    var _listening = false;

    function getActiveChart() {
        if (global.VyasDesktop && global.VyasDesktop.activeChartData) return global.VyasDesktop.activeChartData;
        if (global.VyasMobile && global.VyasMobile.activeChartData) return global.VyasMobile.activeChartData;
        if (global.VyasAstronomicalEngine && typeof global.VyasAstronomicalEngine.getActiveKundli === 'function') {
            return global.VyasAstronomicalEngine.getActiveKundli();
        }
        return global.activeChart || null;
    }

    function isProUser() {
        try {
            if (global.VyasDesktop && typeof global.VyasDesktop.isProUser === 'function' && global.VyasDesktop.isProUser()) return true;
            if (localStorage.getItem('vyas_pro_active') === '1' || localStorage.getItem('vyas_is_pro') === '1') return true;
        } catch (e) {}
        return false;
    }

    function getFreeCountKey() {
        var d = new Date();
        return 'vyas_free_chat_' + d.getFullYear() + '_' + (d.getMonth() + 1) + '_' + d.getDate();
    }

    function getFreeCount() {
        try { return parseInt(localStorage.getItem(getFreeCountKey()) || '0', 10) || 0; } catch (e) { return 0; }
    }

    function incFreeCount() {
        try { localStorage.setItem(getFreeCountKey(), String(getFreeCount() + 1)); } catch (e) {}
    }

    function getStorageKey() {
        try {
            var u = (global.VyasDesktop && global.VyasDesktop.googleUser && global.VyasDesktop.googleUser.email)
                ? global.VyasDesktop.googleUser.email.trim().toLowerCase() : 'guest';
            return 'vyas_ai_chat_v2_' + u;
        } catch (e) { return 'vyas_ai_chat_v2_guest'; }
    }

    function loadHistory() {
        try {
            var s = localStorage.getItem(getStorageKey());
            return s ? JSON.parse(s) : [];
        } catch (e) { return []; }
    }

    function saveHistory(arr) {
        try { localStorage.setItem(getStorageKey(), JSON.stringify(arr.slice(-16))); } catch (e) {}
    }

    function speakText(html) {
        if (!_voiceEnabled || !('speechSynthesis' in global)) return;
        try {
            global.speechSynthesis.cancel();
            var txt = String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
            if (!txt) return;
            var utt = new SpeechSynthesisUtterance(txt.slice(0, 360));
            utt.lang = 'hi-IN';
            utt.rate = 1.02;
            global.speechSynthesis.speak(utt);
        } catch (e) {}
    }

    function appendBubble(box, role, html) {
        var div = document.createElement('div');
        div.className = 'chat-bubble ' + role;
        if (role === 'user') {
            div.style.cssText = 'padding:9px 13px; border-radius:12px; font-size:0.84rem; align-self:flex-end; max-width:85%; line-height:1.5;';
            div.textContent = html;
        } else {
            div.style.cssText = 'padding:11px 13px; border-radius:12px; font-size:0.84rem; line-height:1.65;';
            div.innerHTML = html;
        }
        box.appendChild(div);
        box.scrollTop = box.scrollHeight;
        return div;
    }

    function restoreChat() {
        var box = document.getElementById('aiFloatMessages');
        if (!box) return;
        box.innerHTML = '';
        appendBubble(box, 'sage',
            '<b>नमस्ते!</b> मैं आपका <b>VYAS AI</b> सहायक हूँ।<br>' +
            'आप मुझसे सरल भाषा में करियर, व्यापार, धन, विवाह, स्वास्थ्य या आज के दिन के बारे में लिखकर या <b>बोलकर (माइक बटन)</b> पूछ सकते हैं।'
        );
        var hist = loadHistory();
        for (var i = 0; i < hist.length; i++) {
            appendBubble(box, hist[i].role === 'user' ? 'user' : 'sage', hist[i].content);
        }
    }

    function isGreetingOrSmallTalk(q) {
        var s = q.toLowerCase().trim();
        if (/^(hi+|hello+|hey+|namaste|namaskar|pranam|radhe|ram ram|jai shri|good morning|good evening|namashkar|नमस्ते|नमस्कार|प्रणाम|हेलो|हाय|कैसे हो|kaise ho|kya haal|क्या हाल|शुभ प्रभात|सुप्रभात)[\s!?.।]*$/i.test(s)) {
            return 'greeting';
        }
        if (/^(thanks|thank you|shukriya|dhanyawad|ok+|okay|theek hai|thik hai|धन्यवाद|शुक्रिया|ठीक है|अच्छा)[\s!?.।]*$/i.test(s)) {
            return 'thanks';
        }
        return '';
    }

    function detectKpTopic(q) {
        var s = String(q || '').toLowerCase();
        if (/विवाह|शादी|marriage|spouse|love|प्रेम|पत्नी|पति/.test(s)) return 'marriage';
        if (/व्यापार|व्यवसाय|बिजनेस|business|startup|trade/.test(s)) return 'business';
        if (/प्रमोशन|पदोन्नति|promotion|increment|तरक्की/.test(s)) return 'promotion';
        if (/धन|पैसा|वित्त|income|wealth|money|आर्थिक|कर्ज/.test(s)) return 'wealth';
        if (/संतान|बच्चा|child|baby|putra|putri/.test(s)) return 'childbirth';
        if (/शिक्षा|पढ़ाई|study|education|exam|परीक्षा/.test(s)) return 'education';
        if (/घर|मकान|जमीन|प्रॉपर्टी|property|vehicle|वाहन/.test(s)) return 'property';
        if (/विदेश|foreign|abroad|visa/.test(s)) return 'foreign';
        if (/स्वास्थ्य|सेहत|health|रोग|बीमारी/.test(s)) return 'health';
        return 'job';
    }

    function buildCompactChartContext(chart, query) {
        if (!chart || !chart.profile || !chart.profile.dob) return '';
        var p = chart.profile;
        var d = chart.active_dasha || {};
        var dashaStr = d.chain || [d.md, d.ad, d.pd].filter(Boolean).join(' -> ');
        var dashaDates = [
            d.md_end ? ('MD समाप्त:' + d.md_end) : '',
            d.ad_end ? ('AD समाप्त:' + d.ad_end) : '',
            d.pd_end ? ('PD समाप्त:' + d.pd_end) : ''
        ].filter(Boolean).join(', ');

        var moonSign = p.moon_sign || '';
        var moonNak = p.nakshatra || '';
        var plStr = (chart.planet_table || []).slice(0, 9).map(function (pl) {
            var pName = pl.name || pl.p || '';
            if (pName.indexOf('चन्द्र') !== -1) {
                if (!moonSign && (pl.r || pl.sign)) moonSign = pl.r || pl.sign;
                if (!moonNak && pl.n) moonNak = pl.n;
            }
            var dig = pl.s || pl.status || '';
            var nak = pl.n || pl.nakshatra || '';
            var deg = pl.d || '';
            return pName + ': भाव ' + (pl.house || pl.h || '-') +
                ' (' + (pl.sign || pl.r || '-') +
                (deg ? (' ' + deg) : '') +
                (nak ? (', नक्षत्र:' + nak) : '') +
                (dig ? (', स्थिति:' + dig) : '') + ')';
        }).join(' | ');

        // Ashtakavarga SAV (12 houses)
        var savLine = '';
        if (chart.ashtakavarga && Array.isArray(chart.ashtakavarga.sav) && chart.ashtakavarga.sav.length === 12) {
            savLine = '\nSAV(अष्टकवर्ग): ' + chart.ashtakavarga.sav.map(function (v, idx) {
                return 'भ' + (idx + 1) + '=' + v;
            }).join(', ');
        }

        // Top Yogas if present
        var yogaLine = '';
        if (Array.isArray(chart.yogas) && chart.yogas.length > 0) {
            yogaLine = '\nप्रमुख योग: ' + chart.yogas.slice(0, 4).map(function (y) {
                return y.name || y.title || '';
            }).filter(Boolean).join(', ');
        }

        // KP Cuspal Sub-Lord evaluation for the user's question
        var kpLine = '';
        try {
            if (global.VyasKPApex && typeof global.VyasKPApex.evaluateDomain === 'function') {
                var kpKey = detectKpTopic(query);
                var apex = global.VyasKPApex.evaluateDomain(chart, kpKey, 'kp_new');
                if (apex) {
                    kpLine = '\nKP[' + kpKey + ']: कस्प ' + apex.domain.cusp + ' CSL=' + apex.cslHi + ' -> ' + apex.verdictHi;
                }
            }
        } catch (e) {}

        return 'नाम: ' + (p.name || 'जातक') +
            ', लग्न: ' + (p.asc_sign || '-') + (p.asc_dms ? (' (' + p.asc_dms + ')') : '') +
            (moonSign ? (', जन्म राशि: ' + moonSign) : '') +
            (moonNak ? (', जन्म नक्षत्र: ' + moonNak) : '') +
            '\nसक्रिय दशा: ' + dashaStr + (dashaDates ? (' [' + dashaDates + ']') : '') +
            (d.sd ? (' (सूक्ष्म:' + d.sd + (d.pr ? ('/' + d.pr) : '') + ')') : '') +
            kpLine +
            savLine +
            yogaLine +
            '\nग्रह स्थिति: ' + plStr;
    }

    async function fetchOrSynthesizeReply(query, chart, history) {
        var greet = isGreetingOrSmallTalk(query);
        if (greet === 'greeting') {
            var name = (chart && chart.profile && chart.profile.name) ? chart.profile.name : '';
            return 'नमस्ते' + (name ? (' <b>' + name + '</b> जी') : '') + '! बताइए, आज आप अपने जीवन के किस विषय (<b>नौकरी, व्यापार, धन, विवाह या स्वास्थ्य</b>) के बारे में जानना चाहते हैं?';
        }
        if (greet === 'thanks') {
            return 'आपका स्वागत है! जब भी कोई नया प्रश्न हो, बेझिझक पूछिए।';
        }

        if (!chart || !chart.profile || !chart.profile.dob) {
            return 'आपकी कुण्डली अभी लोड नहीं है। कृपया ऊपर <b>"+ नई कुण्डली"</b> पर क्लिक करके जन्म विवरण दर्ज करें — फिर मैं आपके प्रश्न का सटीक उत्तर दे पाऊँगा।';
        }

        var chartSummary = buildCompactChartContext(chart, query);
        var pro = isProUser();
        var sysPrompt = [
            'आप VYAS ASTRA के प्रामाणिक, सरल हिंदी वैदिक ज्योतिष मार्गदर्शक हैं (केवल वैदिक पाराशरी + KP, कोई वेस्टर्न ज्योतिष नहीं)।',
            'यूज़र की कुण्डली: ' + chartSummary,
            'नियम:',
            '1. यूज़र के ठीक उसी प्रश्न का 3 से 5 सरल पंक्तियों में सीधा व स्पष्ट उत्तर दें।',
            '2. उत्तर में केवल ऊपर दिए गए वास्तविक ग्रह, भाव, दशा और KP CSL का ही आधार लें — कोई मनगढ़ंत ग्रह न जोड़ें।',
            '3. स्पष्ट बताएं कि समय कैसा है और अंत में 1 व्यावहारिक या सात्विक सुझाव दें। कोई टेबल या लंबा भाषण न लिखें।'
        ].join('\n');

        try {
            var res = await fetch('/api/ai_chat.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    query: query,
                    systemPrompt: sysPrompt,
                    chatHistory: history.slice(-4),
                    tier: pro ? 'pro' : 'free'
                })
            });
            if (res.ok) {
                var data = await res.json();
                if (data && data.reply && !data.is_fallback && data.reply.indexOf('शुभ ग्रहों का संबल') === -1 && data.reply.indexOf('Classified Astro-Data') === -1) {
                    return data.reply;
                }
            }
        } catch (e) {}

        // Client-side zero-key backup (uses visitor's own IP if server upstream hits rate limit)
        try {
            var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
            var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 9000) : null;
            var pMsgs = [{ role: 'system', content: sysPrompt }]
                .concat(history.slice(-4).map(function (m) {
                    return { role: m.role === 'user' ? 'user' : 'assistant', content: String(m.content || '').replace(/<[^>]+>/g, ' ') };
                }))
                .concat([{ role: 'user', content: query }]);
            var pRes = await fetch('https://text.pollinations.ai/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                signal: ctrl ? ctrl.signal : undefined,
                body: JSON.stringify({ messages: pMsgs, model: 'openai', 'private': true })
            });
            if (timer) clearTimeout(timer);
            if (pRes.ok) {
                var pTxt = (await pRes.text()).trim();
                if (pTxt && pTxt.length > 8 && pTxt.indexOf('Free limit reached') === -1 && pTxt.indexOf('enter.pollinations.ai') === -1) {
                    return pTxt.replace(/\*\*(.*?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
                }
            }
        } catch (e2) {}

        if (global.VyasDaivagyaVision && typeof global.VyasDaivagyaVision.synthesizeHolisticReading === 'function') {
            return global.VyasDaivagyaVision.synthesizeHolisticReading(query, chart);
        }
        return 'अभी सर्वर से जुड़ने में समस्या आ रही है, कृपया कुछ क्षण बाद पुनः प्रयास करें।';
    }

    async function deliverAnswer(box, query, chart, hist, waitMs) {
        var typing = appendBubble(box, 'sage',
            waitMs > 0
                ? '<span style="opacity:0.85;">कतार में प्रतीक्षा... (ट्रैफ़िक अधिक होने के कारण लगभग ' + Math.round(waitMs / 1000) + ' सेकंड लग रहे हैं)</span>'
                : '<span style="opacity:0.85;">विचार किया जा रहा है...</span>'
        );
        if (waitMs > 0) {
            await new Promise(function (r) { setTimeout(r, waitMs); });
        }
        var reply = await fetchOrSynthesizeReply(query, chart, hist);
        if (typing && typing.parentNode) typing.remove();
        appendBubble(box, 'sage', reply);
        speakText(reply);
        hist.push({ role: 'user', content: query });
        hist.push({ role: 'assistant', content: reply });
        saveHistory(hist);
    }

    async function sendMessage(overrideQuery) {
        var inp = document.getElementById('aiFloatInput');
        var q = (overrideQuery !== undefined ? String(overrideQuery) : (inp ? inp.value : '')).trim();
        if (!q) return;
        if (inp && overrideQuery === undefined) inp.value = '';

        var box = document.getElementById('aiFloatMessages');
        if (!box) return;

        appendBubble(box, 'user', q);
        var chart = getActiveChart();
        var hist = loadHistory();

        // Greeting does not consume free quota
        if (isGreetingOrSmallTalk(q)) {
            await deliverAnswer(box, q, chart, hist, 0);
            return;
        }

        var pro = isProUser();
        var count = getFreeCount();
        incFreeCount();

        if (!pro && count >= 3) {
            var noticeId = 'vyasQueueNotice_' + Date.now();
            var html =
                '<div id="' + noticeId + '">' +
                '<b>वेबसाइट पर अभी लोड ज़्यादा है</b><br>' +
                'काफ़ी लोग एक साथ चैट कर रहे हैं, इसलिए मुफ़्त यूज़र्स के जवाब में थोड़ा समय लग रहा है। आप चाहें तो <b>PRO प्लान</b> लेकर बिना इंतज़ार के तुरंत चैट आगे बढ़ा सकते हैं।' +
                '<div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:10px;">' +
                '<button type="button" onclick="if(window.VyasDesktop&&VyasDesktop.openProModal)VyasDesktop.openProModal();" style="background:var(--gold-gradient); color:#111; border:none; border-radius:8px; padding:6px 12px; font-size:0.78rem; font-weight:800; cursor:pointer;">PRO प्लान लें (तुरंत चैट) →</button>' +
                '<button type="button" data-vyas-wait="1" style="background:transparent; color:var(--text-primary); border:1px solid var(--border-gold); border-radius:8px; padding:6px 10px; font-size:0.78rem; font-weight:700; cursor:pointer;">थोड़ा इंतज़ार करें</button>' +
                '</div></div>';
            var card = appendBubble(box, 'sage', html);
            var waitBtn = card.querySelector('[data-vyas-wait="1"]');
            if (waitBtn) {
                waitBtn.addEventListener('click', function () {
                    waitBtn.disabled = true;
                    waitBtn.textContent = 'कतार में...';
                    deliverAnswer(box, q, chart, hist, 5000);
                });
            }
            return;
        }

        await deliverAnswer(box, q, chart, hist, 0);
    }

    function toggleVoiceInput() {
        var SR = global.SpeechRecognition || global.webkitSpeechRecognition;
        var btn = document.getElementById('aiMicBtn');
        var inp = document.getElementById('aiFloatInput');
        if (!SR) {
            alert('आपका ब्राउज़र वॉइस इनपुट सपोर्ट नहीं करता। कृपया Chrome या Edge का उपयोग करें।');
            return;
        }
        if (_listening && _recog) {
            try { _recog.stop(); } catch (e) {}
            _listening = false;
            if (btn) btn.style.background = 'var(--bg-card-alt)';
            return;
        }
        _recog = new SR();
        _recog.lang = 'hi-IN';
        _recog.interimResults = false;
        _recog.maxAlternatives = 1;
        _listening = true;
        if (btn) btn.style.background = '#ef4444';
        if (inp) inp.placeholder = 'बोलिए... सुन रहा हूँ...';
        _recog.onresult = function (ev) {
            var txt = ev.results && ev.results[0] && ev.results[0][0] ? ev.results[0][0].transcript : '';
            _listening = false;
            if (btn) btn.style.background = 'var(--bg-card-alt)';
            if (inp) inp.placeholder = 'लिखें या माइक दबाकर बोलें...';
            if (txt) sendMessage(txt);
        };
        _recog.onerror = function () {
            _listening = false;
            if (btn) btn.style.background = 'var(--bg-card-alt)';
            if (inp) inp.placeholder = 'लिखें या माइक दबाकर बोलें...';
        };
        _recog.onend = function () {
            _listening = false;
            if (btn) btn.style.background = 'var(--bg-card-alt)';
            if (inp) inp.placeholder = 'लिखें या माइक दबाकर बोलें...';
        };
        _recog.start();
    }

    function toggleSpeakReply() {
        _voiceEnabled = !_voiceEnabled;
        var btn = document.getElementById('aiSpeakBtn');
        if (btn) {
            btn.style.borderColor = _voiceEnabled ? 'var(--gold-classic)' : 'var(--border-subtle)';
            btn.style.color = _voiceEnabled ? 'var(--gold-classic)' : 'var(--text-muted)';
            btn.title = _voiceEnabled ? 'आवाज़ बंद करें' : 'जवाब सुनने के लिए चालू करें';
        }
        if (!_voiceEnabled && 'speechSynthesis' in global) {
            try { global.speechSynthesis.cancel(); } catch (e) {}
        }
    }

    function clearChat() {
        try { localStorage.removeItem(getStorageKey()); } catch (e) {}
        restoreChat();
    }

    // Override global handlers cleanly
    global.restoreFloatingAIChat = restoreChat;
    global.clearFloatingAIChat = clearChat;
    global.sendFloatingAI = function () { return sendMessage(); };
    global.askFloatingAI = function (q) { return sendMessage(q); };
    global.VyasAIConcierge = {
        send: sendMessage,
        restore: restoreChat,
        clear: clearChat,
        toggleMic: toggleVoiceInput,
        toggleSpeak: toggleSpeakReply
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', restoreChat);
    } else {
        restoreChat();
    }
})(window);

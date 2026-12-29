/* call.js — 视频通话装饰功能（改版） */
(function () {
    'use strict';
    const KEY_ENABLED = 'callFeatureEnabled';
    const KEY_POS = 'callWindowPos', KEY_SIZE = 'callWindowSize', KEY_PILL_POS = 'callPillPos', BG_LF_KEY = 'callBgImageData';
    const S = { enabled: localStorage.getItem(KEY_ENABLED) !== 'false', active: false, startTime: null, elapsed: 0, timerRAF: null, minimized: false, immersive: false, bgImage: null, pos: JSON.parse(localStorage.getItem(KEY_POS) || 'null'), pillPos: JSON.parse(localStorage.getItem(KEY_PILL_POS) || 'null'), size: JSON.parse(localStorage.getItem(KEY_SIZE) || '{"w":280,"h":440}'), dragOff: null, pillDragOff: null, pillDragged: false, resizeInit: null, incomingTimer: null, connectingTimer: null, randomCallTimer: null, isPartnerCall: false };
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

    function loadBg() { if (window.localforage) localforage.getItem(BG_LF_KEY).then(v => { if (v) { S.bgImage = v; applyBg(); } }).catch(() => {}); }
    function saveBg(d) { if (d && window.localforage) localforage.setItem(BG_LF_KEY, d).catch(() => {}); }

    function injectCSS() {
        if (document.getElementById('call-feature-style')) return;
        const el = document.createElement('style'); el.id = 'call-feature-style';
        el.textContent = `#call-window{position:fixed;z-index:99900;border-radius:22px;display:none;flex-direction:column;box-shadow:0 20px 60px rgba(0,0,0,.5);user-select:none;touch-action:none;min-width:160px;min-height:240px;}#call-window.visible{display:flex;}#call-window-inner{border-radius:22px;overflow:hidden;flex:1;display:flex;flex-direction:column;position:relative;background:#0d1b2a;color:#fff;}#call-window-header{display:flex;justify-content:space-between;padding:12px;cursor:grab;}#call-window-body{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;}#call-mini-pill{position:fixed;bottom:82px;right:16px;z-index:99901;display:none;align-items:center;gap:9px;background:rgba(10,18,38,.92);border-radius:30px;padding:8px 14px;color:#fff;cursor:grab;}#call-mini-pill.visible{display:flex;}#call-incoming-overlay{position:fixed;inset:0;z-index:99990;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.62);}#call-incoming-overlay.visible{display:flex;}`;
        document.head.appendChild(el);
    }

    function injectHTML() {
        if (document.getElementById('call-feature-root')) return;
        const root = document.createElement('div'); root.id = 'call-feature-root';
        root.innerHTML = `<div id="call-incoming-overlay"><div class="call-inc-card" style="background:#222;border-radius:24px;padding:24px;text-align:center;color:#fff;"><div id="call-inc-name">对方</div><div style="margin-top:16px;display:flex;gap:16px;justify-content:center;"><button id="call-inc-reject" class="modal-btn modal-btn-secondary">拒绝</button><button id="call-inc-accept" class="modal-btn modal-btn-primary">接听</button></div></div></div><div id="call-window"><div id="call-window-inner"><div id="call-window-header"><span id="call-timer-display">00:00</span><div><button id="call-minimize-btn" class="modal-btn modal-btn-secondary" style="padding:2px 8px;">-</button></div></div><div id="call-window-body"><div id="call-win-name">通话中</div></div><div style="padding:16px;text-align:center;"><button id="call-hangup-btn" class="modal-btn modal-btn-primary" style="background:#ff5252;">挂断</button></div></div></div><div id="call-mini-pill"><span id="call-mini-name">通话中</span><span id="call-mini-timer">00:00</span><button id="call-mini-hangup" class="modal-btn modal-btn-secondary" style="padding:2px 8px;">×</button></div>`;
        document.body.appendChild(root);
    }

    function injectToolbarBtn() {
        if (document.getElementById('call-toolbar-btn')) return;
        const anchor = document.getElementById('attachment-btn'); if (!anchor) return;
        const btn = document.createElement('button'); btn.id = 'call-toolbar-btn'; btn.title = '视频通话'; btn.className = 'input-btn'; btn.innerHTML = '<i class="fas fa-video"></i>';
        btn.style.display = S.enabled ? '' : 'none';
        btn.addEventListener('click', () => { if (!S.enabled) return; if (S.active) { restoreWindow(); return; } startCall(false); });
        anchor.parentNode.insertBefore(btn, anchor);
    }

    function fmt(ms) { const s = Math.floor(ms / 1000), m = Math.floor(s / 60), h = Math.floor(m / 60); return h > 0 ? `${h}:${String(m % 60).padStart(2,'0')}:${String(s % 60).padStart(2,'0')}` : `${String(m).padStart(2,'0')}:${String(s % 60).padStart(2,'0')}`; }
    const getName = () => window.settings?.partnerName || '对方';

    function tick() { if (!S.active || !S.startTime) return; S.elapsed = Date.now() - S.startTime; const t = fmt(S.elapsed); const a = document.getElementById('call-timer-display'), b = document.getElementById('call-mini-timer'); if (a) a.textContent = t; if (b) b.textContent = t; S.timerRAF = requestAnimationFrame(tick); }
    function applyBg() {}
    function positionWindow() { const win = document.getElementById('call-window'); if (!win) return; win.style.width = S.size.w + 'px'; win.style.height = S.size.h + 'px'; if (S.pos) { win.style.left = clamp(S.pos.x, 0, window.innerWidth - S.size.w) + 'px'; win.style.top = clamp(S.pos.y, 0, window.innerHeight - S.size.h) + 'px'; } else { win.style.right = '20px'; win.style.top = '72px'; } }
    function positionPill() { const pill = document.getElementById('call-mini-pill'); if (!pill || !S.pillPos) return; pill.style.left = clamp(S.pillPos.x, 0, window.innerWidth - 180) + 'px'; pill.style.top = clamp(S.pillPos.y, 0, window.innerHeight - 50) + 'px'; }

    function startCall(isPartner) {
        if (!S.enabled) return;
        S.active = true; S.startTime = null; S.elapsed = 0; S.minimized = false; S.isPartnerCall = !!isPartner;
        const win = document.getElementById('call-window'); if (win) win.classList.add('visible');
        positionWindow();
        document.getElementById('call-win-name').textContent = getName();
        clearTimeout(S.connectingTimer);
        S.connectingTimer = setTimeout(() => { if (!S.active) return; S.startTime = Date.now(); tick(); }, 1500);
    }
    function endCall() {
        if (!S.active) return; const dur = S.elapsed; S.active = false; S.startTime = null; cancelAnimationFrame(S.timerRAF); clearTimeout(S.connectingTimer);
        ['call-window','call-mini-pill','call-incoming-overlay'].forEach(id => document.getElementById(id)?.classList.remove('visible'));
        if (dur > 1500 && typeof showNotification === 'function') showNotification(`通话结束 · ${fmt(dur)}`, 'info', 3000);
    }
    function showIncomingCall() { if (!S.enabled || S.active) return; const ov = document.getElementById('call-incoming-overlay'); if (!ov) return; document.getElementById('call-inc-name').textContent = getName(); ov.classList.add('visible'); }
    function minimizeWindow() { S.minimized = true; document.getElementById('call-window')?.classList.remove('visible'); const pill = document.getElementById('call-mini-pill'); if (pill) { pill.classList.add('visible'); positionPill(); } }
    function restoreWindow() { S.minimized = false; const win = document.getElementById('call-window'); if (win) { positionWindow(); win.classList.add('visible'); } document.getElementById('call-mini-pill')?.classList.remove('visible'); }

    function bindEvents() {
        document.getElementById('call-inc-reject')?.addEventListener('click', () => { document.getElementById('call-incoming-overlay')?.classList.remove('visible'); });
        document.getElementById('call-inc-accept')?.addEventListener('click', () => { document.getElementById('call-incoming-overlay')?.classList.remove('visible'); startCall(true); });
        document.getElementById('call-hangup-btn')?.addEventListener('click', endCall);
        document.getElementById('call-mini-hangup')?.addEventListener('click', e => { e.stopPropagation(); endCall(); });
        document.getElementById('call-minimize-btn')?.addEventListener('click', minimizeWindow);
        document.getElementById('call-mini-pill')?.addEventListener('click', e => { if (!e.target.closest('.call-mini-hangup')) restoreWindow(); });
        document.addEventListener('change', e => {
            if (e.target.id !== 'call-enabled-toggle') return;
            S.enabled = e.target.checked; localStorage.setItem(KEY_ENABLED, S.enabled);
            const btn = document.getElementById('call-toolbar-btn'); if (btn) btn.style.display = S.enabled ? '' : 'none';
            if (!S.enabled && S.active) endCall();
        });
    }

    window.callFeature = { startCall, endCall, showIncomingCall, restoreWindow, minimizeWindow };

    function init() { injectCSS(); injectHTML(); bindEvents(); loadBg(); setTimeout(() => injectToolbarBtn(), 800); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();

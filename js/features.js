/* ===== 戳一戳装饰符号 ===== */
(function() {
    var MY_SYM_KEY   = 'pokeSym_my';
    var PTR_SYM_KEY  = 'pokeSym_partner';
    var MY_CUST_KEY  = 'pokeSym_my_custom';
    var PTR_CUST_KEY = 'pokeSym_partner_custom';

    var PRESETS = [
        { value: 'none',    label: '无装饰',   sym: '' },
        { value: 'star4',   label: '✦ 四角星', sym: '✦' },
        { value: 'star5',   label: '✧ 镂空星', sym: '✧' },
        { value: 'dot',     label: '· 圆点',   sym: '·' },
        { value: 'wave',    label: '～ 波浪',  sym: '～' },
        { value: 'heart',   label: '♡ 爱心',   sym: '♡' },
        { value: 'flower',  label: '✿ 花朵',   sym: '✿' },
        { value: 'sparkle', label: '✨ 闪光',  sym: '✨' },
        { value: 'custom',  label: '自定义…',  sym: null }
    ];

    function _getSym(key, customKey) {
        var v = localStorage.getItem(key) || 'star4';
        if (v === 'custom') return localStorage.getItem(customKey) || '✦';
        var p = PRESETS.find(function(x){ return x.value === v; });
        return p ? p.sym : '✦';
    }

    function _stripEmojiForPoke(text) {
        return String(text || '')
            .replace(/[\u2600-\u27BF\u{1F300}-\u{1FAFF}]/gu, '')
            .replace(/\s+/g, ' ')
            .trim();
    }

    window._formatPokeText = function(text) {
        var sym = _getSym(MY_SYM_KEY, MY_CUST_KEY);
        return sym ? (sym + ' ' + text + ' ' + sym) : text;
    };
    window._formatPartnerPokeText = function(text) {
        var sym = _getSym(PTR_SYM_KEY, PTR_CUST_KEY);
        return sym ? (sym + ' ' + text + ' ' + sym) : text;
    };
    window._sanitizePokeTextForDisplay = _stripEmojiForPoke;

    window._syncPokeDesc = function() {
        var ms = localStorage.getItem(MY_SYM_KEY) || 'star4';
        var ps = localStorage.getItem(PTR_SYM_KEY) || 'star4';
        var ml = (PRESETS.find(function(p){ return p.value === ms; }) || {}).label || ms;
        var pl = (PRESETS.find(function(p){ return p.value === ps; }) || {}).label || ps;
        var d = document.getElementById('poke-symbol-desc');
        if (d) d.textContent = '我: ' + ml + '  /  对方: ' + pl;
    };
    document.addEventListener('DOMContentLoaded', window._syncPokeDesc);
    setTimeout(window._syncPokeDesc, 600);
})();

/* ===== 顶部栏常驻清晰 ===== */
(function() {
    var KEY = 'headerAlwaysClear';
    function _get() { return localStorage.getItem(KEY) === 'true'; }

    function _applyHeader() {
        var en = _get();
        var id = 'header-clear-override';
        var t  = document.getElementById(id);
        if (!t) { t = document.createElement('style'); t.id = id; document.head.appendChild(t); }
        if (en) t.textContent = '.header { opacity: 1 !important; }';
        else t.textContent = '.header { opacity: 0.5 !important; transition: opacity .3s ease !important; } .header:hover { opacity: 1 !important; }';
    }

    function _syncUI() {
        var en  = _get();
        var row = document.getElementById('header-opacity-toggle');
        if (row) row.classList.toggle('active', en);
        var spans = document.querySelectorAll('#header-opacity-toggle .setting-pill-label span');
        if (spans.length) spans[0].textContent = en ? '已开启，始终清晰' : '关闭后悬停才清晰';
    }

    window._toggleHeaderOpacity = function() {
        localStorage.setItem(KEY, String(!_get()));
        _applyHeader(); _syncUI();
        if (typeof showNotification === 'function')
            showNotification(_get() ? '顶部栏已常驻清晰 ✓' : '顶部栏已恢复悬停清晰', 'success', 1800);
    };

    _applyHeader();
    document.addEventListener('DOMContentLoaded', function(){ _applyHeader(); _syncUI(); });
    setTimeout(function(){ _applyHeader(); _syncUI(); }, 800);
})();

/* ===== 后台保活：开启后自动重连，除非手动关闭 ===== */
(function() {
    var KEY = 'keepaliveAudioEnabled';
    var SRC = 'https://storage.linkship.net/shared/audio/0db914b9-a94f-4f58-9759-7e95bf58778c.mp3';
    var _audio = null;
    var _watchdog = null;

    function _get() { return localStorage.getItem(KEY) === 'true'; }

    function _createAudio() {
        if (_audio) return _audio;
        _audio = new Audio(SRC);
        _audio.loop = true;
        _audio.volume = 0.01;
        _audio.preload = 'auto';
        _audio.addEventListener('pause', function(){
            if (_get()) {
                setTimeout(function(){
                    if (_get() && _audio) _audio.play().catch(function(){});
                }, 300);
            }
        });
        _audio.addEventListener('play', function(){ _setUI(true); });
        _audio.addEventListener('pause', function(){ _setUI(false); });
        return _audio;
    }

    function _setUI(playing) {
        var dot  = document.getElementById('keepalive-dot');
        var desc = document.getElementById('keepalive-audio-desc');
        var sw   = document.getElementById('keepalive-audio-switch');
        var row  = document.getElementById('keepalive-bar-row');
        if (sw) sw.classList.toggle('active', _get());
        if (dot) dot.className = 'keepalive-dot' + (playing ? ' alive' : '');
        if (desc) {
            if (!_get()) desc.textContent = '静音循环音频，防止页面被系统挂起';
            else if (playing) desc.textContent = '运行中 · 页面已保活（仅手动关闭会停止）';
            else desc.textContent = '正在重新连接保活…';
        }
        if (row) row.style.display = _get() ? 'flex' : 'none';
        document.querySelectorAll('.keepalive-wave-bar').forEach(function(b){
            b.style.animationPlayState = playing ? 'running' : 'paused';
        });
    }

    function _start() {
        var a = _createAudio();
        var p = a.play();
        if (p && p.then) p.catch(function(){ _setUI(false); });
        if (_watchdog) clearInterval(_watchdog);
        _watchdog = setInterval(function(){
            if (_get() && _audio && _audio.paused) {
                _audio.play().catch(function(){});
            }
        }, 5000);
    }

    function _stop() {
        if (_watchdog) { clearInterval(_watchdog); _watchdog = null; }
        if (_audio) { _audio.pause(); _audio.currentTime = 0; }
        _setUI(false);
    }

    window._toggleKeepaliveAudio = function() {
        var next = !_get();
        localStorage.setItem(KEY, String(next));
        if (next) {
            _start();
            if (typeof showNotification === 'function') showNotification('保活音频已开启（不会自动断）', 'success', 2000);
        } else {
            _stop();
            if (typeof showNotification === 'function') showNotification('保活音频已手动关闭', 'info', 1500);
        }
        _setUI(next && _audio && !_audio.paused);
    };

    document.addEventListener('visibilitychange', function(){
        if (_get() && document.visibilityState === 'visible' && _audio && _audio.paused) {
            _audio.play().catch(function(){});
        }
    });

    document.addEventListener('DOMContentLoaded', function(){
        _setUI(false);
        if (_get()) _start();
    });
    setTimeout(function(){
        if (_get() && (!_audio || _audio.paused)) _start();
    }, 1800);
})();

/* ===== 沉浸式/底部收纳已删除，保留空函数避免旧代码调用报错 ===== */
window.toggleImmersiveMode = function() {};
window._applyCollapseState = function() {};
window._toggleBottomCollapse = function() {};
window.toggleCollapsedExtras = function() {};
window.exitCollapseMode = function() {};

/* ===== 消息搜索（保留，兼容群聊/状态） ===== */
(function() {
    window._runMsgSearch = function() {
        var inp  = document.getElementById('msg-search-input');
        var from = document.getElementById('msg-search-date-from');
        var to   = document.getElementById('msg-search-date-to');
        var out  = document.getElementById('msg-search-results');
        if (!out) return;

        var q  = inp ? inp.value.trim().toLowerCase() : '';
        var fd = from && from.value ? new Date(from.value + 'T00:00:00') : null;
        var td = to   && to.value   ? new Date(to.value   + 'T23:59:59') : null;

        if (!q && !fd && !td) {
            out.innerHTML = '<div style="text-align:center;padding:24px;color:var(--text-secondary);font-size:13px;">输入关键词或选择日期范围</div>';
            return;
        }
        if (typeof messages === 'undefined' || !messages || !messages.length) {
            out.innerHTML = '<div style="text-align:center;padding:24px;color:var(--text-secondary);font-size:13px;">暂无聊天记录</div>';
            return;
        }

        var res = messages.filter(function(m){
            if (m.type === 'system') return false;
            var ts = m.timestamp ? new Date(m.timestamp) : null;
            if (fd && ts && ts < fd) return false;
            if (td && ts && ts > td) return false;
            if (q) return m.text && m.text.toLowerCase().indexOf(q) !== -1;
            return true;
        });

        if (!res.length) {
            out.innerHTML = '<div style="text-align:center;padding:24px;color:var(--text-secondary);font-size:13px;">未找到匹配消息</div>';
            return;
        }

        function esc(s){ return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
        function fmt(ts){
            if(!ts) return '';
            var d = new Date(ts);
            return d.getFullYear()+'/'+(d.getMonth()+1+'').padStart(2,'0')+'/'+(d.getDate()+'').padStart(2,'0')+' '+(d.getHours()+'').padStart(2,'0')+':'+(d.getMinutes()+'').padStart(2,'0');
        }
        function nm(m){ return m.sender==='user'?((typeof settings!=='undefined'&&settings.myName)||'我'):((typeof settings!=='undefined'&&settings.partnerName)||'对方'); }

        var html = '<div style="font-size:12px;color:var(--text-secondary);padding:0 2px 8px;">共 <b style="color:var(--accent-color)">'+res.length+'</b> 条</div>';
        html += res.slice(0,200).map(function(m){
            var isMe = m.sender === 'user';
            var preview = m.text ? (m.text.length > 100 ? m.text.slice(0,100) + '…' : m.text) : (m.image ? '[图片]' : '');
            return '<div style="display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border-radius:12px;background:var(--primary-bg);border:1px solid var(--border-color);margin-bottom:8px;cursor:pointer;" onclick="window._scrollToMsg && window._scrollToMsg(' + m.id + ')">'
                + '<div style="flex:1;min-width:0;">'
                + '<div style="display:flex;justify-content:space-between;gap:8px;">'
                + '<span style="font-size:12px;font-weight:600;color:var(--accent-color);">' + esc(nm(m)) + '</span>'
                + '<span style="font-size:11px;color:var(--text-secondary);">' + fmt(m.timestamp) + '</span>'
                + '</div>'
                + '<div style="font-size:13px;color:var(--text-primary);line-height:1.5;margin-top:3px;">' + esc(preview) + '</div>'
                + '</div></div>';
        }).join('');
        out.innerHTML = html;
    };

    window._scrollToMsg = function(id) {
        var el = document.querySelector('[data-id="' + id + '"]') || document.querySelector('[data-message-id="' + id + '"]');
        if (el) {
            el.scrollIntoView({behavior:'smooth', block:'center'});
            el.style.transition = 'background .3s ease';
            el.style.background = 'rgba(var(--accent-color-rgb),.14)';
            setTimeout(function(){ el.style.background = ''; }, 1800);
            var m = document.getElementById('stats-modal');
            if (m && typeof hideModal === 'function') setTimeout(function(){ hideModal(m); }, 350);
        }
    };
})();

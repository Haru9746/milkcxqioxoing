/* utils.js — 通用工具函数（改版） */

function safeGetItem(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
function safeSetItem(key, value) {
    try { if (typeof value === 'object') value = JSON.stringify(value); localStorage.setItem(key, value); } catch (e) {}
}
function safeRemoveItem(key) { try { localStorage.removeItem(key); } catch (e) {} }

function getRandomItem(arr) { if (!arr || !arr.length) return null; return arr[Math.floor(Math.random() * arr.length)]; }
function normalizeStringStrict(s) { return typeof s === 'string' ? s.trim().toLowerCase().replace(/\s+/g, ' ') : ''; }
function deduplicateContentArray(arr, baseSystemArray = []) {
    const seen = new Set(baseSystemArray.map(normalizeStringStrict));
    const result = []; let removedCount = 0;
    for (const item of arr) {
        const norm = normalizeStringStrict(item);
        if (norm !== '' && !seen.has(norm)) { seen.add(norm); result.push(item); }
        else removedCount++;
    }
    return { result, removedCount };
}

function cropImageToSquare(file, maxSize = 640) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                const minSide = Math.min(img.width, img.height);
                const sx = (img.width - minSide) / 2, sy = (img.height - minSide) / 2;
                const canvas = document.createElement('canvas'); canvas.width = maxSize; canvas.height = maxSize;
                const ctx = canvas.getContext('2d'); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
                ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, maxSize, maxSize);
                resolve(canvas.toDataURL('image/jpeg', 0.95));
            };
            img.onerror = reject; img.src = e.target.result;
        };
        reader.onerror = reject; reader.readAsDataURL(file);
    });
}

function exportDataToMobileOrPC(dataString, fileName) {
    if (navigator.share && navigator.canShare) {
        try {
            const blob = new Blob([dataString], { type: 'application/json' });
            const file = new File([blob], fileName, { type: 'application/json' });
            if (navigator.canShare({ files: [file] })) {
                navigator.share({ files: [file], title: '传讯数据备份', text: '请选择“保存到文件”' }).catch(() => downloadFileFallback(blob, fileName));
                return;
            }
        } catch (e) {}
    }
    downloadFileFallback(new Blob([dataString], { type: 'application/json' }), fileName);
}
function downloadFileFallback(blob, fileName) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = fileName; link.style.display = 'none';
    document.body.appendChild(link); link.click(); document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
}

if (typeof localforage !== 'undefined') {
    localforage.config({ driver: [localforage.INDEXEDDB, localforage.WEBSQL, localforage.LOCALSTORAGE], name: 'ChatApp_V3', version: 1.0, storeName: 'chat_data', description: 'Storage for Chat App V3' });
}

function showNotification(message, type = 'info', duration = 3000) {
    const existing = document.querySelector('.notification'); if (existing) existing.remove();
    const n = document.createElement('div'); n.className = `notification ${type}`;
    const iconMap = { success: 'fa-check-circle', error: 'fa-exclamation-circle', info: 'fa-info-circle', warning: 'fa-exclamation-triangle' };
    n.innerHTML = `<i class="fas ${iconMap[type] || 'fa-info-circle'}"></i><span>${message}</span>`;
    document.body.appendChild(n);
    setTimeout(() => { n.classList.add('hiding'); n.addEventListener('animationend', () => n.remove()); }, duration);
}

let _currentAudioContext = null, _currentAudio = null;
const stopCurrentSound = () => {
    try {
        if (_currentAudio) { _currentAudio.pause(); _currentAudio.currentTime = 0; _currentAudio = null; }
        if (_currentAudioContext) { _currentAudioContext.close(); _currentAudioContext = null; }
    } catch (e) {}
};

const playSound = (type) => {
    if (!settings.soundEnabled) return;
    stopCurrentSound();
    try {
        const category = (() => {
            if (type === 'my_send') return 'my_send';
            if (type === 'partner_message') return 'partner_message';
            if (type === 'my_poke') return 'my_poke';
            if (type === 'partner_poke') return 'partner_poke';
            if (type === 'send') return 'my_send';
            if (type === 'message') return 'partner_message';
            if (type === 'poke') return 'my_poke';
            return null;
        })();
        const customUrlByCategory = (() => {
            if (!category) return '';
            if (category === 'my_send') return settings.mySendCustomSoundUrl || '';
            if (category === 'partner_message') return settings.partnerMessageCustomSoundUrl || '';
            if (category === 'my_poke') return settings.myPokeCustomSoundUrl || '';
            if (category === 'partner_poke') return settings.partnerPokeCustomSoundUrl || '';
            return '';
        })();
        const legacyCustomUrl = (settings.customSoundUrl || '').trim();
        const resolvedCustomUrlBase = (customUrlByCategory && customUrlByCategory.trim()) ? customUrlByCategory.trim() : legacyCustomUrl;
        const presetId = (() => {
            if (!category) return '';
            if (category === 'my_send') return settings.mySendSoundPreset || 'tone_low';
            if (category === 'partner_message') return settings.partnerMessageSoundPreset || 'tone_low';
            if (category === 'my_poke') return settings.myPokeSoundPreset || 'tone_low';
            if (category === 'partner_poke') return settings.partnerPokeSoundPreset || 'tone_low';
            return 'tone_low';
        })();
        if (presetId === 'mute') return;
        const KAKAO_TALK_URL = 'https://image.uglycat.cc/jl5xf9.mp3';
        const resolvedCustomUrl = (presetId === 'kakaotalk') ? KAKAO_TALK_URL : resolvedCustomUrlBase;
        if (resolvedCustomUrl) {
            const audio = new Audio(resolvedCustomUrl);
            audio.volume = Math.min(1, Math.max(0, settings.soundVolume || 0.15));
            _currentAudio = audio;
            audio.play().catch(() => {});
            audio.addEventListener('ended', () => { _currentAudio = null; });
            return;
        }
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        _currentAudioContext = audioContext;
        const gainNode = audioContext.createGain();
        const vol = Math.min(0.55, Math.max(0.01, settings.soundVolume || 0.1));
        const osc1 = audioContext.createOscillator(), osc2 = audioContext.createOscillator();
        osc1.connect(gainNode); osc2.connect(gainNode); gainNode.connect(audioContext.destination);
        const now = audioContext.currentTime;
        gainNode.gain.setValueAtTime(vol, now);
        osc1.type = 'triangle'; osc2.type = 'sine';
        osc1.frequency.setValueAtTime(520, now); osc2.frequency.setValueAtTime(1040, now);
        osc1.frequency.exponentialRampToValueAtTime(520 * 1.06, now + 0.04);
        osc2.frequency.exponentialRampToValueAtTime(1040 * 1.03, now + 0.04);
        osc1.frequency.exponentialRampToValueAtTime(520 * 0.72, now + 0.18);
        osc2.frequency.exponentialRampToValueAtTime(1040 * 0.72, now + 0.18);
        const end = now + 0.18;
        osc1.start(now); osc2.start(now);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, end);
        osc1.stop(end); osc2.stop(end);
    } catch (e) {}
};

const throttledSaveData = () => {
    if (typeof saveTimeout !== 'undefined') clearTimeout(saveTimeout);
    saveTimeout = setTimeout(() => {
        try { const p = saveData(); if (p && typeof p.catch === 'function') p.catch(e => console.error('[throttledSaveData]', e)); } catch (e) {}
    }, 500);
};

/* 字体应用：支持 URL 和本地 dataURL */
async function applyCustomFont(url) {
    if (!url || !url.trim()) {
        document.documentElement.style.removeProperty('--font-family');
        document.documentElement.style.removeProperty('--message-font-family');
        return;
    }
    const fontName = 'UserCustomFont';
    try {
        const font = new FontFace(fontName, `url(${url})`);
        await font.load();
        document.fonts.add(font);
        const fontStack = `"${fontName}", 'Noto Serif SC', serif`;
        document.documentElement.style.setProperty('--font-family', fontStack);
        document.documentElement.style.setProperty('--message-font-family', fontStack);
        if (typeof settings !== 'undefined') settings.messageFontFamily = fontStack;
    } catch (e) { showNotification('字体加载失败，请检查文件或链接是否有效', 'error'); }
}

function applyCustomBubbleCss(cssCode) {
    const styleId = 'user-custom-bubble-style';
    let styleTag = document.getElementById(styleId);
    if (!cssCode || !cssCode.trim()) { if (styleTag) styleTag.remove(); return; }
    if (!styleTag) { styleTag = document.createElement('style'); styleTag.id = styleId; document.head.appendChild(styleTag); }
    styleTag.textContent = cssCode + `
html[data-theme] .message.message-image-bubble-none,
html body .message.message-image-bubble-none { background: transparent !important; border: none !important; box-shadow: none !important; padding: 0 !important; border-radius: 0 !important; }`;
}
function applyGlobalThemeCss(cssCode) {
    const styleId = 'user-custom-global-theme-style';
    let styleTag = document.getElementById(styleId);
    if (!cssCode || !cssCode.trim()) { if (styleTag) styleTag.remove(); return; }
    if (!styleTag) { styleTag = document.createElement('style'); styleTag.id = styleId; document.head.appendChild(styleTag); }
    styleTag.textContent = cssCode;
}

/* ===== 全量导出 / 导入 ===== */
async function exportAllData() {
    try {
        if (typeof ChatBackup !== 'undefined' && ChatBackup.buildBackupPayload && ChatBackup.serializeBackupV4) {
            const payload = await ChatBackup.buildBackupPayload({
                inclMsgs: true, inclSet: true, inclCustom: true, inclAnn: true,
                inclThemes: true, inclDg: true, inclStickers: true
            });
            const jsonString = ChatBackup.serializeBackupV4(payload);
            const dateStr = new Date().toISOString().slice(0, 10);
            const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
            downloadFileFallback(blob, `chatapp-backup-${dateStr}.json`);
            showNotification('已导出 JSON 备份', 'success');
        } else showNotification('备份模块未加载', 'error');
    } catch (e) { showNotification('全量导出失败', 'error'); }
}

async function importAllData(file) {
    if (!file) return;
    if (file.size > 220 * 1024 * 1024) { showNotification('文件过大', 'error'); return; }
    try {
        if (typeof ChatBackup === 'undefined') { showNotification('备份模块未加载', 'error'); return; }
        const data = await ChatBackup.loadBackupFromFile(file);
        const fullLike = ChatBackup.isFullBackupShape ? ChatBackup.isFullBackupShape(data) : (data.type === 'full' || !!data.indexedDB || !!data.localforage);
        if (!fullLike) { if (typeof importChatHistory === 'function') importChatHistory(file); return; }
        if (!confirm('导入全量备份将覆盖对应数据，确定继续吗？')) return;

        const categories = [
            { id: 'chat', label: '聊天记录 / 会话', indexedDBNeedles: ['chatMessages','sessionList','chatSettings','showPartnerNameInChat','envelopeData','pending_envelope'], localStorageNeedles: ['groupChatSettings'] },
            { id: 'replies', label: '回复 / 颜文字 / 拍一拍 / 氛围', indexedDBNeedles: ['customReplies','kaomojiLibrary','customPokes','partnerPokeLibrary','myPokeLibrary','customStatuses','customMottos','customIntros','customEmojis','customReplyGroups','customPokeGroups','customPokeGroupsPartner','customPokeGroupsMy','customStatusGroups'], localStorageNeedles: ['disabledReplyItems','pokeSym_my','pokeSym_partner'] },
            { id: 'stickers', label: '表情库', indexedDBNeedles: ['stickerLibrary','myStickerLibrary'], localStorageNeedles: ['disabledStickerItems'] },
            { id: 'ann', label: '纪念日', indexedDBNeedles: ['anniversaries'], localStorageNeedles: [] },
            { id: 'mood', label: '心晴手账', indexedDBNeedles: ['moodCalendar','customMoodOptions','moodTrash'], localStorageNeedles: [] },
            { id: 'themes', label: '主题 / 外观 / 图库', indexedDBNeedles: ['customThemes','themeSchemes','backgroundGallery','chatBackground','partnerAvatar','myAvatar','partnerPersonas'], localStorageNeedles: [] },
            { id: 'dg', label: '每日公告 / 运势', indexedDBNeedles: [], localStorageNeedles: ['dg_custom_data','dg_status_pool','weekly_fortune','daily_fortune'], localStoragePrefixes: ['customWeather_'] }
        ];

        const selected = await new Promise((resolve) => {
            const overlay = document.createElement('div');
            overlay.style.cssText = 'position:fixed;inset:0;z-index:999999;background:rgba(0,0,0,0.6);backdrop-filter:blur(10px);display:flex;align-items:flex-end;justify-content:center;';
            overlay.innerHTML = `<div style="width:100%;max-width:560px;background:var(--secondary-bg);border-radius:24px 24px 0 0;padding:16px 18px;"><div style="font-size:16px;font-weight:800;margin-bottom:10px;">选择要导入的部分</div><div style="display:flex;flex-direction:column;gap:10px;max-height:60vh;overflow:auto;">${categories.map(c => `<label style="display:flex;justify-content:space-between;padding:12px;border:1.5px solid var(--border-color);border-radius:16px;background:var(--primary-bg);"><span>${c.label}</span><input type="checkbox" data-cat="${c.id}" checked></label>`).join('')}</div><div style="display:flex;gap:10px;margin-top:14px;"><button id="full-imp-cancel" class="modal-btn modal-btn-secondary" style="flex:1;">取消</button><button id="full-imp-confirm" class="modal-btn modal-btn-primary" style="flex:1;">确认恢复</button></div></div>`;
            document.body.appendChild(overlay);
            overlay.addEventListener('click', e => { if (e.target === overlay) { overlay.remove(); resolve(null); } });
            document.getElementById('full-imp-cancel').onclick = () => { overlay.remove(); resolve(null); };
            document.getElementById('full-imp-confirm').onclick = () => { const s = Array.from(overlay.querySelectorAll('input[type=checkbox]:checked')).map(i => i.dataset.cat); overlay.remove(); resolve(s); };
        });
        if (!selected || !selected.length) return;
        showNotification('正在恢复数据…', 'info', 3000);
        await ChatBackup.applyBackupToStorage(data, { selective: true, selectedCategoryIds: selected, categories });
        showNotification('恢复完成，即将刷新页面…', 'success', 2000);
        setTimeout(() => location.reload(), 2200);
    } catch (err) { showNotification('导入失败：' + (err.message || '未知错误'), 'error', 5000); }
}

/* core.js — 核心逻辑（按需求修改版） */

function clearAllAppData() {
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.6);backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;';
    overlay.innerHTML = `
        <div style="background:var(--secondary-bg);border-radius:20px;padding:24px;width:88%;max-width:340px;">
            <div style="text-align:center;margin-bottom:20px;">
                <div style="font-size:16px;font-weight:700;">重置数据</div>
                <div style="font-size:12px;color:var(--text-secondary);">请选择要重置的范围</div>
            </div>
            <div style="display:flex;flex-direction:column;gap:10px;">
                <button id="_reset_current" style="padding:12px;border:1px solid var(--border-color);border-radius:12px;background:var(--primary-bg);color:var(--text-primary);font-size:13px;cursor:pointer;text-align:left;">仅清除当前会话消息</button>
                <button id="_reset_all" style="padding:12px;border:1px solid rgba(255,80,80,0.3);border-radius:12px;background:rgba(255,80,80,0.06);color:#ff5050;font-size:13px;cursor:pointer;text-align:left;">重置所有数据（完全清空）</button>
                <button id="_reset_cancel" style="padding:10px;border:none;background:none;color:var(--text-secondary);font-size:13px;cursor:pointer;">取消</button>
            </div>
        </div>`;
    document.body.appendChild(overlay);
    function closeDialog() { overlay.remove(); }
    overlay.addEventListener('click', e => { if (e.target === overlay) closeDialog(); });
    document.getElementById('_reset_cancel').onclick = closeDialog;

    document.getElementById('_reset_current').onclick = () => {
        closeDialog();
        if (confirm('确定要清除当前会话的所有消息吗？')) {
            messages = [];
            window.messages = messages;
            displayedMessageCount = HISTORY_BATCH_SIZE;
            try { localStorage.removeItem('BACKUP_V1_critical'); } catch(e) {}
            try { localStorage.removeItem('BACKUP_V1_timestamp'); } catch(e) {}
            if (window.localforage && typeof getStorageKey === 'function')
                localforage.setItem(getStorageKey('chatMessages'), []).catch(()=>{});
            renderMessages();
            showNotification('当前会话消息已清除', 'success');
        }
    };

    document.getElementById('_reset_all').onclick = () => {
        closeDialog();
        if (confirm('确定要重置所有数据吗？')) {
            window._skipBackup = true;
            messages = [];
            settings = {};
            localforage.clear().then(() => {
                localStorage.clear();
                setTimeout(() => { window.location.href = window.location.pathname + '?reset=' + Date.now(); }, 2000);
            });
        }
    };
}

function loadMoreHistory() {
    const historyLoader = document.getElementById('history-loader');
    const container = DOMElements && DOMElements.chatContainer;
    const currentOldestMsgIndex = messages.length - displayedMessageCount;
    if (!container || isLoadingHistory || currentOldestMsgIndex <= 0) {
        if (historyLoader && currentOldestMsgIndex <= 0) historyLoader.style.display = 'none';
        return;
    }
    isLoadingHistory = true;
    if (historyLoader) historyLoader.style.display = 'flex';
    setTimeout(() => {
        displayedMessageCount = Math.min(messages.length, displayedMessageCount + HISTORY_BATCH_SIZE);
        renderMessages(true);
        requestAnimationFrame(() => {
            if (historyLoader) historyLoader.style.display = (messages.length > displayedMessageCount) ? 'flex' : 'none';
            isLoadingHistory = false;
        });
    }, 80);
}

function getDefaultSettings() {
    return {
        partnerName: "梦角",
        myName: "我",
        myStatus: "在线",
        partnerStatus: "在线",
        isDarkMode: false,
        colorTheme: "gold",
        soundEnabled: true,
        typingIndicatorEnabled: true,
        readReceiptsEnabled: true,
        replyEnabled: true,
        lastStatusChange: Date.now(),
        nextStatusChange: 1 + Math.random() * 7,
        fontSize: 16,
        bubbleStyle: 'standard',
        messageFontFamily: "'Noto Serif SC', serif",
        messageFontWeight: 400,
        messageLineHeight: 1.5,
        musicPlayerEnabled: false,
        replyDelayMin: 3000,
        replyDelayMax: 7000,
        inChatAvatarEnabled: true,
        inChatAvatarSize: 36,
        inChatAvatarPosition: 'center',
        alwaysShowAvatar: false,
        showPartnerNameInChat: false,
        customFontUrl: "",
        customBubbleCss: "",
        customGlobalCss: "",
        myAvatarFrame: null,
        partnerAvatarFrame: null,
        myAvatarShape: 'circle',
        partnerAvatarShape: 'circle',
        autoSendEnabled: false,
        autoSendInterval: 5,
        allowReadNoReply: false,
        readNoReplyChance: 0.2,
        timeFormat: 'HH:mm',
        customSoundUrl: '',
        mySendSoundPreset: 'tone_low',
        mySendCustomSoundUrl: '',
        partnerMessageSoundPreset: 'tone_low',
        partnerMessageCustomSoundUrl: '',
        myPokeSoundPreset: 'tone_low',
        myPokeCustomSoundUrl: '',
        partnerPokeSoundPreset: 'tone_low',
        partnerPokeCustomSoundUrl: '',
        soundVolume: 0.15,
        emojiMixEnabled: true
    };
}

function renderBackgroundGallery() {
    const list = document.getElementById('background-gallery-list');
    if (!list) return;
    list.innerHTML = '';
    const addBtn = document.createElement('div');
    addBtn.className = 'bg-item bg-add-btn';
    addBtn.innerHTML = '<i class="fas fa-plus"></i><span></span>';
    addBtn.onclick = () => document.getElementById('bg-gallery-input').click();
    list.appendChild(addBtn);

    const currentBg = safeGetItem(getStorageKey('chatBackground'));
    savedBackgrounds.forEach((bg, index) => {
        const item = document.createElement('div');
        const isActive = currentBg === bg.value;
        item.className = 'bg-item ' + (isActive ? 'active' : '');
        item.innerHTML = bg.type === 'image' ? `<img src="${bg.value}" loading="lazy">` : `<div class="bg-color-block" style="background:${bg.value}"></div>`;
        item.onclick = (e) => {
            if (e.target.closest('.bg-delete-btn')) return;
            applyBackground(bg.value);
            safeSetItem(getStorageKey('chatBackground'), bg.value);
            localforage.setItem(getStorageKey('chatBackground'), bg.value);
            renderBackgroundGallery();
            showNotification('背景已切换', 'success');
        };
        if (bg.id.startsWith('user-')) {
            const delBtn = document.createElement('div');
            delBtn.className = 'bg-delete-btn';
            delBtn.innerHTML = '<i class="fas fa-trash"></i>';
            delBtn.onclick = (e) => {
                e.stopPropagation();
                if (confirm('确定删除这张背景图吗？')) {
                    savedBackgrounds.splice(index, 1);
                    saveBackgroundGallery();
                    if (isActive) removeBackground();
                    renderBackgroundGallery();
                }
            };
            item.appendChild(delBtn);
        }
        list.appendChild(item);
    });
}

function saveBackgroundGallery() {
    localforage.setItem(getStorageKey('backgroundGallery'), savedBackgrounds);
}

const applyBackground = (value) => {
    if (!value || typeof value !== 'string') return;
    if (value.startsWith('linear-gradient') || value.startsWith('#') || value.startsWith('rgb')) {
        document.documentElement.style.setProperty('--chat-bg-image', value);
    } else {
        document.documentElement.style.setProperty('--chat-bg-image', value.startsWith('url(') ? value : `url(${value})`);
    }
    document.body.classList.add('with-background');
};

const loadData = async () => {
    try {
        settings = getDefaultSettings();
        const results = await Promise.allSettled([
            localforage.getItem(getStorageKey('chatSettings')),
            localforage.getItem(getStorageKey('chatMessages')),
            localforage.getItem(getStorageKey('backgroundGallery')),
            localforage.getItem(getStorageKey('customReplies')),
            localforage.getItem(getStorageKey('customPokes')),
            localforage.getItem(getStorageKey('customStatuses')),
            localforage.getItem(getStorageKey('customMottos')),
            localforage.getItem(getStorageKey('customIntros')),
            localforage.getItem(getStorageKey('anniversaries')),
            localforage.getItem(getStorageKey('stickerLibrary')),
            localforage.getItem(`${APP_PREFIX}customThemes`),
            localforage.getItem(getStorageKey('chatBackground')),
            localforage.getItem(getStorageKey('partnerAvatar')),
            localforage.getItem(getStorageKey('myAvatar')),
            localforage.getItem(getStorageKey('partnerPersonas')),
            localforage.getItem(getStorageKey('showPartnerNameInChat')),
            localforage.getItem(`${APP_PREFIX}themeSchemes`),
            localforage.getItem(getStorageKey('myStickerLibrary')),
            localforage.getItem(getStorageKey('customReplyGroups')),
            localforage.getItem(getStorageKey('customPokeGroups')),
            localforage.getItem(getStorageKey('customStatusGroups'))
        ]);
        const getVal = (i) => results[i].status === 'fulfilled' ? results[i].value : null;

        const savedSettings = getVal(0), savedMessages = getVal(1), savedBgGallery = getVal(2);
        const savedCustomReplies = getVal(3), savedPokes = getVal(4), savedStatuses = getVal(5);
        const savedMottos = getVal(6), savedIntros = getVal(7), savedAnniversaries = getVal(8);
        const savedStickers = getVal(9), savedCustomThemes = getVal(10), savedChatBg = getVal(11);
        const partnerAvatarSrc = getVal(12), myAvatarSrc = getVal(13), savedPartnerPersonas = getVal(14);
        const savedShowNameConfig = getVal(15), savedThemeSchemes = getVal(16), savedMyStickers = getVal(17);
        const savedReplyGroups = getVal(18), savedPokeGroups = getVal(19), savedStatusGroups = getVal(20);

        if (savedPartnerPersonas) partnerPersonas = savedPartnerPersonas;
        if (savedSettings) Object.assign(settings, savedSettings);

        showPartnerNameInChat = settings.showPartnerNameInChat ?? savedShowNameConfig ?? false;
        document.body.classList.toggle('show-partner-name', showPartnerNameInChat);

        if (settings.customFontUrl) applyCustomFont(settings.customFontUrl);
        if (settings.customBubbleCss) applyCustomBubbleCss(settings.customBubbleCss);
        if (settings.customGlobalCss) applyGlobalThemeCss(settings.customGlobalCss);

        customPokes = savedPokes || [...CONSTANTS.POKE_ACTIONS];
        customStatuses = savedStatuses || [...CONSTANTS.PARTNER_STATUSES];
        customMottos = savedMottos || [...CONSTANTS.HEADER_MOTTOS];
        customIntros = savedIntros || CONSTANTS.WELCOME_ANIMATIONS.map(a => `${a.line1}|${a.line2}`);

        if (savedMessages && Array.isArray(savedMessages)) {
            messages = savedMessages.map(m => ({ ...m, timestamp: new Date(m.timestamp) }));
        } else {
            const backup = _tryRecoverFromBackup();
            if (backup && backup.messages && backup.messages.length) {
                messages = backup.messages.map(m => ({ ...m, timestamp: new Date(m.timestamp) }));
                if (backup.settings) Object.assign(settings, backup.settings);
            } else messages = [];
        }

        savedBackgrounds = savedBgGallery || [{ id: 'preset-1', type: 'color', value: 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)' }];
        if (savedCustomReplies) customReplies = savedCustomReplies;
        if (savedReplyGroups) window.customReplyGroups = savedReplyGroups;
        if (savedPokeGroups) window.customPokeGroups = savedPokeGroups;
        if (savedStatusGroups) window.customStatusGroups = savedStatusGroups;
        if (savedAnniversaries) anniversaries = savedAnniversaries;
        if (savedStickers) stickerLibrary = savedStickers;
        if (savedMyStickers) myStickerLibrary = savedMyStickers;
        if (savedCustomThemes) customThemes = savedCustomThemes;
        if (savedThemeSchemes) themeSchemes = savedThemeSchemes;
        try { const ce = await localforage.getItem(getStorageKey('customEmojis')); if (Array.isArray(ce)) customEmojis = ce; } catch(e) {}

        if (DOMElements && DOMElements.partner && DOMElements.me) {
            updateAvatar(DOMElements.partner.avatar, partnerAvatarSrc);
            updateAvatar(DOMElements.me.avatar, myAvatarSrc);
        }
        if (savedChatBg) applyBackground(savedChatBg);

        try { await initMoodData(); } catch(e) {}
        try { await loadEnvelopeData(); } catch(e) {}

        displayedMessageCount = HISTORY_BATCH_SIZE;
        setTimeout(() => {
            applyAllAvatarFrames();
            manageAutoSendTimer();
            checkEnvelopeStatus();
            updateUI();
            if (settings.customBubbleCss) applyCustomBubbleCss(settings.customBubbleCss);
        }, 100);

    } catch (e) {
        console.error("LoadData error:", e);
        settings = getDefaultSettings();
        messages = [];
        updateUI();
    }
};

const LIBRARY_CONFIG = {
    reply: {
        title: "回复库管理",
        tabs: [
            { id: 'custom', name: '主字卡', mode: 'list' },
            { id: 'kaomoji', name: '颜文字', mode: 'list' },
            { id: 'emojis', name: 'Emoji', mode: 'grid' },
            { id: 'stickers', name: '表情库', mode: 'grid' }
        ]
    },
    atmosphere: {
        title: "氛围感配置",
        tabs: [
            { id: 'pokes_partner', name: '对方拍一拍', mode: 'list' },
            { id: 'pokes_my', name: '我方拍一拍', mode: 'list' },
            { id: 'statuses', name: '对方状态', mode: 'list' },
            { id: 'mottos', name: '顶部格言', mode: 'list' },
            { id: 'intros', name: '开场动画', mode: 'list' }
        ]
    }
};

let currentAnnType = 'anniversary';

window.openMyStickerSettings = function() {
    const picker = document.getElementById('user-sticker-picker');
    if (picker) picker.classList.remove('active');
    if (typeof currentMajorTab !== 'undefined') { currentMajorTab = 'reply'; currentSubTab = 'stickers'; }
    document.querySelectorAll('.sidebar-btn').forEach(b => b.classList.toggle('active', b.dataset.major === 'reply'));
    if (typeof renderReplyLibrary === 'function') renderReplyLibrary();
    const modal = document.getElementById('custom-replies-modal');
    if (modal) showModal(modal);
};

window.switchAnnType = function(type) {
    currentAnnType = type; currentAnniversaryType = type;
    document.querySelectorAll('.ann-type-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.type === type));
    const desc = document.getElementById('ann-type-desc');
    if (desc) desc.textContent = type === 'anniversary' ? '计算从过去某一天到现在已经过了多少天' : '计算从现在到未来某一天还剩下多少天';
};

window.deleteAnniversaryItem = function(id) {
    if (confirm("确定要删除这条记录吗？")) {
        anniversaries = anniversaries.filter(a => a.id !== id);
        throttledSaveData();
        renderAnniversariesList();
        showNotification('已删除', 'success');
        if (typeof playSound === 'function') playSound('anniversary');
    }
};

const _BACKUP_PREFIX = 'BACKUP_V1_';
function _backupCriticalData() { /* 保持轻量，不在这里重写 */ }
function _tryRecoverFromBackup() {
    try {
        const raw = localStorage.getItem(_BACKUP_PREFIX + 'critical');
        return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
}

const saveData = async () => {
    if (!SESSION_ID) return;
    const promises = [
        { key: 'chatSettings', val: () => localforage.setItem(getStorageKey('chatSettings'), settings) },
        { key: 'customReplies', val: () => localforage.setItem(getStorageKey('customReplies'), customReplies) },
        { key: 'customReplyGroups', val: () => localforage.setItem(getStorageKey('customReplyGroups'), window.customReplyGroups || []) },
        { key: 'customPokeGroups', val: () => localforage.setItem(getStorageKey('customPokeGroups'), window.customPokeGroups || []) },
        { key: 'customStatusGroups', val: () => localforage.setItem(getStorageKey('customStatusGroups'), window.customStatusGroups || []) },
        { key: 'customEmojis', val: () => localforage.setItem(getStorageKey('customEmojis'), customEmojis) },
        { key: 'anniversaries', val: () => localforage.setItem(getStorageKey('anniversaries'), anniversaries) },
        { key: 'customPokes', val: () => localforage.setItem(getStorageKey('customPokes'), customPokes) },
        { key: 'customStatuses', val: () => localforage.setItem(getStorageKey('customStatuses'), customStatuses) },
        { key: 'customMottos', val: () => localforage.setItem(getStorageKey('customMottos'), customMottos) },
        { key: 'customIntros', val: () => localforage.setItem(getStorageKey('customIntros'), customIntros) },
        { key: 'stickerLibrary', val: () => localforage.setItem(getStorageKey('stickerLibrary'), stickerLibrary) },
        { key: 'myStickerLibrary', val: () => localforage.setItem(getStorageKey('myStickerLibrary'), myStickerLibrary) },
        { key: 'customThemes', val: () => localforage.setItem(`${APP_PREFIX}customThemes`, customThemes) },
        { key: 'themeSchemes', val: () => localforage.setItem(`${APP_PREFIX}themeSchemes`, themeSchemes) },
        { key: 'chatMessages', val: () => localforage.setItem(getStorageKey('chatMessages'), messages) }
    ];
    const partnerAvatarSrc = DOMElements.partner.avatar.querySelector('img')?.src || null;
    const myAvatarSrc = DOMElements.me.avatar.querySelector('img')?.src || null;
    promises.push({ key: 'partnerAvatar', val: () => partnerAvatarSrc ? localforage.setItem(getStorageKey('partnerAvatar'), partnerAvatarSrc) : localforage.removeItem(getStorageKey('partnerAvatar')) });
    promises.push({ key: 'myAvatar', val: () => myAvatarSrc ? localforage.setItem(getStorageKey('myAvatar'), myAvatarSrc) : localforage.removeItem(getStorageKey('myAvatar')) });
    await Promise.allSettled(promises.map(p => p.val()));
};

function initializeRandomUI() {
    if (customMottos && customMottos.length) {
        document.querySelector('.header-motto').textContent = getRandomItem(customMottos);
    } else document.querySelector('.header-motto').textContent = '';
    const starsContainer = document.getElementById('stars-container');
    if (starsContainer) {
        starsContainer.innerHTML = '';
        for (let i = 0; i < 60; i++) {
            const s = document.createElement('div');
            s.className = 'star';
            s.style.left = Math.random() * 100 + '%';
            s.style.top = Math.random() * 100 + '%';
            s.style.width = s.style.height = (Math.random() * 2 + 0.5) + 'px';
            s.style.animationDuration = (Math.random() * 4 + 2) + 's';
            s.style.animationDelay = (Math.random() * 6) + 's';
            starsContainer.appendChild(s);
        }
    }
    if (customIntros && customIntros.length) {
        const raw = getRandomItem(customIntros);
        const parts = raw.split('|');
        const titleEl = document.getElementById('welcome-title-glitch');
        const subEl = document.getElementById('welcome-subtitle-scramble');
        if (titleEl) titleEl.textContent = parts[0];
        if (subEl) subEl.textContent = parts[1] || '';
    }
}

function manageAutoSendTimer() {
    if (autoSendTimer) clearInterval(autoSendTimer);
    autoSendTimer = null;
    if (settings.autoSendEnabled) {
        autoSendTimer = setInterval(() => { if (!document.body.classList.contains('batch-favorite-mode')) simulateReply(); }, settings.autoSendInterval * 60 * 1000);
    }
}

const updateUI = () => {
    const isCustomTheme = settings.colorTheme.startsWith('custom-');
    if (isCustomTheme) {
        const theme = customThemes.find(t => t.id === settings.colorTheme);
        if (theme) applyTheme(theme.colors);
        else DOMElements.html.setAttribute('data-color-theme', 'gold');
    } else {
        DOMElements.html.setAttribute('data-color-theme', settings.colorTheme);
        applyTheme(null, true);
    }
    DOMElements.html.setAttribute('data-theme', settings.isDarkMode ? 'dark' : 'light');
    DOMElements.themeToggle.innerHTML = settings.isDarkMode ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
    DOMElements.partner.name.textContent = settings.partnerName;
    DOMElements.me.name.textContent = settings.myName;
    DOMElements.partner.status.textContent = settings.partnerStatus || '在线';
    DOMElements.me.statusText.textContent = settings.myStatus;
    if (typeof window.updateDynamicNames === 'function') window.updateDynamicNames();

    document.documentElement.style.setProperty('--font-size', `${settings.fontSize}px`);
    document.documentElement.style.setProperty('--message-font-family', settings.messageFontFamily);
    document.documentElement.style.setProperty('--font-family', settings.messageFontFamily);
    document.documentElement.style.setProperty('--message-font-weight', settings.messageFontWeight);
    document.documentElement.style.setProperty('--message-line-height', settings.messageLineHeight);
    document.documentElement.style.setProperty('--in-chat-avatar-size', `${settings.inChatAvatarSize}px`);

    document.body.classList.toggle('always-show-avatar', !!settings.alwaysShowAvatar);
    document.body.classList.toggle('show-partner-name', !!(settings.showPartnerNameInChat || showPartnerNameInChat));

    document.querySelectorAll('.theme-color-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.theme === settings.colorTheme));
    document.querySelectorAll('[data-bubble-style]').forEach(item => item.classList.toggle('active', item.dataset.bubbleStyle === settings.bubbleStyle));

    renderMessages();
};

const updateAvatar = (element, src) => {
    if (src) element.innerHTML = `<img src="${src}" alt="avatar">`;
    else element.innerHTML = `<i class="fas fa-user"></i>`;
};

const removeBackground = () => {
    document.documentElement.style.removeProperty('--chat-bg-image');
    document.body.classList.remove('with-background');
    localforage.removeItem(getStorageKey('chatBackground'));
    safeRemoveItem(getStorageKey('chatBackground'));
    showNotification('背景图片已移除', 'success');
};

window.scrollToQuotedMessage = function(el) {
    const id = el.getAttribute('data-reply-id');
    if (!id) return;
    const target = document.querySelector(`[data-msg-id="${id}"]`);
    if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        target.classList.add('msg-highlight');
        setTimeout(() => target.classList.remove('msg-highlight'), 1500);
    }
};

function createMessageFragment(msg, prevMsg, nextMsg, lastSenderRef) {
    const fragment = new DocumentFragment();
    const date = new Date(msg.timestamp).toDateString();
    const prevDate = prevMsg ? new Date(prevMsg.timestamp).toDateString() : null;
    if (date !== prevDate) {
        const d = document.createElement('div');
        d.className = 'date-divider';
        d.innerHTML = `<span>${new Date(msg.timestamp).toLocaleDateString('zh-CN')}</span>`;
        fragment.appendChild(d);
        lastSenderRef.current = null;
    }
    if (msg.type === 'system') {
        const s = document.createElement('div');
        s.className = 'system-message';
        s.innerHTML = msg.text;
        fragment.appendChild(s);
        lastSenderRef.current = 'system';
        return fragment;
    }
    const wrapper = document.createElement('div');
    wrapper.className = `message-wrapper ${msg.sender === 'user' ? 'sent' : 'received'}`;
    wrapper.dataset.id = msg.id;
    wrapper.dataset.msgId = msg.id;

    const avatarDiv = document.createElement('div');
    avatarDiv.className = 'message-avatar';
    if (settings.inChatAvatarEnabled) {
        const isSame = msg.sender === lastSenderRef.current;
        if (!settings.alwaysShowAvatar && isSame) avatarDiv.classList.add('hidden');
        else {
            const el = msg.sender === 'user' ? DOMElements.me.avatar : DOMElements.partner.avatar;
            avatarDiv.innerHTML = el.innerHTML;
        }
    } else avatarDiv.style.display = 'none';
    wrapper.appendChild(avatarDiv);

    const contentWrapper = document.createElement('div');
    contentWrapper.className = 'message-content-wrapper';

    let messageHTML = '';
    if (msg.replyTo) {
        const repliedText = msg.replyTo.text || (msg.replyTo.image ? '🖼 图片' : '[消息]');
        messageHTML += `<div class="reply-indicator" data-reply-id="${msg.replyTo.id || ''}" onclick="scrollToQuotedMessage(this)"><span class="reply-indicator-sender">${msg.replyTo.sender === 'user' ? settings.myName : settings.partnerName}</span><span class="reply-indicator-text">${repliedText}</span></div>`;
    }
    const isImageOnly = !msg.text && !!msg.image;
    let content = msg.text ? `<div>${msg.text.replace(/\n/g, '<br>')}</div>` : '';
    if (msg.image) content += `<img src="${msg.image}" class="message-image${isImageOnly ? ' message-image-only' : ''}" style="max-width:100px;border-radius:12px;cursor:pointer;" onclick="viewImage('${msg.image}')">`;
    messageHTML += content;

    const messageDiv = document.createElement('div');
    messageDiv.className = isImageOnly
        ? `message message-${msg.sender === 'user' ? 'sent' : 'received'} message-image-bubble-none`
        : `message message-${msg.sender === 'user' ? 'sent' : 'received'} ${settings.bubbleStyle}`;
    messageDiv.innerHTML = messageHTML;

    const actionsDiv = document.createElement('div');
    actionsDiv.className = 'message-meta-actions';
    actionsDiv.innerHTML = `${settings.replyEnabled ? '<button class="meta-action-btn reply-btn" title="回复"><i class="fas fa-reply"></i></button>' : ''}<button class="meta-action-btn favorite-action-btn ${msg.favorited ? 'favorited' : ''}"><i class="${msg.favorited ? 'fas' : 'far'} fa-star"></i></button><button class="meta-action-btn delete-btn"><i class="fas fa-trash-alt"></i></button>`;

    contentWrapper.append(actionsDiv, messageDiv);
    wrapper.appendChild(contentWrapper);
    fragment.appendChild(wrapper);
    lastSenderRef.current = msg.sender;
    return fragment;
}

function renderMessages(preserveScroll = false) {
    const container = DOMElements.chatContainer;
    const total = messages.length;
    const startIndex = Math.max(0, total - displayedMessageCount);
    const msgsToRender = messages.slice(startIndex);
    const historyLoader = document.getElementById('history-loader');
    if (historyLoader) historyLoader.style.display = startIndex > 0 ? 'flex' : 'none';
    DOMElements.emptyState.style.display = total === 0 ? 'flex' : 'none';
    const oldHeight = container.scrollHeight, oldTop = container.scrollTop;
    container.innerHTML = '';
    const fragment = new DocumentFragment();
    const spacer = document.createElement('div');
    spacer.style.flex = '1';
    fragment.appendChild(spacer);
    let lastSenderRef = { current: null };
    msgsToRender.forEach((msg, i) => {
        const prev = i > 0 ? msgsToRender[i - 1] : (startIndex > 0 ? messages[startIndex - 1] : null);
        const next = i < msgsToRender.length - 1 ? msgsToRender[i + 1] : null;
        fragment.appendChild(createMessageFragment(msg, prev, next, lastSenderRef));
    });
    container.appendChild(fragment);
    if (preserveScroll) container.scrollTop = oldTop + (container.scrollHeight - oldHeight);
    else requestAnimationFrame(() => container.scrollTop = container.scrollHeight);
}

const addMessage = (message) => {
    if (!(message.timestamp instanceof Date)) message.timestamp = new Date(message.timestamp);
    const container = DOMElements.chatContainer;
    const wasEmpty = messages.length === 0;
    const prevMsg = messages.length > 0 ? messages[messages.length - 1] : null;
    messages.push(message);
    if (wasEmpty) DOMElements.emptyState.style.display = 'none';
    let lastSenderRef = { current: prevMsg ? prevMsg.sender : null };
    const fragment = createMessageFragment(message, prevMsg, null, lastSenderRef);
    const spacer = container.querySelector('div[style*="flex: 1"]');
    if (spacer && spacer === container.lastElementChild) spacer.before(fragment);
    else container.appendChild(fragment);
    requestAnimationFrame(() => container.scrollTop = container.scrollHeight);
    throttledSaveData();
};

window._addCallEvent = (icon, label, detail) => {
    addMessage({ id: Date.now() + Math.random(), sender: 'system', text: label + (detail ? ' · ' + detail : ''), timestamp: new Date(), type: 'call-event', callIcon: icon, callDetail: detail });
};

function optimizeImage(file, maxWidth = 800, quality = 0.7) {
    return new Promise((resolve, reject) => {
        if (file.size < 300 * 1024) {
            const r = new FileReader(); r.onload = e => resolve(e.target.result); r.onerror = reject; r.readAsDataURL(file); return;
        }
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
            let { width, height } = img;
            if (width > maxWidth) { height = Math.round(height * maxWidth / width); width = maxWidth; }
            canvas.width = width; canvas.height = height;
            ctx.drawImage(img, 0, 0, width, height);
            resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.onerror = () => {
            const r = new FileReader(); r.onload = e => resolve(e.target.result); r.onerror = reject; r.readAsDataURL(file);
        };
        img.src = URL.createObjectURL(file);
    });
}

window.updateReplyPreview = function() {
    const c = DOMElements.replyPreviewContainer;
    if (!c) return;
    if (!currentReplyTo) { c.innerHTML = ''; c.style.display = 'none'; return; }
    c.style.display = 'flex';
    c.innerHTML = `<div style="display:flex;gap:8px;padding:6px 10px;background:rgba(var(--accent-color-rgb),0.07);border-left:3px solid var(--accent-color);"><div style="flex:1;">回复 ${currentReplyTo.sender === 'user' ? settings.myName : settings.partnerName}：${(currentReplyTo.text || '').slice(0,40)}</div><button onclick="currentReplyTo=null;window.updateReplyPreview();">✕</button></div>`;
};

/* 对方拍一拍：文案改为「我方昵称」拍了拍「对方昵称」 */
window._triggerPartnerPoke = function() {
    const groups = window.customPokeGroups || [];
    const all = customPokes || [];
    const enabled = groups.filter(g => !g.disabled && Array.isArray(g.items) && g.items.length);
    let action = null;
    if (enabled.length) {
        const g = enabled[Math.floor(Math.random() * enabled.length)];
        const pool = g.items.filter(t => all.includes(t));
        if (pool.length) action = pool[Math.floor(Math.random() * pool.length)];
    }
    if (!action && all.length) action = all[Math.floor(Math.random() * all.length)];
    if (!action) return;
    if (window._sanitizePokeTextForDisplay) action = window._sanitizePokeTextForDisplay(action);
    const text = `“${settings.myName}” 拍了拍 “${settings.partnerName}”${action ? '：' + action : ''}`;
    addMessage({ id: Date.now(), text: window._formatPartnerPokeText ? window._formatPartnerPokeText(text) : text, timestamp: new Date(), type: 'system' });
    if (typeof playSound === 'function') playSound('partner_poke');
};

function sendMessage(textOverride = null, type = 'normal') {
    const text = textOverride || DOMElements.messageInput.value.trim();
    const imageFile = DOMElements.imageInput.files[0];
    if (!text && !imageFile && type === 'normal') return;

    if (text && text.startsWith('/') && type === 'normal') {
        const cmd = text.replace(/\s+/g, '').toLowerCase();
        if (cmd === '/测试拍一拍' || cmd === '/testpoke') {
            DOMElements.messageInput.value = '';
            window._triggerPartnerPoke();
            return;
        }
    }

    DOMElements.messageInput.value = '';
    DOMElements.messageInput.style.height = '46px';
    if (imageFile && imageFile.size > MAX_IMAGE_SIZE) { showNotification('图片不能超过5MB', 'error'); DOMElements.imageInput.value = ''; return; }

    const createMessage = (imgSrc = null) => {
        const messageData = { id: Date.now(), sender: 'user', text: text || '', timestamp: new Date(), image: imgSrc, status: 'sent', favorited: false, replyTo: currentReplyTo, type };
        if (type === 'system') messageData.sender = null;
        addMessage(messageData);
        if (type !== 'system') playSound('send');
        currentReplyTo = null; updateReplyPreview();

        if (!isBatchMode && type === 'normal') {
            const delayRange = settings.replyDelayMax - settings.replyDelayMin;
            const randomDelay = settings.replyDelayMin + Math.random() * delayRange;
            const chance = Math.max(0, Math.min(1, Number(settings.readNoReplyChance) || 0));
            const ignore = settings.allowReadNoReply && Math.random() < chance;
            setTimeout(() => {
                messages.forEach(m => { if (m.sender === 'user' && m.status !== 'read') m.status = 'read'; });
                _updateReadReceiptsDOM && _updateReadReceiptsDOM();
                throttledSaveData();
            }, 1500 + Math.random() * 2500);
            if (!ignore) {
                if (settings.typingIndicatorEnabled) showTypingIndicator && showTypingIndicator();
                window._pendingReplyTimer = setTimeout(() => { window._pendingReplyTimer = null; simulateReply(); }, randomDelay);
            }
        }
    };

    if (imageFile) optimizeImage(imageFile).then(createMessage);
    else createMessage();
    DOMElements.imageInput.value = '';
}

/* 批量发送模式已删除 */
function toggleBatchMode() {}
function addToBatch() {}
function updateBatchPreview() {}
function sendBatchMessages() {}

function _updateReadReceiptsDOM() { /* 保留空实现防旧调用 */ }

function positionTypingIndicator() {
    var tiW = document.getElementById('typing-indicator-wrapper');
    var inputArea = document.querySelector('.input-area-wrapper');
    if (tiW && inputArea) tiW.style.bottom = inputArea.offsetHeight + 'px';
}

window.simulateReply = function() {
    function showTypingIndicator() {
        if (!settings.typingIndicatorEnabled) return;
        const tiWrapper = document.getElementById('typing-indicator-wrapper');
        const tiLabel = document.getElementById('typing-indicator-label');
        const tiAvatar = document.getElementById('typing-indicator-avatar');
        if (tiLabel) tiLabel.textContent = (settings.partnerName || '对方') + ' 正在输入';
        if (tiWrapper) { positionTypingIndicator(); tiWrapper.style.display = 'block'; }
        if (tiAvatar) {
            const partnerImg = DOMElements.partner.avatar.querySelector('img');
            tiAvatar.innerHTML = partnerImg ? `<img src="${partnerImg.src}">` : '<i class="fas fa-user"></i>';
        }
    }

    if (partnerPersonas && partnerPersonas.length && Math.random() < 0.3) {
        const nextPersona = partnerPersonas[Math.floor(Math.random() * partnerPersonas.length)];
        settings.partnerName = nextPersona.name;
        DOMElements.partner.name.textContent = nextPersona.name;
        if (nextPersona.avatar) {
            updateAvatar(DOMElements.partner.avatar, nextPersona.avatar);
            localforage.setItem(getStorageKey('partnerAvatar'), nextPersona.avatar);
        }
        throttledSaveData();
    }

    if (Math.random() < 0.03) {
        if (typeof window._triggerPartnerPoke === 'function') window._triggerPartnerPoke();
        return;
    }

    const replyCount = Math.random() < 0.75 ? 1 : (Math.random() < 0.95 ? 2 : 3);
    const disabledItems = new Set(JSON.parse(localStorage.getItem('disabledReplyItems') || '[]'));
    const disabledGroups = new Set();
    (window.customReplyGroups || []).forEach(g => { if (g.disabled && g.items) g.items.forEach(i => disabledGroups.add(i)); });
    const replyPool = (customReplies || []).filter(r => !disabledItems.has(r) && !disabledGroups.has(r)).map(r => String(r).trim()).filter(Boolean);
    if (!replyPool.length) { showNotification('回复库为空', 'info'); return; }

    showTypingIndicator();
    let delay = 0;
    for (let i = 0; i < replyCount; i++) {
        const delayRange = settings.replyDelayMax - settings.replyDelayMin;
        delay += settings.replyDelayMin + Math.random() * delayRange;
        setTimeout(() => {
            const replyText = replyPool[Math.floor(Math.random() * replyPool.length)];
            let finalText = replyText;
            if (customEmojis && customEmojis.length && Math.random() < 0.2) {
                const emoji = customEmojis[Math.floor(Math.random() * customEmojis.length)];
                if (settings.emojiMixEnabled !== false) {
                    finalText = Math.random() < 0.5 ? emoji + ' ' + replyText : replyText + ' ' + emoji;
                }
            }
            addMessage({ id: Date.now() + i, sender: settings.partnerName || '对方', text: finalText, timestamp: new Date(), status: 'received', type: 'normal' });
            if (typeof window._sendPartnerNotification === 'function') window._sendPartnerNotification(settings.partnerName || '对方', finalText);
            playSound('message');
            if (i === replyCount - 1) {
                const tiWrapper = document.getElementById('typing-indicator-wrapper');
                if (tiWrapper) tiWrapper.style.display = 'none';
            }
        }, delay);
    }
};

function showModal(modalElement, focusElement = null) {
    if (!modalElement) return;
    if (modalElement._hideTimeout) { clearTimeout(modalElement._hideTimeout); modalElement._hideTimeout = null; }
    modalElement.style.display = 'flex';
    requestAnimationFrame(() => {
        const content = modalElement.querySelector('.modal-content');
        if (content) { content.style.opacity = '1'; content.style.transform = 'translateY(0) scale(1)'; }
        if (focusElement) setTimeout(() => focusElement.focus(), 100);
    });
}

function hideModal(modalElement) {
    if (!modalElement) return;
    const content = modalElement.querySelector('.modal-content');
    if (content) { content.style.opacity = '0'; content.style.transform = 'translateY(20px) scale(0.95)'; }
    if (modalElement._hideTimeout) clearTimeout(modalElement._hideTimeout);
    modalElement._hideTimeout = setTimeout(() => { modalElement.style.display = 'none'; }, 300);
}

function viewImage(src) {
    const modal = document.createElement('div');
    modal.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.92);display:flex;align-items:center;justify-content:center;';
    modal.innerHTML = `<div style="position:relative"><img src="${src}" style="max-width:95vw;max-height:88vh;object-fit:contain;border-radius:8px;"><button onclick="this.closest('[style*=fixed]').remove()" style="position:fixed;top:16px;right:16px;width:38px;height:38px;border-radius:50%;background:rgba(255,255,255,0.15);color:#fff;border:none;font-size:18px;">×</button></div>`;
    modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
    document.body.appendChild(modal);
}

function exportChatHistory() { /* 保留原导出逻辑即可，或调用原备份函数 */ }
function fallbackExport(dataStr, fileName) {
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = fileName || 'chat-backup.json';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function importChatHistory(file) { /* 保留原导入逻辑 */ }

window._triggerStatusChange = function() {
    const groups = window.customStatusGroups || [];
    const all = customStatuses || [];
    const enabled = groups.filter(g => !g.disabled && Array.isArray(g.items) && g.items.length);
    let newStatus = null;
    if (enabled.length) {
        const g = enabled[Math.floor(Math.random() * enabled.length)];
        const pool = g.items.filter(t => all.includes(t));
        if (pool.length) newStatus = pool[Math.floor(Math.random() * pool.length)];
    }
    if (!newStatus && all.length) newStatus = all[Math.floor(Math.random() * all.length)];
    if (!newStatus) return;
    settings.partnerStatus = newStatus;
    DOMElements.partner.status.textContent = newStatus;
    throttledSaveData();
};

const checkStatusChange = () => {
    if ((Date.now() - settings.lastStatusChange) / 36e5 >= settings.nextStatusChange) window._triggerStatusChange();
};

function getStorageKey(baseKey) {
    if (!SESSION_ID) throw new Error('SESSION_ID 未初始化');
    return `${APP_PREFIX}${SESSION_ID}_${baseKey}`;
}

async function migrateData() {
    const done = await localforage.getItem(APP_PREFIX + 'MIGRATION_V2_DONE');
    if (done) return;
    const keys = Object.keys(localStorage);
    for (const key of keys) {
        if (key.startsWith(APP_PREFIX)) {
            const val = localStorage.getItem(key);
            if (val) {
                let data = val;
                if (val.startsWith('{') || val.startsWith('[')) { try { data = JSON.parse(val); } catch(e) {} }
                await localforage.setItem(key, data);
            }
        }
    }
    await localforage.setItem(APP_PREFIX + 'MIGRATION_V2_DONE', 'true');
}

window.initializeSession = async function() {
    await migrateData();
    const saved = await localforage.getItem(`${APP_PREFIX}sessionList`);
    sessionList = saved || [];
    const hash = window.location.hash.substring(1);
    if (hash && sessionList.some(s => s.id === hash)) SESSION_ID = hash;
    else if (sessionList.length > 0) {
        const lastId = await localforage.getItem(`${APP_PREFIX}lastSessionId`);
        SESSION_ID = lastId && sessionList.some(s => s.id === lastId) ? lastId : sessionList[0].id;
    } else SESSION_ID = await createNewSession(false);
    await localforage.setItem(`${APP_PREFIX}lastSessionId`, SESSION_ID);
};

document.addEventListener('DOMContentLoaded', function() {
    const chatArea = document.querySelector('.main-chat-area');
    const historyLoader = document.getElementById('history-loader');
    if (chatArea && historyLoader && typeof IntersectionObserver !== 'undefined') {
        const observer = new IntersectionObserver((entries) => {
            if (entries[0].isIntersecting && messages.length > displayedMessageCount) loadMoreHistory();
        }, { root: chatArea, rootMargin: '200px 0px 0px 0px', threshold: 0.01 });
        observer.observe(historyLoader);
    }
});

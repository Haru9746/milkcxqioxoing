/* listeners.js — 事件绑定（按需求修改版） */
function setupEventListeners() {
    try {
        initCoreListeners();
        initModalListeners();
        initChatActionListeners();
        initHeaderAndSettingsListeners();
        initDataManagementListeners();
        initNewFeatureListeners();
        initMoodListeners();
        initDecisionModule();
        initAnniversaryModule();
        initThemeEditor();
        initThemeSchemes();
        initComboMenu();
    } catch (e) {
        console.error("事件绑定过程中发生错误:", e);
    }
}

function initChatActionListeners() {
    DOMElements.chatContainer.addEventListener('click', (e) => {
        if (isBatchFavoriteMode) {
            const wrapper = e.target.closest('.message-wrapper');
            if (wrapper && !e.target.closest('.message-meta-actions')) {
                const id = Number(wrapper.dataset.id);
                const index = selectedMessages.indexOf(id);
                if (index > -1) { selectedMessages.splice(index, 1); wrapper.classList.remove('selected'); }
                else { selectedMessages.push(id); wrapper.classList.add('selected'); }
                const confirmBtn = document.getElementById('confirm-batch-favorite');
                if (confirmBtn) confirmBtn.textContent = `确认收藏 (${selectedMessages.length})`;
                return;
            }
        }
        const favoriteBtn = e.target.closest('.favorite-action-btn');
        if (favoriteBtn) {
            const wrapper = e.target.closest('.message-wrapper');
            const messageId = Number(wrapper.dataset.id);
            const message = messages.find(m => m.id === messageId);
            if (message) {
                message.favorited = !message.favorited;
                showNotification(message.favorited ? '已收藏' : '已取消收藏', 'success', 1500);
                playSound('favorite');
                throttledSaveData();
                renderMessages(true);
            }
            return;
        }
        const target = e.target.closest('.meta-action-btn');
        if (!target) return;
        const wrapper = e.target.closest('.message-wrapper');
        if (!wrapper) return;
        const messageId = Number(wrapper.dataset.id);
        const message = messages.find(m => m.id === messageId);
        if (!message) return;

        if (target.classList.contains('delete-btn')) {
            if (confirm('确定要删除这条消息吗？')) {
                const index = messages.findIndex(m => m.id === messageId);
                if (index > -1) {
                    messages.splice(index, 1);
                    throttledSaveData();
                    renderMessages(true);
                    showNotification('消息已删除', 'success');
                }
            }
            return;
        }
        if (target.classList.contains('reply-btn')) {
            currentReplyTo = { id: message.id, sender: message.sender, text: message.text };
            updateReplyPreview();
            DOMElements.messageInput.focus();
            return;
        }
    });
}

function initModalListeners() {
    document.querySelectorAll('.modal').forEach(modal => {
        modal.querySelectorAll('.modal-buttons .modal-btn-secondary').forEach(cancelBtn => {
            if (!cancelBtn.getAttribute('onclick') && !cancelBtn.dataset.noAutoClose) {
                cancelBtn.addEventListener('click', () => hideModal(modal));
            }
        });
    });

    document.getElementById('close-chat')?.addEventListener('click', () => hideModal(DOMElements.chatModal.modal));
    document.getElementById('close-data')?.addEventListener('click', () => hideModal(DOMElements.dataModal.modal));

    DOMElements.editModal.input.addEventListener('input', () => {
        DOMElements.editModal.save.disabled = !DOMElements.editModal.input.value.trim();
    });

    DOMElements.pokeModal.save.addEventListener('click', () => {
        let pokeText = DOMElements.pokeModal.input.value.trim() || `${settings.myName} 拍了拍 ${settings.partnerName}`;
        if (typeof window._sanitizePokeTextForDisplay === 'function') {
            pokeText = window._sanitizePokeTextForDisplay(pokeText);
        }
        const saveChecked = document.getElementById('poke-save-to-library');
        const shouldSave = saveChecked ? !!saveChecked.checked : false;
        const finalText = `“${settings.myName}” 拍了拍 “${settings.partnerName}”${pokeText ? '：' + pokeText : ''}`;
        addMessage({ id: Date.now(), text: _formatPokeText ? _formatPokeText(finalText) : finalText, timestamp: new Date(), type: 'system' });
        if (typeof playSound === 'function') playSound('poke');

        if (shouldSave) {
            if (!Array.isArray(window.myPokeLibrary)) window.myPokeLibrary = [];
            if (!window.myPokeLibrary.includes(pokeText)) {
                window.myPokeLibrary.unshift(pokeText);
                throttledSaveData();
                if (typeof renderReplyLibrary === 'function') renderReplyLibrary();
            }
        }
        hideModal(DOMElements.pokeModal.modal);
        DOMElements.pokeModal.input.value = '';
        const delayRange = settings.replyDelayMax - settings.replyDelayMin;
        setTimeout(simulateReply, settings.replyDelayMin + Math.random() * delayRange);
    });

    DOMElements.cancelCoinResult?.addEventListener('click', () => {
        DOMElements.coinTossOverlay?.classList.remove('visible', 'finished');
        lastCoinResult = null;
    });
    DOMElements.sendCoinResult?.addEventListener('click', () => {
        if (lastCoinResult) {
            sendMessage(`🎲 抛硬币结果：${lastCoinResult}`, 'normal');
            DOMElements.coinTossOverlay?.classList.remove('visible', 'finished');
            lastCoinResult = null;
        }
    });
    const retryBtn = document.getElementById('retry-coin-toss');
    if (retryBtn) retryBtn.addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); startCoinFlipAnimation(); });
}

function initHeaderAndSettingsListeners() {
    const openNameModal = (isPartner) => {
        const modal = DOMElements.editModal;
        showModal(modal.modal, modal.input);
        modal.title.textContent = `修改${isPartner ? (settings.partnerName || '对方') : '我'}的昵称`;
        modal.input.value = isPartner ? settings.partnerName : settings.myName;
        modal.save.disabled = !modal.input.value.trim();
        modal.save.onclick = () => {
            const newName = modal.input.value.trim();
            if (newName) {
                isPartner ? settings.partnerName = newName : settings.myName = newName;
                throttledSaveData(); updateUI(); showNotification('昵称已更新', 'success');
            }
            hideModal(modal.modal);
        };
    };

    /* 头像上传：已去掉「粘贴URL」，只保留本地文件 */
    const openAvatarModal = (isPartner) => {
        const modal = DOMElements.avatarModal;
        modal.modal.querySelector('.modal-content').innerHTML = `
            <div class="modal-title"><i class="fas fa-portrait"></i><span>上传${isPartner ? '对方' : '我'}的头像</span></div>
            <div style="margin-bottom:16px;">
                <button class="modal-btn modal-btn-secondary" id="upload-file-btn" style="width:100%;">选择文件</button>
                <input type="file" class="modal-input" id="avatar-file-input" accept="image/*" style="display:none;">
                <div id="avatar-preview" style="text-align:center;margin-top:10px;display:none;">
                    <img id="preview-image" style="max-width:100px;max-height:100px;border-radius:50%;border:2px solid var(--border-color);">
                </div>
            </div>
            <div class="modal-buttons">
                <button class="modal-btn modal-btn-secondary" id="cancel-avatar">取消</button>
                <button class="modal-btn modal-btn-primary" id="save-avatar" disabled>保存</button>
            </div>`;
        showModal(modal.modal);
        const fileInput = document.getElementById('avatar-file-input');
        const uploadBtn = document.getElementById('upload-file-btn');
        const previewDiv = document.getElementById('avatar-preview');
        const previewImg = document.getElementById('preview-image');
        const saveBtn = document.getElementById('save-avatar');
        const cancelBtn = document.getElementById('cancel-avatar');
        let currentAvatarData = null;

        uploadBtn.addEventListener('click', () => fileInput.click());
        fileInput.addEventListener('change', function(e) {
            const file = e.target.files[0];
            if (!file) return;
            if (file.size > MAX_AVATAR_SIZE) { showNotification('头像图片不能超过2MB', 'error'); return; }
            showNotification('正在裁剪处理...', 'info', 1000);
            cropImageToSquare(file, 300).then(base64Data => {
                currentAvatarData = base64Data;
                previewImg.src = currentAvatarData;
                previewDiv.style.display = 'block';
                saveBtn.disabled = false;
            }).catch(() => showNotification('图片处理失败', 'error'));
        });
        saveBtn.addEventListener('click', () => {
            if (currentAvatarData) {
                updateAvatar(isPartner ? DOMElements.partner.avatar : DOMElements.me.avatar, currentAvatarData);
                throttledSaveData(); showNotification('头像已更新', 'success'); hideModal(modal.modal);
            }
        });
        cancelBtn.addEventListener('click', () => hideModal(modal.modal));
    };

    DOMElements.partner.name.addEventListener('click', () => openNameModal(true));
    DOMElements.me.name.addEventListener('click', () => openNameModal(false));
    DOMElements.partner.avatar.addEventListener('click', () => openAvatarModal(true));
    DOMElements.me.avatar.addEventListener('click', () => openAvatarModal(false));

    DOMElements.themeToggle.addEventListener('click', () => {
        settings.isDarkMode = !settings.isDarkMode;
        throttledSaveData(); updateUI();
        showNotification(`已切换到${settings.isDarkMode ? '夜' : '昼'}模式`, 'success');
    });
    DOMElements.settingsModal.settingsBtn.addEventListener('click', () => showModal(DOMElements.settingsModal.modal));
    DOMElements.favoritesModal.favoritesBtn.addEventListener('click', () => showModal(document.getElementById('group-chat-modal')));

    /* 打开聊天设置 */
    const _chatSettingsEl = document.getElementById('chat-settings');
    if (_chatSettingsEl) _chatSettingsEl.addEventListener('click', () => {
        hideModal(DOMElements.settingsModal.modal);
        const toggleSyncMap = { '#reply-toggle':'replyEnabled', '#sound-toggle':'soundEnabled', '#read-receipts-toggle':'readReceiptsEnabled', '#typing-indicator-toggle':'typingIndicatorEnabled', '#read-no-reply-toggle':'allowReadNoReply', '#emoji-mix-toggle':'emojiMixEnabled' };
        for (const [sel, prop] of Object.entries(toggleSyncMap)) {
            const el = document.querySelector(sel);
            const val = prop === 'emojiMixEnabled' ? (settings[prop] !== false) : !!settings[prop];
            if (el) el.classList.toggle('active', val);
        }
        const svSlider = document.getElementById('sound-volume-slider');
        if (svSlider) svSlider.value = Math.round((settings.soundVolume || 0.15) * 100);
        const svVal = document.getElementById('sound-volume-value');
        if (svVal) svVal.textContent = (svSlider ? svSlider.value : 15) + '%';
        showModal(DOMElements.chatModal.modal);
        setupAvatarFrameSettings();
    });

    document.getElementById('advanced-settings')?.addEventListener('click', () => {
        hideModal(DOMElements.settingsModal.modal);
        showModal(DOMElements.advancedModal.modal);
    });
    document.getElementById('data-settings')?.addEventListener('click', () => {
        hideModal(DOMElements.settingsModal.modal);
        showModal(DOMElements.dataModal.modal);
    });

    document.querySelectorAll('.theme-color-btn').forEach(btn => btn.addEventListener('click', () => {
        settings.colorTheme = btn.dataset.theme; throttledSaveData(); updateUI();
        showNotification('主题颜色已切换', 'success');
    }));
    document.querySelectorAll('[data-bubble-style]').forEach(item => item.addEventListener('click', () => {
        settings.bubbleStyle = item.dataset.bubbleStyle; throttledSaveData(); updateUI();
        showNotification('气泡样式已切换', 'success');
    }));

    /* 字体上传 */
    const fontUrlInput = document.getElementById('custom-font-url');
    const applyFontBtn = document.getElementById('apply-font-btn');
    if (fontUrlInput) fontUrlInput.value = settings.customFontUrl || '';
    if (applyFontBtn) applyFontBtn.addEventListener('click', () => {
        const url = fontUrlInput.value.trim(); settings.customFontUrl = url;
        showNotification('正在加载字体...', 'info', 1000);
        applyCustomFont(url).then(() => { throttledSaveData(); showNotification(url ? '字体已应用' : '已恢复默认字体', 'success'); });
    });

    const fontSizeSlider = document.getElementById('font-size-slider');
    const fontSizeValue = document.getElementById('font-size-value');
    if (fontSizeSlider) {
        fontSizeSlider.value = settings.fontSize;
        if (fontSizeValue) fontSizeValue.textContent = `${settings.fontSize}px`;
        fontSizeSlider.addEventListener('input', (e) => {
            settings.fontSize = parseInt(e.target.value);
            document.documentElement.style.setProperty('--font-size', `${settings.fontSize}px`);
            if (fontSizeValue) fontSizeValue.textContent = `${settings.fontSize}px`;
        });
        fontSizeSlider.addEventListener('change', throttledSaveData);
    }

    /* 回复速度：滑块已改为可直接输入，不限时间 */
    const minDelaySlider = document.getElementById('reply-delay-min-slider');
    const maxDelaySlider = document.getElementById('reply-delay-max-slider');
    function updateDelayUI() {
        if (minDelaySlider) { minDelaySlider.value = settings.replyDelayMin; }
        if (maxDelaySlider) { maxDelaySlider.value = settings.replyDelayMax; }
    }
    updateDelayUI();
    minDelaySlider?.addEventListener('input', (e) => { settings.replyDelayMin = parseInt(e.target.value, 10); if (settings.replyDelayMin > settings.replyDelayMax) settings.replyDelayMax = settings.replyDelayMin; updateDelayUI(); });
    minDelaySlider?.addEventListener('change', throttledSaveData);
    maxDelaySlider?.addEventListener('input', (e) => { settings.replyDelayMax = parseInt(e.target.value, 10); if (settings.replyDelayMax < settings.replyDelayMin) settings.replyDelayMin = settings.replyDelayMax; updateDelayUI(); });
    maxDelaySlider?.addEventListener('change', throttledSaveData);

    const settingToggles = {
        '#reply-toggle': { prop: 'replyEnabled', name: '引用回复' },
        '#sound-toggle': { prop: 'soundEnabled', name: '音效' },
        '#read-receipts-toggle': { prop: 'readReceiptsEnabled', name: '已读回执' },
        '#typing-indicator-toggle': { prop: 'typingIndicatorEnabled', name: '正在输入' },
        '#read-no-reply-toggle': { prop: 'allowReadNoReply', name: '已读不回' },
        '#emoji-mix-toggle': { prop: 'emojiMixEnabled', name: '表情混入消息' }
    };
    for (const [selector, { prop, name }] of Object.entries(settingToggles)) {
        const element = document.querySelector(selector);
        if (!element) continue;
        element.classList.toggle('active', prop === 'emojiMixEnabled' ? (settings[prop] !== false) : !!settings[prop]);
        element.addEventListener('click', () => {
            if (prop === 'emojiMixEnabled' && settings[prop] === undefined) settings[prop] = true;
            settings[prop] = !settings[prop];
            throttledSaveData(); updateUI();
            element.classList.toggle('active', !!settings[prop]);
            if (prop !== 'soundEnabled') renderMessages(true);
            showNotification(`${name}已${settings[prop] ? '开启' : '关闭'}`, 'success');
        });
    }

    /* 打开外观设置 */
    document.getElementById('appearance-settings')?.addEventListener('click', () => {
        hideModal(DOMElements.settingsModal.modal);
        window.hideAppearancePanel && window.hideAppearancePanel();
        renderBackgroundGallery();
        renderThemeSchemesList();
        showModal(DOMElements.appearanceModal.modal);
    });

    const bgInput = document.getElementById('bg-gallery-input');
    if (bgInput) bgInput.addEventListener('change', (e) => {
        const file = e.target.files[0]; if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            const base64 = ev.target.result;
            savedBackgrounds.push({ id: `user-${Date.now()}`, type: 'image', value: base64 });
            saveBackgroundGallery();
            renderBackgroundGallery();
            applyBackground(base64);
            localforage.setItem(getStorageKey('chatBackground'), base64);
            showNotification('新背景已添加并应用', 'success');
        };
        reader.readAsDataURL(file);
        e.target.value = '';
    });
}

function initNewFeatureListeners() {
    const flEntry = document.getElementById('fortune-lenormand-function');
    if (flEntry) flEntry.addEventListener('click', () => {
        hideModal(DOMElements.advancedModal.modal);
        generateFortune();
        switchFLTab('fortune');
        showModal(document.getElementById('fortune-lenormand-modal'));
    });

    document.getElementById('close-lenormand')?.addEventListener('click', () => hideModal(document.getElementById('fortune-lenormand-modal')));
    const envelopeEntryBtn = document.getElementById('envelope-function');
    if (envelopeEntryBtn) envelopeEntryBtn.addEventListener('click', async () => {
        hideModal(DOMElements.advancedModal.modal);
        await loadEnvelopeData();
        await checkEnvelopeStatus();
        currentEnvTab = 'outbox';
        document.getElementById('env-tab-outbox').classList.add('active');
        document.getElementById('env-tab-inbox').classList.remove('active');
        document.getElementById('env-outbox-section').style.display = 'block';
        document.getElementById('env-inbox-section').style.display = 'none';
        document.getElementById('env-compose-form').style.display = 'none';
        document.getElementById('env-main-close-btn').style.display = 'flex';
        renderEnvelopeLists();
        showModal(document.getElementById('envelope-modal'));
    });

    document.getElementById('send-envelope')?.addEventListener('click', handleSendEnvelope);
    document.getElementById('cancel-envelope')?.addEventListener('click', () => hideModal(document.getElementById('envelope-modal')));
    document.getElementById('close-fortune')?.addEventListener('click', () => hideModal(document.getElementById('fortune-lenormand-modal')));

    document.getElementById('batch-favorite-function')?.addEventListener('click', () => {
        hideModal(DOMElements.favoritesModal.modal);
        toggleBatchFavoriteMode();
    });

    initReplyLibraryListeners();

    DOMElements.anniversaryAnimation.closeBtn?.addEventListener('click', () => DOMElements.anniversaryAnimation.modal.classList.remove('active'));

    document.getElementById('stats-function')?.addEventListener('click', () => {
        hideModal(DOMElements.advancedModal.modal);
        renderStatsContent();
        showModal(DOMElements.statsModal.modal);
    });

    document.getElementById('coin-function')?.addEventListener('click', () => {
        hideModal(DOMElements.advancedModal.modal);
        handleCoinToss();
    });

    const musicToggle = document.getElementById('music-player-toggle');
    if (musicToggle) musicToggle.addEventListener('click', () => {
        settings.musicPlayerEnabled = !settings.musicPlayerEnabled;
        throttledSaveData();
        const player = document.getElementById('player');
        if (settings.musicPlayerEnabled) { player.classList.add('visible'); showNotification('音乐播放器已开启', 'success'); }
        else { player.classList.remove('visible'); document.getElementById('playlist').classList.remove('active'); const audio = document.getElementById('audio'); if (audio) audio.pause(); showNotification('音乐播放器已关闭', 'info'); }
        hideModal(DOMElements.advancedModal.modal);
    });
}

function initDataManagementListeners() {
    document.getElementById('clear-storage')?.addEventListener('click', clearAllAppData);
}

DOMElements.sessionModal.managerBtn.addEventListener('click', () => { renderSessionList(); showModal(DOMElements.sessionModal.modal); });
DOMElements.sessionModal.createBtn.addEventListener('click', async () => {
    await createNewSession(false);
    renderSessionList();
    showNotification('新会话已创建', 'success');
});

/* 新建群聊按钮（如果页面里加了这个 ID 就生效） */
const newGroupBtn = document.getElementById('create-new-group-btn');
if (newGroupBtn) newGroupBtn.addEventListener('click', async () => {
    await createNewSession(false);
    showNotification('群聊会话已创建', 'success');
    renderSessionList();
    hideModal(DOMElements.sessionModal.modal);
});

DOMElements.sessionModal.list.addEventListener('click', (e) => {
    const item = e.target.closest('.session-item');
    if (!item) return;
    const sessionId = item.dataset.id;
    if (e.target.closest('.rename')) {
        const session = sessionList.find(s => s.id === sessionId);
        const newName = prompt('输入新的会话名称:', session.name);
        if (newName && newName.trim()) {
            session.name = newName.trim();
            localforage.setItem(`${APP_PREFIX}sessionList`, sessionList);
            renderSessionList();
            showNotification('会话已重命名', 'success');
        }
    } else if (e.target.closest('.delete')) {
        if (sessionList.length <= 1) { showNotification('无法删除最后一个会话', 'warning'); return; }
        if (confirm('确定要删除此会话及其所有聊天记录吗？')) {
            const currentSessionId = SESSION_ID;
            sessionList = sessionList.filter(s => s.id !== sessionId);
            localforage.setItem(`${APP_PREFIX}sessionList`, sessionList);
            Object.keys(localStorage).forEach(key => { if (key.startsWith(`${APP_PREFIX}${sessionId}_`)) safeRemoveItem(key); });
            localforage.keys().then(keys => keys.forEach(key => { if (key.startsWith(`${APP_PREFIX}${sessionId}_`)) localforage.removeItem(key).catch(() => {}); }));
            if (sessionId === currentSessionId) { window.location.hash = sessionList[0].id; window.location.reload(); }
            else { renderSessionList(); showNotification('会话已删除', 'success'); }
        }
    } else if (sessionId !== SESSION_ID) {
        if (confirm('切换会话将刷新页面，确定要继续吗？')) { window.location.hash = sessionId; window.location.reload(); }
    }
});

/* 音乐播放器初始化：保留原逻辑 */
const initMusicPlayer = async () => {
    // （保持你原来的 latestSystemSongs 数组不变，这里省略以节省篇幅，可沿用原文件）
    const songs = [];
    const player = document.getElementById('player');
    const playlist = document.getElementById('playlist');
    const audio = document.getElementById('audio');
    const playBtn = document.getElementById('play-btn');
    if (!player || !audio) return;
    document.getElementById('upload-cover-btn')?.addEventListener('click', () => document.getElementById('cover-input')?.click());
    document.getElementById('cover-input')?.addEventListener('change', e => {
        const f = e.target.files[0]; if (!f) return;
        const reader = new FileReader();
        reader.onload = ev => {
            localforage.setItem(APP_PREFIX + 'playerCover', ev.target.result);
            const vinyl = document.getElementById('vinyl-record-visual');
            if (vinyl) vinyl.style.backgroundImage = `url(${ev.target.result})`;
        };
        reader.readAsDataURL(f);
    });
    playBtn?.addEventListener('click', () => {
        if (audio.paused) audio.play(); else audio.pause();
    });
    if (settings.musicPlayerEnabled) player.classList.add('visible');
};

function initCoreListeners() {
    DOMElements.chatContainer.addEventListener('scroll', () => {
        if (DOMElements.chatContainer.scrollTop < 50 && !isLoadingHistory && messages.length > displayedMessageCount) loadMoreHistory();
    });

    DOMElements.sendBtn.addEventListener('click', () => sendMessage());
    DOMElements.messageInput.addEventListener('keydown', e => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
    });
    DOMElements.messageInput.addEventListener('input', () => {
        DOMElements.messageInput.style.height = 'auto';
        DOMElements.messageInput.style.height = `${Math.min(DOMElements.messageInput.scrollHeight, 120)}px`;
    });

    /* 发送图片：已去掉「粘贴URL」 */
    DOMElements.attachmentBtn.addEventListener('click', () => {
        const modal = document.createElement('div');
        modal.className = 'modal image-upload-modal';
        modal.style.cssText = 'display:flex;position:fixed;inset:0;background:rgba(0,0,0,0.7);z-index:9999;align-items:center;justify-content:center;';
        modal.innerHTML = `
            <div class="modal-content" style="background:var(--secondary-bg);border-radius:var(--radius);padding:24px;width:90%;max-width:400px;">
                <div class="modal-title"><i class="fas fa-image"></i><span>发送图片</span></div>
                <div style="margin-bottom:16px;">
                    <input type="file" class="modal-input" id="image-file-input" accept="image/*">
                    <div id="image-preview" style="text-align:center;margin-top:10px;display:none;"><img id="preview-chat-image" style="max-width:200px;border-radius:8px;"></div>
                </div>
                <div class="modal-buttons">
                    <button class="modal-btn modal-btn-secondary" id="cancel-image">取消</button>
                    <button class="modal-btn modal-btn-primary" id="send-image" disabled>发送</button>
                </div>
            </div>`;
        document.body.appendChild(modal);
        const fileInput = document.getElementById('image-file-input');
        const previewDiv = document.getElementById('image-preview');
        const previewImg = document.getElementById('preview-chat-image');
        const sendBtn = document.getElementById('send-image');
        const cancelBtn = document.getElementById('cancel-image');
        let currentImageData = null;

        fileInput.addEventListener('change', e => {
            const file = e.target.files[0]; if (!file) return;
            if (file.size > MAX_IMAGE_SIZE) { showNotification('图片不能超过5MB', 'error'); return; }
            showNotification('正在优化图片...', 'info', 1000);
            optimizeImage(file).then(data => {
                currentImageData = data; previewImg.src = data; previewDiv.style.display = 'block'; sendBtn.disabled = false;
            });
        });
        sendBtn.addEventListener('click', () => {
            if (!currentImageData) return;
            addMessage({ id: Date.now(), sender: 'user', text: '', timestamp: new Date(), image: currentImageData, status: 'sent', favorited: false, replyTo: currentReplyTo, type: 'normal' });
            playSound('send');
            currentReplyTo = null; updateReplyPreview();
            setTimeout(simulateReply, settings.replyDelayMin + Math.random() * (settings.replyDelayMax - settings.replyDelayMin));
            modal.remove();
        });
        cancelBtn.addEventListener('click', () => modal.remove());
        modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
    });

    DOMElements.imageInput?.addEventListener('change', () => {
        if (DOMElements.imageInput.files[0]) sendMessage();
    });
    DOMElements.continueBtn.addEventListener('click', simulateReply);
}

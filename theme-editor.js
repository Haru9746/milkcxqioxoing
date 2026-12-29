/* theme-editor.js — 主题编辑器与方案管理（改版） */

function applyAvatarShapeToDOM(type, shape) {
    const SHAPES = ['circle', 'square'];
    const avatarContainer = type === 'my' ? DOMElements.me.avatarContainer : DOMElements.partner.avatarContainer;
    if (!avatarContainer) return;
    SHAPES.forEach(s => avatarContainer.classList.remove('avatar-shape-' + s));
    if (shape && shape !== 'none') avatarContainer.classList.add('avatar-shape-' + shape);
    document.querySelectorAll('.message-wrapper').forEach(wrapper => {
        const isUser = wrapper.classList.contains('sent');
        if ((type === 'my' && isUser) || (type === 'partner' && !isUser)) {
            const avatarDiv = wrapper.querySelector('.message-avatar');
            if (avatarDiv) { SHAPES.forEach(s => avatarDiv.classList.remove('shape-' + s)); if (shape && shape !== 'none') avatarDiv.classList.add('shape-' + shape); }
        }
    });
}

function setupAppearancePanelFrameSettings() {
    const setupFor = (type) => {
        const suffix = '-2';
        const preview = document.getElementById(`${type}-frame-preview${suffix}`);
        const uploadBtn = document.getElementById(`${type}-frame-upload-btn${suffix}`);
        const removeBtn = document.getElementById(`${type}-frame-remove-btn${suffix}`);
        const fileInput = document.getElementById(`${type}-frame-file-input${suffix}`);
        const sizeSlider = document.getElementById(`${type}-frame-size${suffix}`);
        const sizeValue = document.getElementById(`${type}-frame-size-value${suffix}`);
        const xSlider = document.getElementById(`${type}-frame-offset-x${suffix}`);
        const xValue = document.getElementById(`${type}-frame-offset-x-value${suffix}`);
        const ySlider = document.getElementById(`${type}-frame-offset-y${suffix}`);
        const yValue = document.getElementById(`${type}-frame-offset-y-value${suffix}`);
        if (!preview || !uploadBtn) return;
        const settingsKey = type === 'my' ? 'myAvatarFrame' : 'partnerAvatarFrame';
        const avatarContainer = type === 'my' ? DOMElements.me.avatarContainer : DOMElements.partner.avatarContainer;
        const avatarElement = type === 'my' ? DOMElements.me.avatar : DOMElements.partner.avatar;
        const updatePreview2 = () => {
            let avatarContent = avatarElement.innerHTML;
            const tempDiv = document.createElement('div'); tempDiv.innerHTML = avatarContent;
            const img = tempDiv.querySelector('img');
            if (img) avatarContent = `<img src="${img.src}" alt="preview">`;
            const frameSettings = settings[settingsKey];
            let frameHtml = '';
            if (frameSettings && frameSettings.src) {
                const size = frameSettings.size || 100, ox = frameSettings.offsetX || 0, oy = frameSettings.offsetY || 0;
                frameHtml = `<img src="${frameSettings.src}" class="preview-frame" style="width:${size}%;height:${size}%;transform:translate(calc(-50% + ${ox}px),calc(-50% + ${oy}px));">`;
            }
            preview.innerHTML = `<div class="preview-bg-layer">${avatarContent}</div>${frameHtml}`;
        };
        const updateControls2 = () => {
            const frame = settings[settingsKey];
            if (sizeSlider) { sizeSlider.value = frame?.size || 100; if (sizeValue) sizeValue.textContent = `${sizeSlider.value}%`; }
            if (xSlider) { xSlider.value = frame?.offsetX || 0; if (xValue) xValue.textContent = `${xSlider.value}px`; }
            if (ySlider) { ySlider.value = frame?.offsetY || 0; if (yValue) yValue.textContent = `${ySlider.value}px`; }
            updatePreview2();
        };
        uploadBtn.addEventListener('click', () => fileInput && fileInput.click());
        if (fileInput) fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0]; if (!file) return;
            if (file.size > 1024 * 1024) { showNotification('图片大小不能超过1MB', 'error'); return; }
            const reader = new FileReader();
            reader.onload = (ev) => {
                if (!settings[settingsKey]) settings[settingsKey] = { size: 100, offsetX: 0, offsetY: 0 };
                settings[settingsKey].src = ev.target.result;
                applyAvatarFrame(avatarContainer, settings[settingsKey]);
                updateControls2(); throttledSaveData();
            };
            reader.readAsDataURL(file);
        });
        if (removeBtn) removeBtn.addEventListener('click', () => { settings[settingsKey] = null; applyAvatarFrame(avatarContainer, null); updateControls2(); throttledSaveData(); });
        [sizeSlider, xSlider, ySlider].forEach(s => {
            if (!s) return;
            s.addEventListener('input', () => {
                if (!settings[settingsKey]) return;
                settings[settingsKey].size = parseInt(sizeSlider.value);
                settings[settingsKey].offsetX = parseInt(xSlider.value);
                settings[settingsKey].offsetY = parseInt(ySlider.value);
                applyAvatarFrame(avatarContainer, settings[settingsKey]);
                updateControls2(); renderMessages(true);
            });
            s.addEventListener('change', throttledSaveData);
        });
        updateControls2();
    };
    setupFor('my'); setupFor('partner');
}

const themeColorMappings = {
    '--primary-bg': '主背景（聊天底色）',
    '--secondary-bg': '卡片 / 弹窗背景',
    '--header-bg': '顶栏背景色',
    '--input-area-bg': '输入框区域背景',
    '--text-primary': '主要文字颜色',
    '--text-secondary': '次要文字 / 说明文字',
    '--border-color': '边框 / 分割线颜色',
    '--accent-color': '强调色（全局图标/高亮/链接）',
    '--accent-color-dark': '强调色深色变体',
    '--message-sent-bg': '【我方气泡】背景色',
    '--message-sent-text': '【我方气泡】文字 & 图标色',
    '--message-received-bg': '【对方气泡】背景色',
    '--message-received-text': '【对方气泡】文字色',
    '--toolbar-btn-bg': '工具栏按钮背景',
    '--toolbar-btn-color': '工具栏按钮图标色',
    '--send-btn-bg': '发送按钮 背景色',
    '--send-btn-icon-color': '发送按钮 图标色',
    '--favorite-color': '收藏星标颜色',
    '--timestamp-color': '时间戳颜色'
};
const themeExtraMappings = {
    '--radius': { label: '圆角半径', type: 'range', min: 0, max: 32, unit: 'px', default: '16px' },
    '--message-font-weight': { label: '消息粗细', type: 'select', options: ['300','400','500','600','700'], default: '400' },
    '--message-line-height': { label: '消息行高', type: 'range', min: 1.0, max: 2.5, step: 0.05, unit: '', default: '1.5' }
};

function initThemeEditor() {
    const openEditorBtn = document.getElementById('open-theme-editor');
    if (openEditorBtn) {
        const newBtn = openEditorBtn.cloneNode(true); openEditorBtn.parentNode.replaceChild(newBtn, openEditorBtn);
        newBtn.addEventListener('click', (e) => {
            e.preventDefault(); e.stopPropagation();
            const appearanceModal = document.getElementById('appearance-modal'), editorModal = document.getElementById('theme-editor-modal');
            if (appearanceModal) hideModal(appearanceModal);
            populateThemeEditor(); populateThemeSelector();
            if (editorModal) showModal(editorModal);
        });
    }
    document.getElementById('close-theme-editor')?.addEventListener('click', () => { updateUI(); hideModal(document.getElementById('theme-editor-modal')); });
    document.getElementById('reset-theme-editor')?.addEventListener('click', () => {
        if (!confirm('重置自定义颜色？')) return;
        settings.customThemeColors = {};
        Object.keys(Object.assign({}, themeColorMappings, themeExtraMappings)).forEach(v => document.documentElement.style.removeProperty(v));
        updateUI(); populateThemeEditor();
        showNotification('已重置为当前主题默认色彩', 'success');
    });
    document.getElementById('apply-close-theme-editor')?.addEventListener('click', () => {
        const root = document.documentElement, customColors = {};
        for (const v of Object.keys(themeColorMappings)) { const val = root.style.getPropertyValue(v); if (val) customColors[v] = val.trim(); }
        for (const v of Object.keys(themeExtraMappings)) { const val = root.style.getPropertyValue(v); if (val) customColors[v] = val.trim(); }
        if (customColors['--accent-color']) {
            const hex = customColors['--accent-color'].replace('#','');
            if (/^[0-9a-fA-F]{6}$/.test(hex)) customColors['--accent-color-rgb'] = `${parseInt(hex.slice(0,2),16)},${parseInt(hex.slice(2,4),16)},${parseInt(hex.slice(4,6),16)}`;
        }
        settings.customThemeColors = customColors;
        throttledSaveData(); updateUI();
        if (settings.customBubbleCss) { try { applyCustomBubbleCss(settings.customBubbleCss); } catch(e) {} }
        hideModal(document.getElementById('theme-editor-modal'));
        showNotification('主题已应用 ✓', 'success');
    });
    document.getElementById('save-theme-preset-btn')?.addEventListener('click', saveCurrentThemeAsPreset);
    document.getElementById('overwrite-theme-preset-btn')?.addEventListener('click', () => {
        const selectedId = document.getElementById('theme-preset-selector')?.value;
        if (!selectedId || !selectedId.startsWith('custom-')) { showNotification('请先选择一个自定义方案再覆盖', 'warning'); return; }
        const theme = customThemes.find(t => t.id === selectedId); if (!theme) return;
        if (!confirm(`确定覆盖「${theme.name}」吗？`)) return;
        const root = document.documentElement; theme.colors = {};
        Object.keys(themeColorMappings).forEach(v => { const val = root.style.getPropertyValue(v); if (val) theme.colors[v] = val.trim(); });
        Object.keys(themeExtraMappings).forEach(v => { const val = root.style.getPropertyValue(v); if (val) theme.colors[v] = val.trim(); });
        saveCustomThemes(); showNotification(`已覆盖「${theme.name}」`, 'success');
    });
    document.getElementById('rename-theme-preset-btn')?.addEventListener('click', () => {
        const selectedId = document.getElementById('theme-preset-selector')?.value;
        if (!selectedId || !selectedId.startsWith('custom-')) { showNotification('请选择自定义方案', 'warning'); return; }
        const theme = customThemes.find(t => t.id === selectedId); if (!theme) return;
        const newName = prompt('输入新名称：', theme.name);
        if (!newName || !newName.trim()) return;
        theme.name = newName.trim(); saveCustomThemes(); populateThemeSelector();
        showNotification('已重命名', 'success');
    });
    document.getElementById('delete-theme-preset-btn')?.addEventListener('click', deleteCurrentPreset);
    const selector = document.getElementById('theme-preset-selector');
    if (selector) selector.onchange = (e) => {
        const v = e.target.value;
        const owBtn = document.getElementById('overwrite-theme-preset-btn');
        if (owBtn) owBtn.style.display = v.startsWith('custom-') ? '' : 'none';
        if (v === 'current-editing') return;
        if (v.startsWith('custom-')) {
            const theme = customThemes.find(t => t.id === v);
            if (theme) { settings.colorTheme = theme.id; applyTheme(theme.colors); populateThemeEditor(theme.colors); throttledSaveData(); }
        }
    };
}

function resolveColorVar(rawVal, rootStyle) {
    if (!rawVal) return '';
    let val = rawVal.trim();
    if (val.startsWith('var(')) {
        const inner = val.match(/^var\(\s*(--[\w-]+)/);
        if (inner) { const resolved = rootStyle.getPropertyValue(inner[1]).trim(); if (resolved && !resolved.startsWith('var(')) val = resolved; else return ''; }
    }
    if (val.startsWith('rgb')) {
        const m = val.match(/\d+/g);
        if (m && m.length >= 3) return '#' + m.slice(0, 3).map(n => parseInt(n).toString(16).padStart(2, '0')).join('');
    }
    return /^#[0-9a-fA-F]{3,8}$/.test(val) ? val : '';
}

function populateThemeEditor(currentColors = null) {
    const grid = document.getElementById('theme-editor-grid');
    if (!grid) return;
    grid.innerHTML = '';
    const rootStyle = getComputedStyle(document.documentElement);
    const groups = [
        { label: '🖼 背景颜色', vars: ['--primary-bg','--secondary-bg','--header-bg','--input-area-bg'] },
        { label: '✏️ 文字 & 线条', vars: ['--text-primary','--text-secondary','--timestamp-color','--border-color'] },
        { label: '✨ 强调色', vars: ['--accent-color','--accent-color-dark'] },
        { label: '💬 我方气泡', vars: ['--message-sent-bg','--message-sent-text'] },
        { label: '💬 对方气泡', vars: ['--message-received-bg','--message-received-text'] },
        { label: '🔧 工具栏按钮', vars: ['--toolbar-btn-bg','--toolbar-btn-color'] },
        { label: '📤 发送按钮', vars: ['--send-btn-bg','--send-btn-icon-color'] },
        { label: '⭐ 其他', vars: ['--favorite-color'] }
    ];
    groups.forEach(group => {
        const heading = document.createElement('div');
        heading.style.cssText = 'grid-column:1/-1;font-size:11px;font-weight:700;color:var(--text-secondary);padding:8px 0 4px;border-bottom:1px solid var(--border-color);';
        heading.textContent = group.label;
        grid.appendChild(heading);
        group.vars.forEach(variable => {
            const label = themeColorMappings[variable]; if (!label) return;
            const rawVal = currentColors ? (currentColors[variable] || rootStyle.getPropertyValue(variable).trim()) : rootStyle.getPropertyValue(variable).trim();
            const colorValue = resolveColorVar(rawVal, rootStyle) || '#888888';
            const item = document.createElement('div');
            item.style.cssText = 'grid-column:1/-1;display:flex;align-items:center;gap:10px;background:var(--primary-bg);padding:8px 10px;border-radius:10px;border:1px solid var(--border-color);';
            item.innerHTML = `<input type="color" data-variable="${variable}" value="${colorValue}" style="width:38px;height:38px;border-radius:8px;border:2px solid var(--border-color);padding:2px;cursor:pointer;background:none;"><div style="flex:1;"><div style="font-size:13px;font-weight:600;">${label}</div><div style="font-size:10px;color:var(--text-secondary);font-family:monospace;">${variable}</div></div>`;
            const input = item.querySelector('input');
            input.addEventListener('input', (e) => {
                const v = e.target.dataset.variable, val = e.target.value;
                document.documentElement.style.setProperty(v, val);
                if (v === '--accent-color') {
                    const h = val.replace('#','');
                    document.documentElement.style.setProperty('--accent-color-rgb', `${parseInt(h.slice(0,2),16)},${parseInt(h.slice(2,4),16)},${parseInt(h.slice(4,6),16)}`);
                }
            });
            grid.appendChild(item);
        });
    });
}

function applyTheme(colors, isReset = false) {
    if (isReset) { Object.keys(themeColorMappings).forEach(v => document.documentElement.style.removeProperty(v)); return; }
    if (!colors) return;
    Object.entries(colors).forEach(([variable, color]) => document.documentElement.style.setProperty(variable, color));
}
function saveCurrentThemeAsPreset() {
    const presetName = prompt("请输入新主题方案的名称：");
    if (!presetName || !presetName.trim()) return;
    const newTheme = { id: `custom-${Date.now()}`, name: presetName.trim(), colors: {} };
    const root = document.documentElement;
    Object.keys(themeColorMappings).forEach(v => { const val = root.style.getPropertyValue(v) || getComputedStyle(root).getPropertyValue(v).trim(); if (val) newTheme.colors[v] = val.trim(); });
    customThemes.push(newTheme); settings.colorTheme = newTheme.id;
    saveCustomThemes(); populateThemeSelector();
    showNotification(`主题 "${presetName}" 已保存`, "success");
}
function deleteCurrentPreset() {
    const selector = document.getElementById('theme-preset-selector');
    const selectedId = selector.value;
    if (!selectedId.startsWith('custom-')) { showNotification('无法删除预设主题', 'warning'); return; }
    if (confirm('确定删除这个主题方案？')) {
        customThemes = customThemes.filter(t => t.id !== selectedId);
        settings.colorTheme = 'gold'; saveCustomThemes(); updateUI(); populateThemeSelector(); populateThemeEditor();
        showNotification('主题已删除', 'success');
    }
}
function populateThemeSelector() {
    const selector = document.getElementById('theme-preset-selector'); if (!selector) return;
    selector.innerHTML = '<option value="current-editing">当前编辑中...</option>';
    if (customThemes.length) {
        const customGroup = document.createElement('optgroup'); customGroup.label = "我的自定义主题";
        customThemes.forEach(theme => { const o = document.createElement('option'); o.value = theme.id; o.textContent = theme.name; customGroup.appendChild(o); });
        selector.appendChild(customGroup);
    }
    selector.value = settings.colorTheme.startsWith('custom-') ? settings.colorTheme : 'current-editing';
    const owBtn = document.getElementById('overwrite-theme-preset-btn');
    if (owBtn) owBtn.style.display = selector.value.startsWith('custom-') ? '' : 'none';
}
function saveCustomThemes() { safeSetItem(`${APP_PREFIX}customThemes`, JSON.stringify(customThemes)); }

const THEME_COLOR_NAMES = { 'gold': '金色', 'blue': '蓝色', 'purple': '紫色', 'green': '绿色', 'pink': '粉色', 'black-white': '黑白', 'pastel': '柔蓝', 'sunset': '夕阳', 'forest': '森林', 'ocean': '深蓝' };
const BUBBLE_STYLE_NAMES_SCM = { standard: '标准', rounded: '圆角', 'rounded-large': '大圆角', square: '方形' };

async function captureCurrentSchemeAsync() {
    const root = document.documentElement;
    let chatBg = '';
    try { chatBg = await localforage.getItem(getStorageKey('chatBackground')) || ''; } catch(e) { chatBg = safeGetItem(getStorageKey('chatBackground')) || ''; }
    return { colorTheme: settings.colorTheme, isDarkMode: settings.isDarkMode, bubbleStyle: settings.bubbleStyle, fontSize: settings.fontSize, messageFontFamily: settings.messageFontFamily, messageFontWeight: settings.messageFontWeight, messageLineHeight: settings.messageLineHeight, customFontUrl: settings.customFontUrl || '', customBubbleCss: settings.customBubbleCss || '', inChatAvatarEnabled: settings.inChatAvatarEnabled, inChatAvatarSize: settings.inChatAvatarSize, chatBackground: chatBg, customColors: (() => { const c = {}; Object.keys(themeColorMappings).forEach(v => { const val = root.style.getPropertyValue(v); if (val) c[v] = val.trim(); }); return c; })() };
}
function captureCurrentScheme() { return captureCurrentSchemeAsync(); }

function applyScheme(scheme) {
    settings.colorTheme = scheme.colorTheme; settings.isDarkMode = scheme.isDarkMode; settings.bubbleStyle = scheme.bubbleStyle; settings.fontSize = scheme.fontSize; settings.messageFontFamily = scheme.messageFontFamily; settings.messageFontWeight = scheme.messageFontWeight; settings.messageLineHeight = scheme.messageLineHeight; settings.customFontUrl = scheme.customFontUrl || ''; settings.customBubbleCss = scheme.customBubbleCss || ''; settings.inChatAvatarEnabled = scheme.inChatAvatarEnabled; settings.inChatAvatarSize = scheme.inChatAvatarSize;
    settings.customThemeColors = (scheme.customColors && Object.keys(scheme.customColors).length) ? Object.assign({}, scheme.customColors) : {};
    const root = document.documentElement;
    if (scheme.customColors && Object.keys(scheme.customColors).length) Object.entries(scheme.customColors).forEach(([v, c]) => root.style.setProperty(v, c));
    else Object.keys(themeColorMappings).forEach(v => root.style.removeProperty(v));
    if (scheme.customFontUrl) { try { applyCustomFont(scheme.customFontUrl); } catch(e) {} }
    if (scheme.customBubbleCss) { try { applyCustomBubbleCss(scheme.customBubbleCss); } catch(e) {} }
    if (scheme.chatBackground) { applyBackground(scheme.chatBackground); safeSetItem(getStorageKey('chatBackground'), scheme.chatBackground); }
    updateUI(); throttledSaveData(); renderThemeSchemesList();
}

function getSchemePreviewColors(scheme) {
    const colorMap = { gold: ['#c5a47e','#f5f5f5','#333'], blue: ['#7FA6CD','#e8f0f8','#333'], purple: ['#BB9EC7','#f3eef7','#333'], green: ['#7BC8A4','#edf8f3','#333'], pink: ['#F4A6B3','#fef0f3','#333'], 'black-white': ['#333','#f9f9f9','#666'], pastel: ['#A8D8EA','#edf7fc','#333'], sunset: ['#FF9A8B','#fff0ee','#333'], forest: ['#7BA05B','#eef5e8','#333'], ocean: ['#4A90E2','#e8f1fc','#333'] };
    if (scheme.colorTheme?.startsWith('custom-')) return [scheme.customColors?.['--accent-color'] || '#aaa', scheme.isDarkMode ? '#222' : '#f5f5f5', '#888'];
    return colorMap[scheme.colorTheme] || ['#aaa','#f5f5f5','#888'];
}

function renderThemeSchemesList() {
    const list = document.getElementById('theme-schemes-list'), empty = document.getElementById('theme-schemes-empty');
    if (!list) return;
    list.querySelectorAll('.theme-scheme-item').forEach(el => el.remove());
    if (!themeSchemes.length) { if (empty) empty.style.display = 'flex'; return; }
    if (empty) empty.style.display = 'none';
    themeSchemes.forEach(scheme => {
        const dots = getSchemePreviewColors(scheme);
        const item = document.createElement('div'); item.className = 'theme-scheme-item'; item.dataset.schemeId = scheme.id;
        item.innerHTML = `<div class="scheme-preview-dots">${dots.map(c => `<div class="scheme-dot" style="background:${c};"></div>`).join('')}</div><div class="scheme-info"><div class="scheme-name">${scheme.name}</div></div><div class="scheme-actions"><button class="scheme-action-btn" onclick="applyThemeScheme('${scheme.id}')"><i class="fas fa-check"></i></button><button class="scheme-action-btn" onclick="editThemeScheme('${scheme.id}', event)"><i class="fas fa-edit"></i></button><button class="scheme-action-btn delete" onclick="deleteThemeScheme('${scheme.id}', event)"><i class="fas fa-times"></i></button></div>`;
        list.appendChild(item);
    });
}
window.applyThemeScheme = function(id) { const s = themeSchemes.find(x => x.id === id); if (!s) return; applyScheme(s); showNotification(`✨ 已应用方案「${s.name}」`, 'success'); };
window.deleteThemeScheme = function(id, event) { if (event) event.stopPropagation(); const s = themeSchemes.find(x => x.id === id); if (!s) return; if (confirm(`删除方案「${s.name}」？`)) { themeSchemes = themeSchemes.filter(x => x.id !== id); localforage.setItem(`${APP_PREFIX}themeSchemes`, themeSchemes); renderThemeSchemesList(); showNotification('方案已删除', 'success'); } };
window.editThemeScheme = function(id, event) { if (event) event.stopPropagation(); const s = themeSchemes.find(x => x.id === id); if (!s) return; applyScheme(s); hideModal(document.getElementById('appearance-modal')); populateThemeEditor(s.customColors && Object.keys(s.customColors).length ? s.customColors : null); populateThemeSelector(); showModal(document.getElementById('theme-editor-modal')); };
function initThemeSchemes() {
    document.getElementById('save-theme-scheme-btn')?.addEventListener('click', async () => {
        const name = prompt('请为当前主题方案命名：', `方案 ${themeSchemes.length + 1}`);
        if (!name || !name.trim()) return;
        const scheme = await captureCurrentSchemeAsync(); scheme.id = `scheme-${Date.now()}`; scheme.name = name.trim(); scheme.savedAt = Date.now();
        themeSchemes.push(scheme); localforage.setItem(`${APP_PREFIX}themeSchemes`, themeSchemes); renderThemeSchemesList();
        showNotification(`✨ 方案「${name}」已保存`, 'success');
    });
    renderThemeSchemesList();
}

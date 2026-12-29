/* mood.js — 心晴手账（改版） */

function toggleBatchFavoriteMode() {
    isBatchFavoriteMode = !isBatchFavoriteMode;
    selectedMessages = [];
    if (isBatchFavoriteMode) {
        document.body.classList.add('batch-favorite-mode');
        showBatchFavoriteActions();
        showNotification('批量收藏模式已开启，点击消息进行选择', 'info');
    } else {
        document.body.classList.remove('batch-favorite-mode');
        hideBatchFavoriteActions();
        showNotification('批量收藏模式已关闭', 'info');
    }
    renderMessages(true);
}

function hideBatchFavoriteActions() {
    const actions = document.querySelector('.batch-favorite-actions');
    if (actions) actions.remove();
}

function showBatchFavoriteActions() {
    if (document.querySelector('.batch-favorite-actions')) return;
    const actions = document.createElement('div');
    actions.className = 'batch-favorite-actions';
    actions.innerHTML = `
        <button class="batch-action-btn-pill batch-btn-cancel" id="cancel-batch-favorite"><i class="fas fa-times"></i> 取消</button>
        <button class="batch-action-btn-pill batch-btn-confirm" id="confirm-batch-favorite"><i class="fas fa-check"></i> 确认收藏 (0)</button>`;
    document.body.appendChild(actions);
    document.getElementById('confirm-batch-favorite').addEventListener('click', confirmBatchFavorite);
    document.getElementById('cancel-batch-favorite').addEventListener('click', toggleBatchFavoriteMode);
}

function confirmBatchFavorite() {
    if (!selectedMessages.length) { showNotification('请先选择要收藏的消息', 'warning'); return; }
    const count = selectedMessages.length;
    selectedMessages.forEach(id => { const m = messages.find(x => x.id === id); if (m) m.favorited = true; });
    throttledSaveData();
    toggleBatchFavoriteMode();
    showNotification(`已成功收藏 ${count} 条消息`, 'success');
}

/* ===== 纪念日旧显示逻辑（保留兼容，主要用 onboarding.js 里的新版本） ===== */
function renderAnniversaries() {
    const list = DOMElements.anniversaryModal.list;
    if (!list) return;
    if (!anniversaries.length) { list.innerHTML = '<div class="no-favorites" style="padding:20px 0;"><p>还没有记录纪念日</p></div>'; return; }
    list.innerHTML = anniversaries.map(a => {
        const startDate = new Date(a.date), now = new Date();
        let diffDays = a.type === 'countdown'
            ? Math.ceil((startDate - now) / 86400000)
            : Math.floor((now - startDate) / 86400000);
        if (diffDays < 0) diffDays = 0;
        return `<div class="anniversary-card ${a.type === 'countdown' ? 'type-future' : 'type-past'}" data-id="${a.id}"><div><div class="ann-name">${a.name} <span class="ann-tag">${a.type === 'countdown' ? '倒数' : '纪念'}</span></div><div class="ann-date">${startDate.toLocaleDateString()}</div></div><div class="ann-days"><span class="ann-number">${diffDays}</span><span class="ann-label">Days</span></div></div>`;
    }).join('');
}

function addAnniversary() {
    const nameInput = document.getElementById('ann-input-name');
    const dateInput = document.getElementById('ann-input-date');
    const name = (nameInput?.value || '').trim();
    const date = dateInput?.value || '';
    if (!name || !date) { showNotification('请填写名称和日期', 'error'); return; }
    const type = (typeof currentAnnType !== 'undefined' ? currentAnnType : 'anniversary');
    anniversaries.push({ id: Date.now(), name, date, type });
    throttledSaveData();
    renderAnniversariesList();
    if (nameInput) nameInput.value = '';
    if (dateInput) dateInput.value = '';
    showNotification('纪念日已添加', 'success');
    if (typeof playSound === 'function') playSound('anniversary');
}

function showAnniversaryAnimation(anniversary) {
    const startDate = new Date(anniversary.date), now = new Date();
    const diffDays = anniversary.type === 'countdown'
        ? Math.ceil((startDate - now) / 86400000)
        : Math.floor((now - startDate) / 86400000);
    DOMElements.anniversaryAnimation.title.textContent = anniversary.type === 'countdown' ? '倒数日' : '纪念日快乐！';
    DOMElements.anniversaryAnimation.days.textContent = diffDays;
    DOMElements.anniversaryAnimation.message.textContent = anniversary.type === 'countdown' ? '即将到来' : '相伴至今';
    DOMElements.anniversaryAnimation.modal.classList.add('active');
}

function updateAnniversaryDisplay(dateString) {
    if (!dateString) return;
    const start = new Date(dateString), now = new Date();
    const diffDays = Math.floor(Math.abs(now - start) / 86400000);
    DOMElements.anniversaryModal.daysElement.textContent = diffDays;
    DOMElements.anniversaryModal.dateShowElement.textContent = `起始日：${start.toLocaleDateString()}`;
    DOMElements.anniversaryModal.displayArea.style.display = 'block';
}

/* ===== 心晴手账（完整保留） ===== */
const MOOD_OPTIONS = [
    { key: 'happy', kaomoji: '😆', label: '开心', color: '#FFD93D' },
    { key: 'excited', kaomoji: '🥰', label: '兴奋', color: '#FF6B6B' },
    { key: 'peace', kaomoji: '☺️', label: '平淡', color: '#6BCB77' },
    { key: 'sad', kaomoji: '😕', label: '难过', color: '#4D96FF' },
    { key: 'tired', kaomoji: '😞', label: '疲惫', color: '#8D9EFF' },
    { key: 'angry', kaomoji: '😠', label: '生气', color: '#FF4757' },
    { key: 'love', kaomoji: '🥰', label: '想你', color: '#FF9A8B' },
    { key: 'busy', kaomoji: '😵‍💫', label: '忙碌', color: '#A8D8EA' },
    { key: 'sleepy', kaomoji: '😴', label: '困困', color: '#E0C3FC' },
    { key: 'lonely', kaomoji: '🥹', label: '孤单', color: '#B8A9C9' },
    { key: 'cool', kaomoji: '😎', label: '潇洒', color: '#2C3E50' },
    { key: 'cute', kaomoji: '🥺', label: '撒娇', color: '#FFB6C1' }
];

let moodData = {};
let moodTrash = [];
let currentCalendarDate = new Date();
window.selectedDateStr = null;
let selectedDateStr = null;
let currentMoodPage = 1;
let currentMoodEditTarget = 'me';
let customMoodOptions = [];
let customMoodSelectedColor = '#FFD93D';
const CUSTOM_MOOD_COLORS = ['#FFD93D','#FF6B6B','#6BCB77','#4D96FF','#8D9EFF','#FF9A8B','#A8D8EA','#E0C3FC','#B8A9C9','#2C3E50'];

async function initMoodData() {
    const saved = await localforage.getItem(getStorageKey('moodCalendar')); if (saved) moodData = saved;
    const savedCustom = await localforage.getItem(getStorageKey('customMoodOptions')); if (savedCustom) customMoodOptions = savedCustom;
    const savedTrash = await localforage.getItem(getStorageKey('moodTrash')); if (Array.isArray(savedTrash)) moodTrash = savedTrash;
    window.moodData = moodData; window.moodTrash = moodTrash;
    checkPartnerDailyMood();
}

function checkPartnerDailyMood() {
    const today = new Date(), dateStr = formatDateStr(today);
    if (!moodData[dateStr]) moodData[dateStr] = {};
    if (!moodData[dateStr].partner && moodData[dateStr].partnerChecked === undefined) {
        moodData[dateStr].partnerChecked = true;
        if (Math.random() < 0.20) { saveMoodData(); return; }
        const all = getAllMoodOptions();
        const randomMood = all[Math.floor(Math.random() * all.length)];
        moodData[dateStr].partner = randomMood.key;
        saveMoodData();
    }
}

function saveMoodData() {
    localforage.setItem(getStorageKey('moodCalendar'), moodData);
    window.moodData = moodData;
    const modal = document.getElementById('mood-modal');
    if (modal && !modal.classList.contains('hidden') && modal.style.display !== 'none') renderMoodCalendar();
}
function saveCustomMoodOptions() { localforage.setItem(getStorageKey('customMoodOptions'), customMoodOptions); }
function saveMoodTrash() { localforage.setItem(getStorageKey('moodTrash'), moodTrash).catch(()=>{}); window.moodTrash = moodTrash; }
function getAllMoodOptions() { return [...MOOD_OPTIONS, ...customMoodOptions]; }
function formatDateStr(date) {
    return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}

let currentMoodSelection = null;
function renderMoodCalendar() {
    const grid = document.getElementById('calendar-grid'), monthLabel = document.getElementById('calendar-month-label');
    if (!grid || !monthLabel) return;
    grid.innerHTML = '';
    const year = currentCalendarDate.getFullYear(), month = currentCalendarDate.getMonth();
    monthLabel.textContent = `${year}年 ${month + 1}月`;
    const firstDay = new Date(year, month, 1), lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate(), startDayOfWeek = firstDay.getDay();
    let stats = { me: { total: 0, counts: {} }, partner: { total: 0, counts: {} } };

    for (let i = 0; i < startDayOfWeek; i++) { const e = document.createElement('div'); e.className = 'calendar-day empty'; grid.appendChild(e); }
    const todayStr = formatDateStr(new Date());

    for (let d = 1; d <= daysInMonth; d++) {
        const dayDiv = document.createElement('div'); dayDiv.className = 'calendar-day';
        const dateObj = new Date(year, month, d), dateStr = formatDateStr(dateObj);
        if (dateStr === todayStr) { dayDiv.classList.add('today'); dayDiv.style.borderColor = 'var(--accent-color)'; }
        const numSpan = document.createElement('span'); numSpan.textContent = d; dayDiv.appendChild(numSpan);
        const dotsContainer = document.createElement('div'); dotsContainer.className = 'mood-dots-container';
        const dayData = moodData[dateStr];
        if (dayData) {
            if (dayData.user) {
                const m = getAllMoodOptions().find(x => x.key === dayData.user);
                if (m) { stats.me.counts[m.key] = (stats.me.counts[m.key]||0)+1; stats.me.total++; dotsContainer.appendChild(createMoodDot(m, dayData.note, false)); }
            }
            if (dayData.partner) {
                const m = getAllMoodOptions().find(x => x.key === dayData.partner);
                if (m) { stats.partner.counts[m.key] = (stats.partner.counts[m.key]||0)+1; stats.partner.total++; dotsContainer.appendChild(createMoodDot(m, dayData.partnerNote, true)); }
            }
        }
        dayDiv.appendChild(dotsContainer);
        dayDiv.addEventListener('click', () => {
            const entry = moodData[dateStr];
            if (entry && (entry.user || entry.partner)) showDayDetails(dateStr, entry);
            else openMoodSelector(dateStr, 'me');
        });
        grid.appendChild(dayDiv);
    }
    updateDualMoodStats(stats);
}

function createMoodDot(moodObj, note, isPartner) {
    const dot = document.createElement('div');
    dot.className = `mood-detail-dot ${isPartner ? 'partner-mood' : ''}`;
    dot.style.backgroundColor = moodObj.color;
    dot.innerHTML = `<span class="mood-kaomoji-span">${moodObj.kaomoji}</span><span class="mood-text-span">${isPartner ? 'Ta' : ((note && note.trim()) ? note : moodObj.label)}</span>`;
    return dot;
}

function updateDualMoodStats(stats) {
    const container = document.getElementById('mood-stats-container');
    if (!container) return;
    const mName = (settings.myName || '我'), pName = (settings.partnerName || '梦角');
    const daysInMonth = new Date(currentCalendarDate.getFullYear(), currentCalendarDate.getMonth() + 1, 0).getDate();
    const myPct = stats.me.total / daysInMonth * 100, partnerPct = stats.partner.total / daysInMonth * 100;
    let myDominant = { label: '无', kaomoji: '😶', color: '#ccc' }, myMax = 0;
    Object.keys(stats.me.counts).forEach(k => { if (stats.me.counts[k] > myMax) { myMax = stats.me.counts[k]; const m = getAllMoodOptions().find(o => o.key === k); if (m) myDominant = m; } });
    let partnerDominant = { label: '无', kaomoji: '😶', color: '#ccc' }, partnerMax = 0;
    Object.keys(stats.partner.counts).forEach(k => { if (stats.partner.counts[k] > partnerMax) { partnerMax = stats.partner.counts[k]; const m = getAllMoodOptions().find(o => o.key === k); if (m) partnerDominant = m; } });

    const barHTML = (counts, total) => {
        if (total <= 0) return `<div class="mood-bar-container" style="justify-content:center;font-size:10px;color:var(--text-secondary);">无数据</div>`;
        return `<div class="mood-bar-container">${Object.keys(counts).map(k => { const m = getAllMoodOptions().find(o => o.key === k); return m ? `<div class="mood-bar-segment" style="width:${counts[k]/total*100}%;background:${m.color};" title="${m.label}: ${counts[k]}天"></div>` : ''; }).join('')}</div>`;
    };

    container.innerHTML = `
        <div class="mood-circles-wrapper" style="margin-bottom:20px;">
            <div class="mood-circle-item"><div class="mood-circle" style="--percent:${myPct}%"><span class="mood-circle-text">${stats.me.total}</span></div><div class="mood-circle-label">${mName}</div></div>
            <div class="mood-circle-item"><div class="mood-circle" style="--percent:${partnerPct}%"><span class="mood-circle-text" style="color:#ff6b6b">${stats.partner.total}</span></div><div class="mood-circle-label">${pName}</div></div>
        </div>
        <div class="mood-stat-group"><div class="mood-stat-title"><span>我的心情</span><span>${myDominant.kaomoji} ${myDominant.label}</span></div>${barHTML(stats.me.counts, stats.me.total)}</div>
        <div class="mood-stat-group"><div class="mood-stat-title"><span>${pName}的心情</span><span>${partnerDominant.kaomoji} ${partnerDominant.label}</span></div>${barHTML(stats.partner.counts, stats.partner.total)}</div>`;
}

window.deleteDailyMood = function(dateStr, who) {
    if (!moodData[dateStr]) return;
    const src = moodData[dateStr];
    const trashItem = { id: Date.now() + Math.random(), dateStr, who, deletedAt: new Date().toISOString(), payload: {} };
    if (who === 'me') { trashItem.payload = { user: src.user || null, note: src.note || '', myWeather: src.myWeather || '' }; delete moodData[dateStr].user; delete moodData[dateStr].note; delete moodData[dateStr].myWeather; }
    else { trashItem.payload = { partner: src.partner || null, partnerNote: src.partnerNote || '', partnerWeather: src.partnerWeather || '' }; delete moodData[dateStr].partner; delete moodData[dateStr].partnerNote; delete moodData[dateStr].partnerWeather; }
    if (!moodData[dateStr].user && !moodData[dateStr].partner) delete moodData[dateStr];
    moodTrash.unshift(trashItem); saveMoodTrash(); saveMoodData(); renderMoodCalendar();
    showNotification('已移入回收站', 'success');
    renderMoodTrashList && renderMoodTrashList();
    closeMoodOverlay();
};

function renderMoodTrashList() {
    const list = document.getElementById('mood-trash-list');
    if (!list) return;
    if (!moodTrash.length) { list.innerHTML = '<div style="text-align:center;padding:22px;color:var(--text-secondary);">回收站空空如也</div>'; return; }
    const allMoods = getAllMoodOptions();
    list.innerHTML = moodTrash.map(item => {
        const whoLabel = item.who === 'me' ? (settings.myName || '我') : (settings.partnerName || '梦角');
        const moodKey = item.who === 'me' ? item.payload.user : item.payload.partner;
        const moodObj = moodKey ? allMoods.find(o => o.key === moodKey) : null;
        const moodText = moodObj ? `${moodObj.kaomoji} ${moodObj.label}` : '（无心情）';
        return `<div style="display:flex;justify-content:space-between;gap:10px;padding:12px;border:1.5px solid var(--border-color);background:var(--primary-bg);border-radius:14px;margin-bottom:10px;"><div><b>${item.dateStr} · ${whoLabel}</b><div style="font-size:12px;color:var(--text-secondary);">${moodText}</div></div><div style="display:flex;gap:8px;"><button class="modal-btn modal-btn-secondary" onclick="restoreMoodTrashItem('${item.id}')">恢复</button><button class="modal-btn modal-btn-secondary" onclick="deleteMoodTrashItem('${item.id}')">彻底删除</button></div></div>`;
    }).join('');
}

window.restoreMoodTrashItem = function(idStr) {
    const item = (moodTrash || []).find(t => String(t.id) === String(idStr)); if (!item) return;
    if (!moodData[item.dateStr]) moodData[item.dateStr] = {};
    if (item.who === 'me') { moodData[item.dateStr].user = item.payload.user; moodData[item.dateStr].note = item.payload.note || ''; moodData[item.dateStr].myWeather = item.payload.myWeather || ''; }
    else { moodData[item.dateStr].partner = item.payload.partner; moodData[item.dateStr].partnerNote = item.payload.partnerNote || ''; moodData[item.dateStr].partnerWeather = item.payload.partnerWeather || ''; }
    moodTrash = moodTrash.filter(t => String(t.id) !== String(idStr)); saveMoodTrash(); saveMoodData(); renderMoodCalendar(); renderMoodTrashList();
    showNotification('已从回收站恢复', 'success');
};
window.deleteMoodTrashItem = function(idStr) {
    const item = (moodTrash || []).find(t => String(t.id) === String(idStr)); if (!item) return;
    if (!confirm('彻底删除？')) return;
    moodTrash = moodTrash.filter(t => String(t.id) !== String(idStr)); saveMoodTrash(); renderMoodTrashList();
    showNotification('已彻底删除', 'success');
};

function exportMoodBackup() {
    const payload = { type: 'mood-backup', exportDate: new Date().toISOString(), moodCalendar: moodData, customMoodOptions, moodTrash };
    exportDataToMobileOrPC(JSON.stringify(payload, null, 2), `mood-backup-${new Date().toISOString().slice(0,10)}.json`);
    showNotification('✓ 心晴手账已导出', 'success');
}
async function importMoodBackupFile(file) {
    const text = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsText(file); });
    try { _showMoodImportPicker(JSON.parse(text)); } catch(e) { showNotification('导入文件格式错误', 'error'); }
}
function _showMoodImportPicker(data) {
    if (!data || (!data.moodCalendar && !data.customMoodOptions && !data.moodTrash)) { showNotification('无可用数据', 'error'); return; }
    if (confirm('确认导入心情数据？（覆盖当前）')) {
        if (data.moodCalendar) moodData = data.moodCalendar;
        if (data.customMoodOptions) customMoodOptions = data.customMoodOptions;
        if (data.moodTrash) moodTrash = data.moodTrash;
        saveMoodData(); saveCustomMoodOptions(); saveMoodTrash(); renderMoodCalendar(); renderMoodTrashList();
        showNotification('✓ 导入成功', 'success');
    }
}

function renderMoodOptionsGrid(targetKey) {
    const grid = document.getElementById('mood-options-grid');
    if (!grid) return;
    grid.innerHTML = getAllMoodOptions().map(m => {
        const isSel = targetKey === m.key, isCustom = m.key.startsWith('custom_');
        return `<div class="mood-option-btn${isCustom ? ' mood-option-custom' : ''}" style="${isSel ? `background:${m.color};color:#fff;border-color:${m.color};` : ''}" onclick="tempSelectMood('${m.key}')"><div class="mood-kaomoji" style="${isSel ? 'color:#fff' : `color:${m.color}`}">${m.kaomoji}</div><div class="mood-label">${m.label}</div></div>`;
    }).join('');
}

function switchMoodPage(dir) {
    currentMoodPage = Math.max(1, Math.min(2, currentMoodPage + dir));
    document.getElementById('mood-page-1').style.display = currentMoodPage === 1 ? 'block' : 'none';
    document.getElementById('mood-page-2').style.display = currentMoodPage === 2 ? 'block' : 'none';
    document.getElementById('mood-page-indicator').textContent = `第 ${currentMoodPage} 页 · ${currentMoodPage === 1 ? '心情' : '随记'}`;
}
window.switchMoodPage = switchMoodPage;

function switchMoodEditTarget(target) {
    currentMoodEditTarget = target;
    document.getElementById('mood-tab-me').classList.toggle('active', target === 'me');
    document.getElementById('mood-tab-partner').classList.toggle('active', target === 'partner');
    const existing = moodData[selectedDateStr];
    const currentKey = target === 'me' ? (existing?.user || null) : (existing?.partner || null);
    const noteVal = target === 'me' ? (existing?.note || '') : (existing?.partnerNote || '');
    currentMoodSelection = currentKey;
    document.getElementById('mood-note-input').value = noteVal;
    renderMoodOptionsGrid(currentKey);
    switchMoodPage(0);
}
window.switchMoodEditTarget = switchMoodEditTarget;

function openMoodSelector(dateStr, editTarget) {
    selectedDateStr = dateStr; window.selectedDateStr = dateStr;
    currentMoodEditTarget = editTarget || 'me';
    currentMoodPage = 1; currentMoodSelection = null;
    const overlay = document.getElementById('mood-selector-overlay');
    const editorView = document.getElementById('mood-editor-view');
    const detailView = document.getElementById('mood-detail-view');
    editorView.style.display = 'block'; if (detailView) detailView.style.display = 'none';
    const [y, m, d] = dateStr.split('-');
    document.getElementById('mood-selector-date').textContent = `${m}月${d}日`;
    document.getElementById('mood-tab-me').classList.toggle('active', currentMoodEditTarget === 'me');
    document.getElementById('mood-tab-partner').classList.toggle('active', currentMoodEditTarget === 'partner');
    const existing = moodData[dateStr];
    const currentKey = currentMoodEditTarget === 'me' ? (existing?.user || null) : (existing?.partner || null);
    const noteVal = currentMoodEditTarget === 'me' ? (existing?.note || '') : (existing?.partnerNote || '');
    currentMoodSelection = currentKey;
    document.getElementById('mood-note-input').value = noteVal;
    renderMoodOptionsGrid(currentKey);
    document.getElementById('mood-page-1').style.display = 'block';
    document.getElementById('mood-page-2').style.display = 'none';
    overlay.classList.add('active');
}

window.editPartnerMoodRecord = function() { openMoodSelector(selectedDateStr, 'partner'); };
window.tempSelectMood = function(key) { currentMoodSelection = key; renderMoodOptionsGrid(key); };

document.getElementById('confirm-mood-save')?.addEventListener('click', () => {
    if (!selectedDateStr) return;
    if (!currentMoodSelection && currentMoodPage === 1) { showNotification('请先选择一个心情图标', 'warning'); return; }
    if (!moodData[selectedDateStr]) moodData[selectedDateStr] = {};
    const weatherVal = (document.getElementById('mood-weather-input')?.value || '').trim();
    if (currentMoodEditTarget === 'me') {
        if (currentMoodSelection) moodData[selectedDateStr].user = currentMoodSelection;
        moodData[selectedDateStr].note = document.getElementById('mood-note-input').value.trim();
        moodData[selectedDateStr].myWeather = weatherVal;
    } else {
        if (currentMoodSelection) moodData[selectedDateStr].partner = currentMoodSelection;
        moodData[selectedDateStr].partnerNote = document.getElementById('mood-note-input').value.trim();
        moodData[selectedDateStr].partnerWeather = weatherVal;
    }
    saveMoodData(); closeMoodOverlay();
    showNotification('记录已保存 ✦', 'success');
});

function showDayDetails(dateStr, data) {
    selectedDateStr = dateStr; window.selectedDateStr = dateStr;
    const overlay = document.getElementById('mood-selector-overlay');
    const editorView = document.getElementById('mood-editor-view');
    const detailView = document.getElementById('mood-detail-view');
    const allMoods = getAllMoodOptions();
    const moodObj = allMoods.find(m => m.key === data.user);
    const [y, m, d] = dateStr.split('-');
    document.getElementById('detail-date').textContent = `${m}月${d}日`;
    const mySection = document.getElementById('detail-my-section');
    if (moodObj) { mySection.style.display = 'block'; document.getElementById('detail-kaomoji').textContent = moodObj.kaomoji; document.getElementById('detail-label').textContent = moodObj.label; document.getElementById('detail-text').textContent = data.note || '（这天没有写下随记...）'; }
    else mySection.style.display = 'none';
    editorView.style.display = 'none'; detailView.style.display = 'block';
    overlay.classList.add('active');
}

window.closeMoodOverlay = function() {
    const overlay = document.getElementById('mood-selector-overlay');
    if (overlay) { overlay.style.opacity = '0'; setTimeout(() => { overlay.classList.remove('active'); overlay.style.opacity = ''; }, 250); }
};
window.viewMoodDetailFromEditor = function() { if (selectedDateStr && moodData[selectedDateStr]) showDayDetails(selectedDateStr, moodData[selectedDateStr]); };
document.getElementById('cancel-mood-edit')?.addEventListener('click', window.closeMoodOverlay);

window.openCustomMoodDialog = function() {
    const dialog = document.getElementById('custom-mood-dialog');
    if (!dialog) return;
    document.getElementById('custom-mood-emoji').value = '';
    document.getElementById('custom-mood-label').value = '';
    customMoodSelectedColor = CUSTOM_MOOD_COLORS[0];
    document.getElementById('custom-mood-colors').innerHTML = CUSTOM_MOOD_COLORS.map((c,i) => `<div class="custom-mood-color-dot ${i===0?'selected':''}" style="background:${c};" onclick="selectCustomColor('${c}',this)"></div>`).join('');
    dialog.style.display = 'block';
};
window.selectCustomColor = function(color, el) { customMoodSelectedColor = color; document.querySelectorAll('.custom-mood-color-dot').forEach(d => d.classList.remove('selected')); el.classList.add('selected'); };
window.closeCustomMoodDialog = function() { const d = document.getElementById('custom-mood-dialog'); if (d) d.style.display = 'none'; };
window.saveCustomMood = function() {
    const emoji = document.getElementById('custom-mood-emoji').value.trim();
    const label = document.getElementById('custom-mood-label').value.trim();
    if (!emoji || !label) { showNotification('请填写表情和名称', 'warning'); return; }
    customMoodOptions.push({ key: 'custom_' + Date.now(), kaomoji: emoji, label, color: customMoodSelectedColor });
    saveCustomMoodOptions(); window.closeCustomMoodDialog(); renderMoodOptionsGrid(currentMoodSelection);
    showNotification('自定义心情已添加 ✦', 'success');
};
window.deleteCustomMood = function(key) {
    customMoodOptions = customMoodOptions.filter(m => m.key !== key);
    saveCustomMoodOptions(); renderMoodOptionsGrid(currentMoodSelection);
    showNotification('已删除自定义心情', 'success');
};
window.editCustomMood = function(key) { /* 略，保留弹窗提示即可 */ showNotification('请删除后重新添加', 'info'); };

function initMoodListeners() {
    const btnCalendar = document.getElementById('btn-view-calendar');
    const btnStats = document.getElementById('btn-view-stats');
    const btnTrash = document.getElementById('btn-view-trash');
    const viewCalendar = document.getElementById('mood-calendar-view');
    const viewStats = document.getElementById('mood-stats-view');
    const viewTrash = document.getElementById('mood-trash-view');
    btnCalendar && !btnCalendar.dataset.initialized && (btnCalendar.dataset.initialized = 'true', btnCalendar.addEventListener('click', () => { btnCalendar.classList.add('active'); btnStats.classList.remove('active'); btnTrash?.classList.remove('active'); viewCalendar.classList.remove('hidden-view'); viewStats.classList.add('hidden-view'); viewTrash?.classList.add('hidden-view'); }));
    btnStats && !btnStats.dataset.initialized && (btnStats.dataset.initialized = 'true', btnStats.addEventListener('click', () => { btnStats.classList.add('active'); btnCalendar.classList.remove('active'); viewStats.classList.remove('hidden-view'); viewCalendar.classList.add('hidden-view'); renderMoodCalendar(); }));
    btnTrash && !btnTrash.dataset.initialized && (btnTrash.dataset.initialized = 'true', btnTrash.addEventListener('click', () => { btnTrash.classList.add('active'); viewTrash?.classList.remove('hidden-view'); viewCalendar.classList.add('hidden-view'); viewStats.classList.add('hidden-view'); renderMoodTrashList(); }));
    const entryBtn = document.getElementById('mood-function'); const modal = document.getElementById('mood-modal');
    if (entryBtn && !entryBtn.dataset.initialized) {
        entryBtn.dataset.initialized = 'true';
        const newBtn = entryBtn.cloneNode(true); entryBtn.parentNode.replaceChild(newBtn, entryBtn);
        newBtn.addEventListener('click', () => { hideModal(document.getElementById('advanced-modal')); setTimeout(() => { renderMoodCalendar(); showModal(modal); }, 150); });
    }
    const closeMoodBtn = document.getElementById('close-mood'); if (closeMoodBtn && !closeMoodBtn.dataset.initialized) { closeMoodBtn.dataset.initialized = 'true'; closeMoodBtn.addEventListener('click', () => hideModal(modal)); }
    const exportMoodBtn = document.getElementById('mood-export-btn'); if (exportMoodBtn && !exportMoodBtn.dataset.initialized) { exportMoodBtn.dataset.initialized = 'true'; exportMoodBtn.addEventListener('click', exportMoodBackup); }
    const importMoodBtn = document.getElementById('mood-import-btn'); const importFileInput = document.getElementById('mood-import-file-input');
    if (importMoodBtn && !importMoodBtn.dataset.initialized) { importMoodBtn.dataset.initialized = 'true'; importMoodBtn.addEventListener('click', () => importFileInput?.click()); }
    if (importFileInput && !importFileInput.dataset.initialized) { importFileInput.dataset.initialized = 'true'; importFileInput.addEventListener('change', async e => { const f = e.target.files?.[0]; if (f) await importMoodBackupFile(f); importFileInput.value = ''; }); }
    document.getElementById('prev-month')?.addEventListener('click', () => { currentCalendarDate = new Date(currentCalendarDate.getFullYear(), currentCalendarDate.getMonth() - 1, 1); renderMoodCalendar(); });
    document.getElementById('next-month')?.addEventListener('click', () => { currentCalendarDate = new Date(currentCalendarDate.getFullYear(), currentCalendarDate.getMonth() + 1, 1); renderMoodCalendar(); });
}

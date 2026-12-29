/* envelope.js — 信封投递（改版：自定义时间 + 对方主动写信） */
let envelopeData = { outbox: [], inbox: [] };
let currentEnvTab = 'outbox';
let editingEnvId = null;
let editingEnvSection = null;
let partnerLetterTimer = null;

async function loadEnvelopeData() {
    const saved = await localforage.getItem(getStorageKey('envelopeData'));
    if (saved) envelopeData = saved;
    if (!envelopeData.outbox) envelopeData.outbox = [];
    if (!envelopeData.inbox) envelopeData.inbox = [];
}

function saveEnvelopeData() {
    localforage.setItem(getStorageKey('envelopeData'), envelopeData);
}

/* 定时检查：到时间的 pending 转 replied，同时随机让对方主动写信 */
async function checkEnvelopeStatus() {
    await loadEnvelopeData();
    const now = Date.now();
    let changed = false;
    let newReply = null;

    envelopeData.outbox.forEach(letter => {
        if (letter.status === 'pending' && now >= letter.replyTime) {
            letter.status = 'replied';
            const replyContent = generateEnvelopeReplyText();
            const inboxLetter = {
                id: 'reply_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
                refId: letter.id,
                originalContent: letter.content,
                content: replyContent,
                receivedTime: Date.now(),
                isNew: true
            };
            envelopeData.inbox.push(inboxLetter);
            newReply = inboxLetter;
            changed = true;
            playSound('message');
        }
    });

    if (changed) {
        saveEnvelopeData();
        if (newReply) showEnvelopeReplyPopup(newReply);
    }

    // 对方主动写信（概率触发）
    if (Math.random() < 0.15) {
        const proactive = generatePartnerProactiveLetter();
        envelopeData.inbox.push(proactive);
        saveEnvelopeData();
        showEnvelopeReplyPopup(proactive);
        renderEnvelopeLists();
    }
}

function showEnvelopeReplyPopup(letter) {
    document.getElementById('envelope-reply-popup')?.remove();
    const popup = document.createElement('div');
    popup.id = 'envelope-reply-popup';
    popup.style.cssText = 'position:fixed;bottom:80px;left:50%;transform:translateX(-50%);background:var(--secondary-bg);border:1px solid var(--border-color);border-radius:20px;padding:18px 20px;z-index:8000;max-width:320px;width:88%;box-shadow:0 8px 32px rgba(0,0,0,0.18);display:flex;flex-direction:column;gap:12px;';
    popup.innerHTML = `
        <div style="display:flex;align-items:center;gap:10px;">
            <span style="font-size:26px;">💌</span>
            <div>
                <div style="font-size:14px;font-weight:700;">收到了一封新信件</div>
                <div style="font-size:11px;color:var(--text-secondary);">Ta 给你写了信，快去看看吧~</div>
            </div>
        </div>
        <div style="display:flex;gap:8px;">
            <button onclick="document.getElementById('envelope-reply-popup').remove();" style="flex:1;padding:8px 0;border-radius:12px;border:1px solid var(--border-color);background:var(--primary-bg);color:var(--text-secondary);font-size:13px;cursor:pointer;">稍后查看</button>
            <button onclick="openEnvelopeAndViewReply('${letter.id}');" style="flex:2;padding:8px 0;border-radius:12px;border:none;background:var(--accent-color);color:#fff;font-size:13px;font-weight:600;cursor:pointer;">立即阅读 ✉</button>
        </div>`;
    document.body.appendChild(popup);
    setTimeout(() => popup.remove(), 8000);
}

window.openEnvelopeAndViewReply = function(replyId) {
    document.getElementById('envelope-reply-popup')?.remove();
    showModal(document.getElementById('envelope-modal'));
    setTimeout(() => { switchEnvTab('inbox'); viewEnvLetter('inbox', replyId); }, 200);
};

function generateEnvelopeReplyText() {
    const pool = [...(customReplies || [])];
    if (!pool.length) return '我想你了。';
    const count = 8 + Math.floor(Math.random() * 5);
    let out = '';
    for (let i = 0; i < count; i++) {
        const s = pool[Math.floor(Math.random() * pool.length)];
        out += s + (Math.random() < 0.2 ? '！' : Math.random() < 0.2 ? '...' : '。');
    }
    return out;
}

function generatePartnerProactiveLetter() {
    const content = generateEnvelopeReplyText();
    return {
        id: 'proactive_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        refId: null,
        originalContent: '',
        content: content,
        receivedTime: Date.now(),
        isNew: true,
        proactive: true
    };
}

window.switchEnvTab = function(tab) {
    currentEnvTab = tab;
    document.getElementById('env-tab-outbox')?.classList.toggle('active', tab === 'outbox');
    document.getElementById('env-tab-inbox')?.classList.toggle('active', tab === 'inbox');
    document.getElementById('env-outbox-section').style.display = tab === 'outbox' ? 'block' : 'none';
    document.getElementById('env-inbox-section').style.display = tab === 'inbox' ? 'block' : 'none';
    document.getElementById('env-compose-form').style.display = 'none';
    document.getElementById('env-main-close-btn').style.display = 'flex';
    renderEnvelopeLists();
};

function renderEnvelopeLists() {
    renderOutboxList();
    renderInboxList();
    const pendingCount = envelopeData.outbox.filter(l => l.status === 'pending').length;
    const newInboxCount = envelopeData.inbox.filter(l => l.isNew).length;
    const outboxBadge = document.getElementById('env-outbox-badge');
    const inboxBadge = document.getElementById('env-inbox-badge');
    if (outboxBadge) { outboxBadge.textContent = pendingCount; outboxBadge.style.display = pendingCount > 0 ? 'inline-block' : 'none'; }
    if (inboxBadge) { inboxBadge.textContent = newInboxCount; inboxBadge.style.display = newInboxCount > 0 ? 'inline-block' : 'none'; }
}

function renderOutboxList() {
    const list = document.getElementById('env-outbox-list');
    if (!list) return;
    if (!envelopeData.outbox.length) { list.innerHTML = `<div class="env-empty">还没有寄出任何信件</div>`; return; }
    list.innerHTML = envelopeData.outbox.slice().reverse().map(letter => {
        const date = new Date(letter.sentTime).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
        const isPending = letter.status === 'pending';
        const replyTime = isPending ? new Date(letter.replyTime).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
        const preview = letter.content.length > 38 ? letter.content.slice(0, 38) + '…' : letter.content;
        return `<div class="env-letter-item" onclick="viewEnvLetter('outbox','${letter.id}')"><div class="env-letter-header"><div class="env-letter-header-from">寄出 · ${date}</div></div><div class="env-letter-body"><div class="env-letter-preview">${preview}</div><div class="env-letter-status">${isPending ? '预计 ' + replyTime + ' 回信' : '已收到回信'}</div></div><button class="env-letter-delete-btn" onclick="deleteEnvLetter(event,'outbox','${letter.id}')">×</button></div>`;
    }).join('');
}

function renderInboxList() {
    const list = document.getElementById('env-inbox-list');
    if (!list) return;
    if (!envelopeData.inbox.length) { list.innerHTML = `<div class="env-empty">还没有收到信件</div>`; return; }
    list.innerHTML = envelopeData.inbox.slice().reverse().map(letter => {
        const date = new Date(letter.receivedTime).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
        const preview = letter.content.length > 50 ? letter.content.slice(0, 50) + '…' : letter.content;
        const isNew = letter.isNew;
        return `<div class="env-letter-item reply ${isNew ? 'env-letter-new' : ''}" onclick="viewEnvLetter('inbox','${letter.id}')"><div class="env-letter-header"><div class="env-letter-header-from">收到 · ${date}${isNew ? ' <span class="env-new-badge">新</span>' : ''}</div></div><div class="env-letter-body"><div class="env-letter-preview">${preview}</div></div><button class="env-letter-delete-btn" onclick="deleteEnvLetter(event,'inbox','${letter.id}')">×</button></div>`;
    }).join('');
}

window.viewEnvLetter = function(section, id) {
    const letters = section === 'outbox' ? envelopeData.outbox : envelopeData.inbox;
    const letter = letters.find(l => l.id === id);
    if (!letter) return;
    if (section === 'inbox' && letter.isNew) { letter.isNew = false; saveEnvelopeData(); renderEnvelopeLists(); }
    editingEnvId = id; editingEnvSection = section;
    document.getElementById('env-view-title').textContent = section === 'outbox' ? '寄出的信' : '收到的信';
    document.getElementById('env-view-text').textContent = letter.content;
    document.getElementById('env-edit-input').value = letter.content;
    document.getElementById('env-view-content').style.display = 'block';
    document.getElementById('env-view-edit').style.display = 'none';
    document.getElementById('env-view-edit-btn').style.display = 'inline-flex';
    document.getElementById('env-view-save-btn').style.display = 'none';
    showModal(document.getElementById('envelope-view-modal'));
};

window.toggleEnvEdit = function() {
    const contentEl = document.getElementById('env-view-content'), editEl = document.getElementById('env-view-edit');
    const editBtn = document.getElementById('env-view-edit-btn'), saveBtn = document.getElementById('env-view-save-btn');
    const isEditing = editEl.style.display !== 'none';
    if (isEditing) { contentEl.style.display = 'block'; editEl.style.display = 'none'; editBtn.textContent = '编辑'; saveBtn.style.display = 'none'; }
    else { contentEl.style.display = 'none'; editEl.style.display = 'block'; editBtn.textContent = '取消'; saveBtn.style.display = 'inline-flex'; }
};

window.saveEnvEdit = function() {
    const newContent = document.getElementById('env-edit-input').value.trim();
    if (!newContent) { showNotification('内容不能为空', 'warning'); return; }
    const letters = editingEnvSection === 'outbox' ? envelopeData.outbox : envelopeData.inbox;
    const letter = letters.find(l => l.id === editingEnvId);
    if (letter) { letter.content = newContent; saveEnvelopeData(); document.getElementById('env-view-text').textContent = newContent; showNotification('已保存修改', 'success'); toggleEnvEdit(); }
};

window.closeEnvViewModal = function() { hideModal(document.getElementById('envelope-view-modal')); };

window.deleteEnvLetter = function(event, section, id) {
    event.stopPropagation();
    if (!confirm('确定要删除这封信吗？')) return;
    if (section === 'outbox') envelopeData.outbox = envelopeData.outbox.filter(l => l.id !== id);
    else envelopeData.inbox = envelopeData.inbox.filter(l => l.id !== id);
    saveEnvelopeData(); renderEnvelopeLists(); showNotification('已删除', 'success');
};

window.openNewEnvelopeForm = function() {
    document.getElementById('env-outbox-section').style.display = 'none';
    document.getElementById('env-inbox-section').style.display = 'none';
    document.getElementById('env-main-close-btn').style.display = 'none';
    document.getElementById('env-compose-title').textContent = '写一封信';
    document.getElementById('envelope-input').value = '';
    document.getElementById('env-send-to-chat').checked = false;
    document.getElementById('env-compose-form').style.display = 'block';
};

window.cancelEnvelopeCompose = function() {
    document.getElementById('env-compose-form').style.display = 'none';
    document.getElementById('env-main-close-btn').style.display = 'flex';
    if (currentEnvTab === 'outbox') document.getElementById('env-outbox-section').style.display = 'block';
    else document.getElementById('env-inbox-section').style.display = 'block';
};

function handleSendEnvelope() {
    const text = document.getElementById('envelope-input').value.trim();
    if (!text) { showNotification('信件内容不能为空', 'warning'); return; }

    // 自定义回信时间：秒数 → 毫秒
    const seconds = Math.max(5, parseInt(document.getElementById('env-custom-reply-seconds')?.value || '36000', 10));
    const replyTime = Date.now() + seconds * 1000;

    if (document.getElementById('env-send-to-chat').checked) {
        addMessage({ id: Date.now(), sender: 'user', text: `【寄出的信】\n${text}`, timestamp: new Date(), status: 'sent', type: 'normal' });
    }
    const newId = 'env_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    envelopeData.outbox.push({ id: newId, content: text, sentTime: Date.now(), replyTime, status: 'pending' });
    saveEnvelopeData();
    cancelEnvelopeCompose();
    switchEnvTab('outbox');
    showNotification(`信件已寄出，预计 ${Math.round(seconds / 60)} 分钟后回信`, 'success');
}

/* 启动定时检查 */
if (!partnerLetterTimer) {
    partnerLetterTimer = setInterval(() => { if (typeof checkEnvelopeStatus === 'function') checkEnvelopeStatus(); }, 60000);
}

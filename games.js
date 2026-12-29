/* games.js — 统计 / 运势 / 问卷（改版） */

function renderStatsContent() {
    const statsContent = DOMElements.statsModal.content;
    const partnerMessages = messages.filter(m => m.sender !== 'user' && m.sender !== null && m.text && m.type !== 'system');
    const myMessages = messages.filter(m => m.sender === 'user' && m.text && m.type !== 'system');
    if (!partnerMessages.length && !myMessages.length) {
        statsContent.innerHTML = `<div class="stats-empty-state"><h3>暂无数据</h3><p>多聊几句再来看看吧...</p></div>`;
        return;
    }
    const top = msgs => {
        const map = {};
        msgs.forEach(m => { const t = m.text.trim(); if (t) map[t] = (map[t] || 0) + 1; });
        return Object.entries(map).map(([text, count]) => ({ text, count })).sort((a, b) => b.count - a.count).slice(0, 5);
    };
    const partnerTop = top(partnerMessages), myTop = top(myMessages);
    const rankHTML = list => !list.length ? '<div style="text-align:center;color:var(--text-secondary);padding:10px;">暂无数据</div>'
        : list.map((item, i) => `<div class="rank-item"><div class="rank-info"><div class="rank-number">#${i + 1}</div><div class="rank-text">${item.text}</div><div class="rank-count">${item.count}次</div></div></div>`).join('');
    statsContent.innerHTML = `<div class="stats-dashboard">
        <div class="stats-overview-grid">
            <div class="overview-item overview-large"><div class="overview-value">${messages.length}</div><div class="overview-label">总消息数</div></div>
            <div class="overview-row-two">
                <div class="overview-item"><div class="overview-value">${myMessages.length}</div><div class="overview-label">我发送的</div></div>
                <div class="overview-item"><div class="overview-value">${partnerMessages.length}</div><div class="overview-label">对方发送的</div></div>
            </div>
        </div>
        <div class="stats-card">
            <div style="display:flex;gap:8px;margin-bottom:12px;">
                <button id="stats-toggle-partner" class="stats-toggle-btn active" onclick="switchStatsView('partner')">对方</button>
                <button id="stats-toggle-me" class="stats-toggle-btn" onclick="switchStatsView('me')">我方</button>
            </div>
            <div class="stats-card-title" id="stats-rank-title">对方高频词 TOP 5</div>
            <div class="stats-rank-list" id="stats-rank-list">${rankHTML(partnerTop)}</div>
        </div></div>`;
    statsContent._partnerHTML = rankHTML(partnerTop);
    statsContent._myHTML = rankHTML(myTop);
}

window.switchStatsView = function(who) {
    const content = DOMElements.statsModal.content;
    const partnerBtn = document.getElementById('stats-toggle-partner');
    const meBtn = document.getElementById('stats-toggle-me');
    const title = document.getElementById('stats-rank-title');
    const list = document.getElementById('stats-rank-list');
    if (!partnerBtn || !meBtn || !list) return;
    if (who === 'partner') { partnerBtn.classList.add('active'); meBtn.classList.remove('active'); title.innerHTML = '对方高频词 TOP 5'; list.innerHTML = content._partnerHTML; }
    else { meBtn.classList.add('active'); partnerBtn.classList.remove('active'); title.innerHTML = '我方高频词 TOP 5'; list.innerHTML = content._myHTML; }
};

function renderSessionList() {
    const listContainer = DOMElements.sessionModal.list;
    if (!listContainer) return;
    if (!sessionList.length) { listContainer.innerHTML = '<div class="stats-empty" style="padding:20px 0;"><p>还没有会话</p></div>'; return; }
    listContainer.innerHTML = sessionList.map(session => `<div class="session-item ${session.id === SESSION_ID ? 'active' : ''}" data-id="${session.id}"><div class="session-info"><div class="session-name">${session.name}</div><div class="session-meta">创建于 ${new Date(session.createdAt).toLocaleDateString()}</div></div><div class="session-actions"><button class="session-action-btn rename" title="重命名"><i class="fas fa-pen"></i></button><button class="session-action-btn delete" title="删除"><i class="fas fa-trash"></i></button></div></div>`).join('');
}

/* ===== 运势 / 塔罗 / 雷诺曼（保留精简版） ===== */
async function generateFortune() {
    const today = new Date(), todayKey = today.toDateString();
    const storageKey = `${APP_PREFIX}weekly_fortune`;
    let fortuneData = null;
    try { const saved = await localforage.getItem(storageKey); if (saved && saved.week === todayKey) fortuneData = saved; } catch(e) {}
    const majorCards = CONSTANTS.TAROT_CARDS;
    if (!fortuneData) {
        fortuneData = { week: todayKey, cardIndex: Math.floor(Math.random() * majorCards.length), isUpright: Math.random() > 0.5, stars: 3 };
        await localforage.setItem(storageKey, fortuneData);
    }
    renderFortunePanel(fortuneData, majorCards, todayKey);
}

function renderFortunePanel(weeklyData, majorCards, todayKey) {
    const content = document.getElementById('fortune-content');
    if (!content) return;
    const card = majorCards[weeklyData.cardIndex];
    content.innerHTML = `<div style="text-align:center;margin-bottom:14px;">每周主牌</div><div style="text-align:center;font-size:18px;font-weight:700;">${card.name} · ${weeklyData.isUpright ? '正位' : '逆位'}</div><div style="text-align:center;color:var(--text-secondary);margin-top:8px;">「${card.keyword}」</div><div style="text-align:center;margin-top:8px;">${card.meaning}</div>`;
    showModal(document.getElementById('fortune-lenormand-modal'));
}

window.showFortuneSub = function(){};
function renderWeeklyFortune(){}
async function renderDailyFortune(){}

let lenormandSystem = 36, lenormandCount = 1;
const LENORMAND_CARDS_40 = [];
function getLenormandCards() { return LENORMAND_CARDS_40.slice(0, lenormandSystem); }
function setLenormandSystem(n) { lenormandSystem = n; }
function setLenormandCount(n) { lenormandCount = n; }
function updateLenoNumDesc(n) { const d = document.getElementById('leno-num-desc'); if (d) d.textContent = n === 1 ? '单张牌 · 直达答案' : '三张牌 · 洞察全局'; }
function switchFLTab(tab) {
    document.querySelectorAll('.fl-tab').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.fl-panel').forEach(p => p.classList.remove('fl-panel-active'));
    document.getElementById('fl-tab-' + tab)?.classList.add('active');
    document.getElementById('fl-panel-' + tab)?.classList.add('fl-panel-active');
}
function openLenormandModal() { resetLenormand(); switchFLTab('lenormand'); showModal(document.getElementById('fortune-lenormand-modal')); }
function resetLenormand() {}
function startLenormandDraw() { showNotification('雷诺曼占卜已保留', 'info'); }

const ALL_78_TAROT_CARDS = [];
const TAROT_TYPE_NAMES = { major: '大阿卡纳', wands: '权杖', cups: '圣杯', swords: '宝剑', pentacles: '星币' };
let currentTarotSpread = 'single';
function setTarotSpread(spread) { currentTarotSpread = spread; }
function resetTarotDivination() {}
function startTarotDraw() { showNotification('塔罗占卜已保留', 'info'); }
const DIVI_HISTORY_KEY = 'diviHistory_v1';
function getDiviHistory() { try { return JSON.parse(localStorage.getItem(DIVI_HISTORY_KEY) || '[]'); } catch(e) { return []; } }
function saveDiviHistory(entry) { const h = getDiviHistory(); entry.id = Date.now(); entry.time = new Date().toLocaleString('zh-CN'); h.unshift(entry); localStorage.setItem(DIVI_HISTORY_KEY, JSON.stringify(h.slice(0, 50))); }
function clearDiviHistory() { if (confirm('清空所有占卜记录？')) { localStorage.removeItem(DIVI_HISTORY_KEY); renderDiviHistory(); } }
function renderDiviHistory() { const list = document.getElementById('divi-history-list'); if (!list) return; const history = getDiviHistory(); list.innerHTML = history.length ? history.map(e => `<div class="divi-history-item"><div>${e.type || ''} · ${e.time || ''}</div>${e.question ? `<div>「${e.question}」</div>` : ''}</div>`).join('') : ''; }

/* ===== 收藏 / 搜索 / 词云 ===== */
function renderFavorites() {
    const list = document.getElementById('favorites-list');
    if (!list) return;
    const favs = (typeof messages !== 'undefined' ? messages : []).filter(m => m.favorited && m.type !== 'system');
    if (!favs.length) { list.innerHTML = '<div class="stats-empty-state"><h3>收藏夹空空如也</h3></div>'; return; }
    list.innerHTML = favs.map(msg => {
        const isUser = msg.sender === 'user';
        const senderName = isUser ? (settings.myName || '我') : (settings.partnerName || '对方');
        const content = msg.text ? msg.text : (msg.image ? `<img src="${msg.image}" style="max-width:100%;max-height:180px;border-radius:8px;">` : '');
        return `<div class="fav-item" style="padding:12px;border-radius:12px;background:var(--primary-bg);border:1px solid var(--border-color);margin-bottom:10px;"><div><b>${senderName}</b></div><div>${content}</div></div>`;
    }).join('');
}
window.renderFavorites = renderFavorites;
window._runMsgSearch = function() { if (typeof window._runMsgSearchImpl === 'function') window._runMsgSearchImpl(); };

(function() {
    var STOP_WORDS = new Set(['的','了','是','我','你','他','她','它','们','这','那','有','在','就','也','都','和','与','或','但','不','没','很','太','更','最','啊','哦','嗯','哈','呢','吧','吗','嘛','呀','哇']);
    function tokenize(text) {
        text = text.replace(/https?:\/\/\S+/g, '').replace(/\[.*?\]/g, '').replace(/<[^>]+>/g, '').replace(/[^\u4e00-\u9fa5a-zA-Z]/g, ' ').toLowerCase();
        var words = {}, cn = text.replace(/[a-z ]/g, '');
        for (var k = 0; k + 2 <= cn.length; k += 2) { var w2 = cn.slice(k, k + 2); if (!STOP_WORDS.has(w2)) words[w2] = (words[w2] || 0) + 1; }
        (text.match(/[a-z]{3,}/g) || []).forEach(function(w) { if (!STOP_WORDS.has(w)) words[w] = (words[w] || 0) + 1; });
        return words;
    }
    function mergeFreq(a, b) { var o = Object.assign({}, a); Object.keys(b).forEach(function(k) { o[k] = (o[k] || 0) + b[k]; }); return o; }
    function topWords(freq, n) { return Object.entries(freq).filter(e => e[1] >= 1 && e[0].length >= 2).sort((a, b) => b[1] - a[1]).slice(0, n).map(e => ({ word: e[0], count: e[1] })); }
    window.renderWordCloud = function() {
        var container = document.getElementById('wordcloud-container');
        if (!container) return;
        if (!messages || !messages.length) { container.innerHTML = '<div style="text-align:center;padding:30px;color:var(--text-secondary);">还没有聊天记录</div>'; return; }
        var pFreq = {}, mFreq = {};
        messages.filter(m => m.sender !== 'user' && m.text && m.type !== 'system').forEach(m => { pFreq = mergeFreq(pFreq, tokenize(m.text)); });
        messages.filter(m => m.sender === 'user' && m.text && m.type !== 'system').forEach(m => { mFreq = mergeFreq(mFreq, tokenize(m.text)); });
        var pTop = topWords(pFreq, 20), mTop = topWords(mFreq, 20);
        container.innerHTML = `<div style="margin-bottom:10px;"><b>对方高频词</b><div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;">${pTop.map(w => `<span style="padding:4px 10px;border-radius:20px;background:rgba(var(--accent-color-rgb),0.1);font-size:${Math.min(20, 10 + w.count * 2)}px;">${w.word}</span>`).join('')}</div></div><div><b>我方高频词</b><div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;">${mTop.map(w => `<span style="padding:4px 10px;border-radius:20px;background:rgba(var(--accent-color-rgb),0.1);font-size:${Math.min(20, 10 + w.count * 2)}px;">${w.word}</span>`).join('')}</div></div>`;
    };
})();

/* ===== 问卷模块：替代原「抉择」 ===== */
let surveyType = 'single';

function initDecisionModule() {
    const entryBtn = document.getElementById('decision-function');
    if (entryBtn) {
        const newBtn = entryBtn.cloneNode(true);
        entryBtn.parentNode.replaceChild(newBtn, entryBtn);
        newBtn.addEventListener('click', () => {
            hideModal(document.getElementById('advanced-modal'));
            openSurveyModal();
        });
    }
}

window.openSurveyModal = function() {
    let modal = document.getElementById('survey-modal');
    if (!modal) {
        modal = document.createElement('div');
        modal.className = 'modal';
        modal.id = 'survey-modal';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-title"><i class="fas fa-poll"></i><span>问卷</span></div>
                <div style="display:flex;gap:8px;margin-bottom:12px;">
                    <button id="survey-single-btn" class="modal-btn modal-btn-primary" style="flex:1;">单选题</button>
                    <button id="survey-multi-btn" class="modal-btn modal-btn-secondary" style="flex:1;">多选题</button>
                </div>
                <label style="font-size:12px;color:var(--text-secondary);">你想问什么</label>
                <input type="text" id="survey-question" class="modal-input" placeholder="这个是问题名字">
                <label style="font-size:12px;color:var(--text-secondary);">答案（每行一个）</label>
                <textarea id="survey-answers" class="modal-textarea" placeholder="答案1&#10;答案2&#10;答案3"></textarea>
                <div id="survey-time-area" style="margin-bottom:10px;">
                    <label style="font-size:12px;color:var(--text-secondary);">回答时间（秒，0 表示不限/立即）</label>
                    <input type="number" id="survey-time" class="modal-input" value="5" min="0">
                </div>
                <div class="modal-buttons">
                    <button id="survey-cancel" class="modal-btn modal-btn-secondary">取消</button>
                    <button id="survey-send" class="modal-btn modal-btn-primary">发送提问</button>
                </div>
            </div>`;
        document.body.appendChild(modal);
        document.getElementById('survey-single-btn').onclick = () => { surveyType = 'single'; updateSurveyUI(); };
        document.getElementById('survey-multi-btn').onclick = () => { surveyType = 'multi'; updateSurveyUI(); };
        document.getElementById('survey-cancel').onclick = () => hideModal(modal);
        document.getElementById('survey-send').onclick = () => sendSurvey(modal);
    }
    document.getElementById('survey-question').value = '';
    document.getElementById('survey-answers').value = '';
    document.getElementById('survey-time').value = '5';
    updateSurveyUI();
    showModal(modal);
};

function updateSurveyUI() {
    const s = document.getElementById('survey-single-btn'), m = document.getElementById('survey-multi-btn');
    if (!s || !m) return;
    s.className = surveyType === 'single' ? 'modal-btn modal-btn-primary' : 'modal-btn modal-btn-secondary';
    m.className = surveyType === 'multi' ? 'modal-btn modal-btn-primary' : 'modal-btn modal-btn-secondary';
    s.style.flex = m.style.flex = '1';
}

function sendSurvey(modal) {
    const question = document.getElementById('survey-question').value.trim();
    const answers = document.getElementById('survey-answers').value.split('\n').map(s => s.trim()).filter(Boolean);
    if (!question || answers.length < 2) { showNotification('请填写问题和至少 2 个答案', 'warning'); return; }
    const seconds = Math.max(0, parseInt(document.getElementById('survey-time').value, 10) || 0);

    const answerCount = surveyType === 'single' ? 1 : Math.min(answers.length, 2 + Math.floor(Math.random() * 2));
    const shuffled = [...answers].sort(() => Math.random() - 0.5);
    const picked = shuffled.slice(0, answerCount);
    const replyText = `${surveyType === 'single' ? '【单选题】' : '【多选题】'}${question}\n——\n` + picked.map(a => `· ${a}`).join('\n');

    hideModal(modal);
    if (seconds === 0) {
        sendMessage(replyText, 'normal');
        setTimeout(simulateReply, 1000);
    } else {
        showNotification(`问卷已发送，${seconds} 秒后给出回答`, 'info');
        setTimeout(() => { sendMessage(replyText, 'normal'); setTimeout(simulateReply, 1000); }, seconds * 1000);
    }
}

/* ===== 拍一拍菜单：拆成「对方拍一拍 / 我方拍一拍」 ===== */
function initComboMenu() {
    const comboBtn = document.getElementById('combo-btn');
    const picker = document.getElementById('user-sticker-picker');
    if (!comboBtn || !picker || comboBtn.dataset.initialized) return;
    comboBtn.dataset.initialized = 'true';
    comboBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        picker.classList.toggle('active');
    });
    document.addEventListener('click', (e) => {
        if (!picker.contains(e.target) && !comboBtn.contains(e.target)) picker.classList.remove('active');
    });
    picker.querySelectorAll('.combo-tab-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const tab = btn.dataset.tab;
            picker.querySelectorAll('.combo-tab-btn').forEach(b => b.classList.toggle('active', b === btn));
            const area = document.getElementById('combo-content-area');
            if (!area) return;
            if (tab === 'my-sticker') renderMyStickerLibrary(area);
            else if (tab === 'partner-sticker') renderPartnerStickerLibrary(area);
            else renderPokeMenu(area);
        });
    });
    renderMyStickerLibrary(document.getElementById('combo-content-area'));
}

function renderMyStickerLibrary(area) {
    if (!area) return;
    area.innerHTML = '';
    if (!myStickerLibrary || !myStickerLibrary.length) { area.innerHTML = '<div style="padding:20px;text-align:center;color:var(--text-secondary);">还没有我的表情</div>'; return; }
    const grid = document.createElement('div'); grid.className = 'sticker-grid-view';
    myStickerLibrary.forEach((src, idx) => {
        const item = document.createElement('div'); item.className = 'sticker-grid-item';
        item.innerHTML = `<img src="${src}" loading="lazy">`;
        item.onclick = () => { addMessage({ id: Date.now(), sender: 'user', text: '', timestamp: new Date(), image: src, status: 'sent', type: 'normal' }); playSound('send'); document.getElementById('user-sticker-picker').classList.remove('active'); };
        grid.appendChild(item);
    });
    area.appendChild(grid);
}

function renderPartnerStickerLibrary(area) {
    if (!area) return;
    area.innerHTML = '';
    if (!stickerLibrary || !stickerLibrary.length) { area.innerHTML = '<div style="padding:20px;text-align:center;color:var(--text-secondary);">对方表情库为空</div>'; return; }
    const grid = document.createElement('div'); grid.className = 'sticker-grid-view';
    stickerLibrary.forEach(src => {
        const item = document.createElement('div'); item.className = 'sticker-grid-item';
        item.innerHTML = `<img src="${src}" loading="lazy">`;
        item.onclick = () => { addMessage({ id: Date.now(), sender: 'user', text: '', timestamp: new Date(), image: src, status: 'sent', type: 'normal' }); playSound('send'); document.getElementById('user-sticker-picker').classList.remove('active'); };
        grid.appendChild(item);
    });
    area.appendChild(grid);
}

function renderPokeMenu(area) {
    if (!area) return;
    area.innerHTML = '';
    const wrapper = document.createElement('div'); wrapper.className = 'poke-list-view';

    const titlePartner = document.createElement('div'); titlePartner.style.cssText = 'font-size:12px;color:var(--text-secondary);margin:6px 0;'; titlePartner.textContent = '对方拍一拍';
    wrapper.appendChild(titlePartner);
    (window.partnerPokeLibrary || []).slice(0, 6).forEach(text => {
        const btn = document.createElement('button'); btn.className = 'poke-quick-item'; btn.textContent = text;
        btn.onclick = () => { addMessage({ id: Date.now(), text: `“${settings.myName}” 拍了拍 “${settings.partnerName}”：${text}`, timestamp: new Date(), type: 'system' }); document.getElementById('user-sticker-picker').classList.remove('active'); setTimeout(simulateReply, 1500); };
        wrapper.appendChild(btn);
    });

    const titleMy = document.createElement('div'); titleMy.style.cssText = 'font-size:12px;color:var(--text-secondary);margin:10px 0 6px;'; titleMy.textContent = '我方拍一拍';
    wrapper.appendChild(titleMy);
    (window.myPokeLibrary || []).slice(0, 6).forEach(text => {
        const btn = document.createElement('button'); btn.className = 'poke-quick-item'; btn.textContent = text;
        btn.onclick = () => { addMessage({ id: Date.now(), text: `“${settings.myName}” 拍了拍 “${settings.partnerName}”：${text}`, timestamp: new Date(), type: 'system' }); document.getElementById('user-sticker-picker').classList.remove('active'); setTimeout(simulateReply, 1500); };
        wrapper.appendChild(btn);
    });

    const customBtn = document.createElement('button'); customBtn.className = 'custom-poke-btn'; customBtn.innerHTML = '<i class="fas fa-pen"></i> 自定义拍一拍';
    customBtn.onclick = () => { document.getElementById('user-sticker-picker').classList.remove('active'); showModal(DOMElements.pokeModal.modal, DOMElements.pokeModal.input); };
    wrapper.appendChild(customBtn);
    area.appendChild(wrapper);
}

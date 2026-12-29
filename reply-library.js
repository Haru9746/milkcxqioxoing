/* reply-library.js — 回复库管理（改版） */
if (typeof customReplyGroups === 'undefined') window.customReplyGroups = [];
if (typeof replyGroupsEnabled === 'undefined') window.replyGroupsEnabled = false;
if (typeof customPokeGroups === 'undefined') window.customPokeGroups = [];
if (typeof customStatusGroups === 'undefined') window.customStatusGroups = [];
if (typeof kaomojiLibrary === 'undefined') window.kaomojiLibrary = [];
if (typeof partnerPokeLibrary === 'undefined') window.partnerPokeLibrary = [];
if (typeof myPokeLibrary === 'undefined') window.myPokeLibrary = [];

function _getGroupCtx(tab) {
    tab = tab || currentSubTab;
    if (tab === 'pokes_partner') {
        if (!window.customPokeGroupsPartner) window.customPokeGroupsPartner = [];
        return { groups: window.customPokeGroupsPartner, items: window.partnerPokeLibrary, itemLabel: '对方拍一拍' };
    }
    if (tab === 'pokes_my') {
        if (!window.customPokeGroupsMy) window.customPokeGroupsMy = [];
        return { groups: window.customPokeGroupsMy, items: window.myPokeLibrary, itemLabel: '我方拍一拍' };
    }
    if (tab === 'statuses') {
        if (!window.customStatusGroups) window.customStatusGroups = [];
        return { groups: window.customStatusGroups, items: customStatuses, itemLabel: '状态' };
    }
    if (tab === 'mottos') return { groups: [], items: customMottos, itemLabel: '格言' };
    if (tab === 'intros') return { groups: [], items: customIntros, itemLabel: '开场动画' };
    if (!window.customReplyGroups) window.customReplyGroups = [];
    return { groups: window.customReplyGroups, items: customReplies, itemLabel: '字卡' };
}

function _tabHasGroups(tab) {
    tab = tab || currentSubTab;
    return tab === 'custom' || tab === 'pokes_partner' || tab === 'pokes_my' || tab === 'statuses';
}

let _batchSelectedIndices = new Set();
let _batchModeActive = false;
let _batchModeTarget = 'custom';
let _searchVisible = false;
let _searchQuery = '';
let _searchDebounceTimer = null;
let _activeGroupFilter = null;

const GROUP_COLORS = ['#FF6B6B','#FF8E53','#FFC542','#51CF66','#20C997','#4DABF7','#748FFC','#DA77F2','#F783AC','#FF922B','#A9E34B','#38D9A9','#339AF0','#5C7CFA','#CC5DE8','#F06595','#868E96','#212529'];
const ICONS = {
    reply: '<i class="fas fa-comment"></i>', magic: '<i class="fas fa-magic"></i>', news: '<i class="fas fa-newspaper"></i>',
    folder: '<i class="fas fa-folder"></i>', search: '<i class="fas fa-search"></i>', batch: '<i class="fas fa-tasks"></i>',
    plus: '<i class="fas fa-plus"></i>', close: '<i class="fas fa-times"></i>', check: '<i class="fas fa-check"></i>',
    trash: '<i class="fas fa-trash-alt"></i>', edit: '<i class="fas fa-pen"></i>', eye: '<i class="fas fa-eye"></i>',
    eyeOff: '<i class="fas fa-eye-slash"></i>', tag: '<i class="fas fa-tag"></i>', filter: '<i class="fas fa-filter"></i>',
    dedup: '<i class="fas fa-clone"></i>', import: '<i class="fas fa-file-import"></i>', export: '<i class="fas fa-file-export"></i>',
    chevronD: '<i class="fas fa-chevron-down"></i>', chevronR: '<i class="fas fa-chevron-right"></i>',
    comment: '<i class="fas fa-comment-dots"></i>', hand: '<i class="fas fa-hand-paper"></i>', dot: '<i class="fas fa-circle"></i>',
    quote: '<i class="fas fa-quote-left"></i>', play: '<i class="fas fa-play"></i>', smile: '<i class="fas fa-smile"></i>',
    sticker: '<i class="fas fa-sticky-note"></i>', folderBig: '<i class="fas fa-folder-open"></i>', palette: '<i class="fas fa-palette"></i>',
    kaomoji: '<i class="fas fa-laugh-squint"></i>'
};

function _renderListContentOnly() {
    const list = document.getElementById('custom-replies-list');
    if (!list) return;
    const toolbar = document.getElementById('batch-ops-toolbar');
    Array.from(list.children).forEach(child => { if (child !== toolbar) child.remove(); });
    let itemsToRender = [], renderType = 'text';
    if (currentMajorTab === 'reply') {
        if (currentSubTab === 'custom') itemsToRender = customReplies;
        else if (currentSubTab === 'kaomoji') itemsToRender = window.kaomojiLibrary || [];
        else if (currentSubTab === 'emojis') { itemsToRender = CONSTANTS.REPLY_EMOJIS; renderType = 'emoji'; }
        else if (currentSubTab === 'stickers') { itemsToRender = stickerLibrary; renderType = 'image'; }
    } else if (currentMajorTab === 'atmosphere') {
        if (currentSubTab === 'pokes_partner') itemsToRender = window.partnerPokeLibrary || [];
        else if (currentSubTab === 'pokes_my') itemsToRender = window.myPokeLibrary || [];
        else if (currentSubTab === 'statuses') itemsToRender = customStatuses;
        else if (currentSubTab === 'mottos') itemsToRender = customMottos;
        else if (currentSubTab === 'intros') itemsToRender = customIntros;
    }
    if (renderType === 'emoji') { _renderEmojiTab(list, itemsToRender); return; }
    if (renderType === 'image') { _renderStickerTab(list, itemsToRender); return; }

    const q = _searchQuery.toLowerCase().trim();
    const filtered = q ? itemsToRender.filter(item => item.toLowerCase().includes(q)) : itemsToRender;
    if (!filtered.length) {
        list.innerHTML = renderEmptyState(q ? `未找到 "${q}"` : '列表空空如也');
        return;
    }
    if (_tabHasGroups()) _renderCardViewWithGroups(list, filtered);
    else _renderAtmosphereList(list, filtered);
}

let _rlRafId = null;
function renderReplyLibraryRaf() {
    if (_rlRafId) return;
    _rlRafId = requestAnimationFrame(() => { _rlRafId = null; renderReplyLibrary(); });
}

function renderReplyLibrary() {
    if (currentMajorTab === 'announcement') return;
    const list = document.getElementById('custom-replies-list');
    const titleEl = document.getElementById('cr-modal-title');
    if (!list) return;
    const currentConfig = LIBRARY_CONFIG[currentMajorTab];
    if (titleEl) titleEl.textContent = currentConfig.title;

    const subTabsContainer = document.getElementById('cr-sub-tabs');
    if (subTabsContainer) {
        subTabsContainer.innerHTML = currentConfig.tabs.map(tab => `<button class="reply-tab-btn ${currentSubTab === tab.id ? 'active' : ''}" data-id="${tab.id}" data-mode="${tab.mode}">${tab.name}</button>`).join('');
        subTabsContainer.querySelectorAll('.reply-tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                currentSubTab = btn.dataset.id;
                _batchModeActive = false; _batchSelectedIndices.clear();
                _activeGroupFilter = null; _searchVisible = false; _searchQuery = '';
                renderReplyLibrary();
            });
        });
    }

    list.innerHTML = '';
    list.className = 'content-list-area';
    const activeTabConfig = currentConfig.tabs.find(t => t.id === currentSubTab);
    if (activeTabConfig) list.classList.add(activeTabConfig.mode + '-mode');
    _renderModernToolbar();

    let itemsToRender = [], renderType = 'text';
    if (currentMajorTab === 'reply') {
        if (currentSubTab === 'custom') itemsToRender = customReplies;
        else if (currentSubTab === 'kaomoji') itemsToRender = window.kaomojiLibrary || [];
        else if (currentSubTab === 'emojis') { itemsToRender = CONSTANTS.REPLY_EMOJIS; renderType = 'emoji'; }
        else if (currentSubTab === 'stickers') { itemsToRender = stickerLibrary; renderType = 'image'; }
    } else if (currentMajorTab === 'atmosphere') {
        if (currentSubTab === 'pokes_partner') itemsToRender = window.partnerPokeLibrary || [];
        else if (currentSubTab === 'pokes_my') itemsToRender = window.myPokeLibrary || [];
        else if (currentSubTab === 'statuses') itemsToRender = customStatuses;
        else if (currentSubTab === 'mottos') itemsToRender = customMottos;
        else if (currentSubTab === 'intros') itemsToRender = customIntros;
    }
    if (renderType === 'emoji') { _renderEmojiTab(list, itemsToRender); return; }
    if (renderType === 'image') { _renderStickerTab(list, itemsToRender); return; }

    const q = _searchQuery.toLowerCase().trim();
    const filtered = q ? itemsToRender.filter(item => item.toLowerCase().includes(q)) : itemsToRender;
    if (!filtered.length) { list.innerHTML = renderEmptyState(q ? `未找到 "${q}"` : '列表空空如也'); return; }
    if (_tabHasGroups()) _renderCardViewWithGroups(list, filtered);
    else _renderAtmosphereList(list, filtered);
}

function _renderModernToolbar() {
    let toolbar = document.getElementById('batch-ops-toolbar');
    const isMainCustom = currentMajorTab === 'reply' && currentSubTab === 'custom';
    const isKaomoji = currentMajorTab === 'reply' && currentSubTab === 'kaomoji';
    const isEmoji = currentMajorTab === 'reply' && currentSubTab === 'emojis';
    const isStickersTab = currentMajorTab === 'reply' && currentSubTab === 'stickers';
    const hasGroupSupport = _tabHasGroups();
    const canBatch = isMainCustom || isKaomoji || isEmoji || isStickersTab;
    if (!toolbar) {
        toolbar = document.createElement('div');
        toolbar.id = 'batch-ops-toolbar';
        const listEl = document.getElementById('custom-replies-list');
        listEl.parentNode.insertBefore(toolbar, listEl);
    }
    toolbar.style.display = '';
    const ctx = _getGroupCtx();
    const totalItems = isMainCustom ? customReplies.length : isKaomoji ? (window.kaomojiLibrary || []).length : isEmoji ? CONSTANTS.REPLY_EMOJIS.length : isStickersTab ? stickerLibrary.length : 0;
    const selectedCount = _batchSelectedIndices.size;
    const addLabel = isMainCustom ? '新增字卡' : isKaomoji ? '新增颜文字' : isEmoji ? '新增 Emoji' : '新增';

    let groupFilterHtml = '';
    if (hasGroupSupport && ctx.groups && ctx.groups.length) {
        const allCount = ctx.items.length;
        const ungroupedCount = ctx.items.filter(item => !ctx.groups.some(g => g.items && g.items.includes(item))).length;
        groupFilterHtml = `<div id="group-filter-pills" style="display:flex;gap:6px;overflow-x:auto;padding:8px 15px 0;">`
            + `<button class="gfp-btn ${_activeGroupFilter === null ? 'gfp-active' : ''}" data-filter="all">全部 (${allCount})</button>`
            + `<button class="gfp-btn ${_activeGroupFilter === 'ungrouped' ? 'gfp-active' : ''}" data-filter="ungrouped">未分组 (${ungroupedCount})</button>`
            + ctx.groups.map(g => `<button class="gfp-btn ${_activeGroupFilter === g.id ? 'gfp-active' : ''}" data-filter="${g.id}">${g.name} (${(g.items||[]).filter(i=>ctx.items.includes(i)).length})</button>`).join('')
            + `</div>`;
    }

    let batchActionsHtml = '';
    if (_batchModeActive) {
        batchActionsHtml = `<div id="batch-action-bar" style="display:flex;align-items:center;gap:6px;padding:8px 15px;flex-wrap:wrap;">
            <button id="batch-select-all-btn">全选 (${totalItems})</button>
            <span style="font-size:12px;color:var(--text-secondary);flex:1;">已选 ${selectedCount} 条</span>
            ${hasGroupSupport ? '<button id="batch-group-btn">分组</button>' : ''}
            <button id="batch-disable-btn">屏蔽</button>
            <button id="batch-delete-btn">删除</button>
        </div>`;
    }

    toolbar.innerHTML = `
        <div style="display:flex;align-items:center;gap:8px;padding:10px 15px;border-bottom:1px solid var(--border-color);">
            <button class="toolbar-icon-btn ${_searchVisible ? 'active' : ''}" id="tb-search-btn" title="搜索">${ICONS.search}</button>
            ${hasGroupSupport ? `<button class="toolbar-icon-btn" id="tb-groups-btn" title="分组管理">${ICONS.folder}</button>` : ''}
            <button class="toolbar-icon-btn" id="tb-dedup-btn" title="一键去重">${ICONS.dedup}</button>
            <div style="flex:1;"></div>
            ${canBatch ? `<button class="toolbar-icon-btn ${_batchModeActive ? 'active' : ''}" id="tb-batch-btn" title="批量管理">${ICONS.batch}</button>` : ''}
            <button class="toolbar-icon-btn" id="tb-import-btn" title="导入">${ICONS.import}</button>
            <button class="toolbar-icon-btn" id="tb-export-btn" title="导出">${ICONS.export}</button>
        </div>
        ${_searchVisible ? `<div class="search-input-line"><input type="text" id="rl-search-input" value="${_searchQuery}" placeholder="搜索内容…"><button id="tb-search-clear">${ICONS.close}</button></div>` : ''}
        ${groupFilterHtml}
        ${batchActionsHtml}
    `;

    toolbar.querySelector('#tb-search-btn').onclick = () => { _searchVisible = !_searchVisible; if (!_searchVisible) _searchQuery = ''; renderReplyLibrary(); if (_searchVisible) setTimeout(() => document.getElementById('rl-search-input')?.focus(), 50); };
    if (_searchVisible) {
        const si = toolbar.querySelector('#rl-search-input');
        if (si) si.oninput = (e) => { clearTimeout(_searchDebounceTimer); _searchDebounceTimer = setTimeout(() => { _searchQuery = e.target.value; _renderListContentOnly(); }, 300); };
        toolbar.querySelector('#tb-search-clear').onclick = () => { _searchVisible = false; _searchQuery = ''; renderReplyLibrary(); };
    }
    if (hasGroupSupport) toolbar.querySelector('#tb-groups-btn')?.addEventListener('click', _showGroupManager);
    const tbBatch = toolbar.querySelector('#tb-batch-btn');
    if (tbBatch) tbBatch.onclick = () => { if (!canBatch) return; _batchModeActive = !_batchModeActive; _batchModeTarget = isStickersTab ? 'stickers' : isEmoji ? 'emojis' : isKaomoji ? 'kaomoji' : 'custom'; _batchSelectedIndices.clear(); renderReplyLibrary(); };
    toolbar.querySelector('#tb-dedup-btn')?.addEventListener('click', _runDedup);
    toolbar.querySelector('#tb-import-btn')?.addEventListener('click', () => document.getElementById('import-replies-input')?.click());
    toolbar.querySelector('#tb-export-btn')?.addEventListener('click', _showExportUI);
    toolbar.querySelectorAll('.gfp-btn').forEach(btn => btn.addEventListener('click', () => { const f = btn.dataset.filter; _activeGroupFilter = f === 'all' ? null : (f === 'ungrouped' ? 'ungrouped' : parseInt(f)); renderReplyLibrary(); }));

    if (_batchModeActive) {
        toolbar.querySelector('#batch-select-all-btn')?.addEventListener('click', () => {
            if (_batchSelectedIndices.size === totalItems) _batchSelectedIndices.clear();
            else for (let i = 0; i < totalItems; i++) _batchSelectedIndices.add(i);
            renderReplyLibrary();
        });
        toolbar.querySelector('#batch-group-btn')?.addEventListener('click', () => { if (_batchSelectedIndices.size) _showBatchGroupPicker(); });
        toolbar.querySelector('#batch-disable-btn')?.addEventListener('click', () => { if (_batchSelectedIndices.size) isStickersTab ? _batchToggleDisableStickers() : _batchToggleDisable(); });
        toolbar.querySelector('#batch-delete-btn')?.addEventListener('click', () => {
            if (!_batchSelectedIndices.size) return;
            if (!confirm(`确定删除选中的 ${_batchSelectedIndices.size} 条？`)) return;
            const indices = [..._batchSelectedIndices].sort((a,b) => b - a);
            indices.forEach(i => {
                if (isStickersTab) stickerLibrary.splice(i, 1);
                else if (isKaomoji) window.kaomojiLibrary.splice(i, 1);
                else if (isEmoji) customEmojis.splice(i, 1);
                else customReplies.splice(i, 1);
            });
            _batchSelectedIndices.clear(); throttledSaveData(); renderReplyLibrary(); showNotification('已删除', 'success');
        });
    }
}

function _renderCardViewWithGroups(list, items) {
    const ctx = _getGroupCtx();
    const groups = ctx.groups, sourceItems = ctx.items;
    const disabledSet = _getDisabledItemsSet();
    const indexMap = new Map(); sourceItems.forEach((r, i) => { if (!indexMap.has(r)) indexMap.set(r, i); });
    const itemsWithIdx = items.map(text => ({ text, idx: indexMap.has(text) ? indexMap.get(text) : -1 }));
    if (_activeGroupFilter === null) {
        if (!groups || !groups.length) { _renderCardList(list, itemsWithIdx, disabledSet); return; }
        const inGroup = new Set();
        groups.forEach(g => {
            const groupItems = (g.items || []).map(t => ({ text: t, idx: sourceItems.indexOf(t) })).filter(x => x.idx >= 0 && items.includes(x.text));
            groupItems.forEach(x => inGroup.add(x.idx));
            _renderGroupBlock(list, g, groupItems, disabledSet);
        });
        const ungrouped = itemsWithIdx.filter(x => !inGroup.has(x.idx));
        if (ungrouped.length) _renderGroupBlock(list, { id: '__ungrouped', name: '未分组', color: '#868E96', disabled: false }, ungrouped, disabledSet, true);
    } else if (_activeGroupFilter === 'ungrouped') {
        const inGroup = new Set(); if (groups) groups.forEach(g => (g.items || []).forEach(t => { const i = sourceItems.indexOf(t); if (i >= 0) inGroup.add(i); }));
        const ungrouped = itemsWithIdx.filter(x => !inGroup.has(x.idx));
        if (!ungrouped.length) list.innerHTML = renderEmptyState('所有内容均已分组'); else _renderCardList(list, ungrouped, disabledSet);
    } else {
        const g = groups.find(g => g.id === _activeGroupFilter);
        if (!g) { list.innerHTML = renderEmptyState('分组不存在'); return; }
        const filtered = itemsWithIdx.filter(x => (g.items || []).includes(x.text));
        if (!filtered.length) list.innerHTML = renderEmptyState('此分组暂无内容'); else _renderCardList(list, filtered, disabledSet);
    }
}

function _renderGroupBlock(list, group, groupItems, disabledSet, isUngrouped = false) {
    const section = document.createElement('div');
    section.className = 'rl-group-block';
    const isCollapsed = group._collapsed || false;
    const isDisabled = group.disabled;
    const colorDot = group.color || '#868E96';
    section.innerHTML = `<div class="rl-group-header${isCollapsed ? ' collapsed' : ''}" id="grp-hdr-${group.id}"><div class="rl-group-tag" id="grp-tag-${group.id}"><span style="width:8px;height:8px;border-radius:50%;background:${colorDot};"></span><span style="font-size:12px;font-weight:700;color:${colorDot};">${group.name}</span></div><span style="font-size:11px;color:var(--text-secondary);">${groupItems.length} 条</span><div style="flex:1;"></div>${!isUngrouped ? `<button class="grp-edit-btn">${ICONS.edit}</button>` : ''}<div class="grp-chevron">${ICONS.chevronD}</div></div><div class="rl-group-body" id="grp-body-${group.id}" style="display:${isCollapsed ? 'none' : 'block'};"></div>`;
    list.appendChild(section);
    const body = section.querySelector(`#grp-body-${group.id}`);
    if (!groupItems.length) body.innerHTML = `<div style="padding:18px;text-align:center;font-size:12px;color:var(--text-secondary);">此分组暂无内容</div>`;
    else _renderCardList(body, groupItems, disabledSet);

    section.querySelector(`#grp-hdr-${group.id}`).addEventListener('click', e => {
        if (e.target.closest('.grp-edit-btn') || e.target.closest(`#grp-tag-${group.id}`)) return;
        group._collapsed = !group._collapsed; body.style.display = group._collapsed ? 'none' : 'block';
    });
    const tag = section.querySelector(`#grp-tag-${group.id}`);
    if (tag && !isUngrouped) tag.addEventListener('click', e => { e.stopPropagation(); group.disabled = !group.disabled; throttledSaveData(); renderReplyLibrary(); });
    section.querySelector('.grp-edit-btn')?.addEventListener('click', e => { e.stopPropagation(); _showGroupEditor(group, _getGroupCtx()); });
}

const _CARD_PAGE_SIZE = 80;
function _renderCardList(container, itemsWithIdx, disabledSet) {
    const total = itemsWithIdx.length, toRender = itemsWithIdx.slice(0, _CARD_PAGE_SIZE), remaining = total - toRender.length;
    const frag = document.createDocumentFragment();
    toRender.forEach(({ text, idx }) => frag.appendChild(_createCard(text, idx, disabledSet)));
    if (remaining > 0) {
        const btn = document.createElement('button');
        btn.textContent = `显示剩余 ${remaining} 条`;
        btn.onclick = () => { btn.remove(); const more = document.createDocumentFragment(); itemsWithIdx.slice(_CARD_PAGE_SIZE).forEach(({ text, idx }) => more.appendChild(_createCard(text, idx, disabledSet))); container.appendChild(more); };
        frag.appendChild(btn);
    }
    container.appendChild(frag);
}

function _createCard(item, index, disabledSet) {
    const div = document.createElement('div');
    div.className = 'rl-card';
    const isDisabled = disabledSet && disabledSet.has(item);
    const isSelected = _batchSelectedIndices.has(index);
    const itemParts = item.split('|');
    const displayText = itemParts.length > 1 ? `<span>${itemParts[0]}</span><span style="font-size:11px;opacity:.6;display:block;">${itemParts[1]}</span>` : `<span>${item}</span>`;
    if (_batchModeActive) {
        div.className = 'rl-card' + (isSelected ? ' rl-selected' : '');
        div.innerHTML = `<div class="rl-batch-check" style="border:1.5px solid ${isSelected ? 'var(--accent-color)' : 'var(--border-color)'};background:${isSelected ? 'var(--accent-color)' : 'transparent'};">${isSelected ? '<i class="fas fa-check"></i>' : ''}</div><div style="flex:1;${isDisabled ? 'opacity:.4;' : ''}">${displayText}</div>`;
        div.addEventListener('click', () => { _batchSelectedIndices.has(index) ? _batchSelectedIndices.delete(index) : _batchSelectedIndices.add(index); renderReplyLibrary(); });
        return div;
    }
    div.innerHTML = `<div style="flex:1;${isDisabled ? 'opacity:.4;text-decoration:line-through;' : ''}">${displayText}</div><div class="rl-card-actions"><button class="rl-act-btn ${isDisabled ? 'active' : ''}" data-action="disable">${isDisabled ? ICONS.eye : ICONS.eyeOff}</button><button class="rl-act-btn" data-action="tag">${ICONS.tag}</button><button class="rl-act-btn" data-action="edit">${ICONS.edit}</button><button class="rl-act-btn danger" data-action="delete">${ICONS.trash}</button></div>`;
    div.querySelector('[data-action="delete"]').onclick = (e) => { e.stopPropagation(); deleteItem(index); };
    div.querySelector('[data-action="edit"]').onclick = (e) => { e.stopPropagation(); editItem(index, item); };
    div.querySelector('[data-action="disable"]').onclick = (e) => { e.stopPropagation(); _toggleItemDisable(item); };
    div.querySelector('[data-action="tag"]').onclick = (e) => { e.stopPropagation(); _showSingleItemGroupPicker(item, _getGroupCtx()); };
    return div;
}

function _renderAtmosphereList(list, items) {
    const disabledSet = _getDisabledItemsSet();
    const indexMaps = { pokes_partner: new Map((window.partnerPokeLibrary||[]).map((r,i)=>[r,i])), pokes_my: new Map((window.myPokeLibrary||[]).map((r,i)=>[r,i])), statuses: new Map(customStatuses.map((r,i)=>[r,i])), mottos: new Map(customMottos.map((r,i)=>[r,i])), intros: new Map(customIntros.map((r,i)=>[r,i])) };
    const frag = document.createDocumentFragment();
    items.forEach((item, idx) => {
        const realIdx = (indexMaps[currentSubTab] || { get: () => idx }).get(item) ?? idx;
        const div = document.createElement('div');
        div.className = 'custom-reply-item';
        div.innerHTML = `<span class="custom-reply-text">${item.replace('|','<br><small style="opacity:.65">')}</span><div class="custom-reply-actions"><button class="reply-action-mini edit-btn">${ICONS.edit}</button><button class="reply-action-mini delete-btn">${ICONS.trash}</button></div>`;
        div.querySelector('.delete-btn').onclick = () => deleteItem(realIdx);
        div.querySelector('.edit-btn').onclick = () => editItem(realIdx, item);
        frag.appendChild(div);
    });
    list.appendChild(frag);
}

function _renderEmojiTab(list, itemsToRender) {
    if (!itemsToRender.length && !customEmojis.length) { list.innerHTML = renderEmptyState('暂无 Emoji'); return; }
    itemsToRender.forEach(item => { const d = document.createElement('div'); d.className = 'emoji-item'; d.textContent = item; list.appendChild(d); });
    if (customEmojis.length) {
        const sep = document.createElement('div'); sep.style.cssText = 'grid-column:1/-1;font-size:11px;color:var(--text-secondary);padding:4px 2px;border-top:1px dashed var(--border-color);'; sep.textContent = '— 自定义 —'; list.appendChild(sep);
        customEmojis.forEach((item, idx) => {
            const d = document.createElement('div'); d.className = 'emoji-item'; d.style.position = 'relative';
            d.innerHTML = `<span>${item}</span><span class="emoji-custom-del">×</span>`;
            d.querySelector('.emoji-custom-del').onclick = e => { e.stopPropagation(); customEmojis.splice(idx, 1); throttledSaveData(); renderReplyLibrary(); };
            list.appendChild(d);
        });
    }
}

function _renderStickerTab(list, itemsToRender) {
    const disabledSet = _getDisabledStickerItemsSet();
    itemsToRender.forEach((item, index) => {
        const div = document.createElement('div');
        const isDisabled = disabledSet.has(item);
        const isSelected = _batchModeActive && _batchSelectedIndices.has(index);
        div.className = `sticker-item${isDisabled ? ' sticker-disabled' : ''}${isSelected ? ' sticker-batch-selected' : ''}`;
        div.innerHTML = `<img src="${item}" loading="lazy"><div class="sticker-batch-check">✓</div><div class="sticker-delete-btn"><i class="fas fa-times"></i></div>`;
        div.addEventListener('click', () => { if (!_batchModeActive) return; isSelected ? _batchSelectedIndices.delete(index) : _batchSelectedIndices.add(index); renderReplyLibrary(); });
        div.querySelector('.sticker-delete-btn').addEventListener('click', e => { e.stopPropagation(); if (confirm('删除此表情？')) { stickerLibrary.splice(index, 1); _batchSelectedIndices.clear(); throttledSaveData(); renderReplyLibrary(); } });
        list.appendChild(div);
    });
}

function _getDisabledItemsSet() { try { return new Set(JSON.parse(localStorage.getItem('disabledReplyItems') || '[]')); } catch { return new Set(); } }
function _getDisabledStickerItemsSet() { try { return new Set(JSON.parse(localStorage.getItem('disabledStickerItems') || '[]')); } catch { return new Set(); } }
function _saveDisabledStickerItemsSet(set) { localStorage.setItem('disabledStickerItems', JSON.stringify([...set])); }
function _saveDisabledItemsSet(set) { localStorage.setItem('disabledReplyItems', JSON.stringify([...set])); }
function _toggleItemDisable(itemText) { const set = _getDisabledItemsSet(); set.has(itemText) ? set.delete(itemText) : set.add(itemText); _saveDisabledItemsSet(set); renderReplyLibrary(); }
function _batchToggleDisable() { const set = _getDisabledItemsSet(); const items = [..._batchSelectedIndices].map(i => customReplies[i]); items.forEach(i => set.has(i) ? set.delete(i) : set.add(i)); _saveDisabledItemsSet(set); _batchSelectedIndices.clear(); renderReplyLibrary(); }
function _batchToggleDisableStickers() { const set = _getDisabledStickerItemsSet(); const items = [..._batchSelectedIndices].map(i => stickerLibrary[i]).filter(Boolean); items.forEach(i => set.has(i) ? set.delete(i) : set.add(i)); _saveDisabledStickerItemsSet(set); _batchSelectedIndices.clear(); renderReplyLibrary(); }
function _runDedup() {
    let removed = 0;
    [['customReplies', CONSTANTS.REPLY_MESSAGES], ['customPokes'], ['customStatuses'], ['customMottos'], ['customIntros']].forEach(([name, base]) => { const res = deduplicateContentArray(eval(name), base || []); eval(name + ' = res.result'); removed += res.removedCount; });
    customEmojis = [...new Set(customEmojis)];
    if (removed) { throttledSaveData(); renderReplyLibrary(); showNotification(`清理了 ${removed} 条重复`, 'success'); } else showNotification('没有重复内容', 'info');
}

function _showGroupManager() {
    const ctx = _getGroupCtx(), groups = ctx.groups, sourceItems = ctx.items;
    const overlay = _makeOverlay();
    const panel = document.createElement('div');
    panel.style.cssText = 'background:var(--secondary-bg);border-radius:22px;padding:24px;width:92%;max-width:400px;display:flex;flex-direction:column;gap:14px;';
    panel.innerHTML = `<div style="display:flex;justify-content:space-between;"><b>分组管理</b><button id="gm-close">${ICONS.close}</button></div><div id="gm-list"></div><button id="gm-add" class="modal-btn modal-btn-primary">${ICONS.plus} 新建分组</button>`;
    overlay.appendChild(panel); document.body.appendChild(overlay);
    const render = () => {
        panel.querySelector('#gm-list').innerHTML = !groups?.length ? '<div style="text-align:center;padding:20px;color:var(--text-secondary);">暂无分组</div>'
            : groups.map((g, i) => `<div style="display:flex;align-items:center;gap:10px;padding:10px;border:1px solid var(--border-color);border-radius:12px;"><span style="width:10px;height:10px;border-radius:50%;background:${g.color};"></span><span style="flex:1;">${g.name}</span><button data-action="toggle" data-i="${i}">${g.disabled ? ICONS.eye : ICONS.eyeOff}</button><button data-action="edit" data-i="${i}">${ICONS.edit}</button><button data-action="del" data-i="${i}">${ICONS.trash}</button></div>`).join('');
        panel.querySelectorAll('[data-action]').forEach(btn => {
            btn.onclick = () => { const i = +btn.dataset.i, act = btn.dataset.action;
                if (act === 'toggle') { groups[i].disabled = !groups[i].disabled; throttledSaveData(); render(); renderReplyLibrary(); }
                else if (act === 'edit') { overlay.remove(); _showGroupEditor(groups[i], ctx); }
                else if (confirm('删除分组？')) { groups.splice(i, 1); throttledSaveData(); render(); renderReplyLibrary(); } };
        });
    };
    render();
    panel.querySelector('#gm-close').onclick = () => overlay.remove();
    overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });
    panel.querySelector('#gm-add').onclick = () => { overlay.remove(); _showGroupEditor(null, ctx); };
}

function _showGroupEditor(group, ctx) {
    ctx = ctx || _getGroupCtx(); const groups = ctx.groups, isNew = !group;
    const overlay = _makeOverlay();
    let selectedColor = group?.color || GROUP_COLORS[Math.floor(Math.random() * GROUP_COLORS.length)];
    const panel = document.createElement('div');
    panel.style.cssText = 'background:var(--secondary-bg);border-radius:22px;padding:24px;width:92%;max-width:380px;';
    panel.innerHTML = `<div style="font-weight:700;margin-bottom:12px;">${isNew ? '新建分组' : '编辑分组'}</div><input id="ge-name" value="${group?.name || ''}" placeholder="分组名称" style="width:100%;padding:10px;margin-bottom:12px;border:1px solid var(--border-color);border-radius:10px;background:var(--primary-bg);color:var(--text-primary);"><div id="ge-presets" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px;">${GROUP_COLORS.map(c => `<div data-preset="${c}" style="width:24px;height:24px;border-radius:50%;background:${c};cursor:pointer;border:2px solid ${c===selectedColor?'#fff':'transparent'};"></div>`).join('')}</div><div style="display:flex;gap:10px;"><button id="ge-cancel" class="modal-btn modal-btn-secondary" style="flex:1;">取消</button><button id="ge-save" class="modal-btn modal-btn-primary" style="flex:2;">保存</button></div>`;
    overlay.appendChild(panel); document.body.appendChild(overlay);
    panel.querySelectorAll('[data-preset]').forEach(dot => dot.onclick = () => { selectedColor = dot.dataset.preset; panel.querySelectorAll('[data-preset]').forEach(d => d.style.border = `2px solid ${d.dataset.preset===selectedColor?'#fff':'transparent'}`); });
    panel.querySelector('#ge-cancel').onclick = () => overlay.remove();
    overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });
    panel.querySelector('#ge-save').onclick = () => { const name = panel.querySelector('#ge-name').value.trim(); if (!name) return; if (isNew) groups.push({ id: Date.now(), name, color: selectedColor, disabled: false, items: [] }); else { group.name = name; group.color = selectedColor; } throttledSaveData(); overlay.remove(); renderReplyLibrary(); };
}

function _showSingleItemGroupPicker(itemText, ctx) {
    ctx = ctx || _getGroupCtx(); const groups = ctx.groups;
    if (!groups?.length) { if (confirm('还没有分组，是否创建？')) _showGroupEditor(null, ctx); return; }
    const overlay = _makeOverlay();
    const currentGroup = groups.find(g => g.items && g.items.includes(itemText));
    const panel = document.createElement('div'); panel.style.cssText = 'background:var(--secondary-bg);border-radius:22px;padding:22px;width:92%;max-width:340px;';
    panel.innerHTML = `<div style="font-weight:700;margin-bottom:12px;">选择分组</div><div style="display:flex;flex-direction:column;gap:8px;max-height:50vh;overflow:auto;">${groups.map((g,i)=>`<label style="display:flex;align-items:center;gap:10px;padding:10px;border:1px solid var(--border-color);border-radius:10px;"><input type="radio" name="sgp" value="${i}" ${currentGroup?.id===g.id?'checked':''}><span>${g.name}</span></label>`).join('')}<label style="display:flex;gap:10px;padding:10px;"><input type="radio" name="sgp" value="" ${!currentGroup?'checked':''}>不分组</label></div><div style="display:flex;gap:10px;margin-top:12px;"><button id="sgp-cancel" class="modal-btn modal-btn-secondary" style="flex:1;">取消</button><button id="sgp-save" class="modal-btn modal-btn-primary" style="flex:2;">确认</button></div>`;
    overlay.appendChild(panel); document.body.appendChild(overlay);
    panel.querySelector('#sgp-cancel').onclick = () => overlay.remove();
    panel.querySelector('#sgp-save').onclick = () => {
        const checked = panel.querySelector('input[name="sgp"]:checked'); if (!checked) return;
        groups.forEach(g => { if (g.items) g.items = g.items.filter(t => t !== itemText); });
        if (checked.value !== '') { const i = +checked.value; if (!groups[i].items) groups[i].items = []; groups[i].items.push(itemText); }
        throttledSaveData(); overlay.remove(); renderReplyLibrary();
    };
}

function _showBatchGroupPicker() {
    const ctx = _getGroupCtx(), groups = ctx.groups, sourceItems = ctx.items;
    if (!groups?.length) { if (confirm('还没有分组，是否创建？')) _showGroupEditor(null, ctx); return; }
    const selectedItems = [..._batchSelectedIndices].map(i => sourceItems[i]);
    const overlay = _makeOverlay();
    const panel = document.createElement('div'); panel.style.cssText = 'background:var(--secondary-bg);border-radius:22px;padding:22px;width:92%;max-width:340px;';
    panel.innerHTML = `<div style="font-weight:700;margin-bottom:12px;">批量分组（${selectedItems.length} 条）</div><div style="display:flex;flex-direction:column;gap:8px;max-height:50vh;overflow:auto;">${groups.map((g,i)=>`<label style="display:flex;gap:10px;padding:10px;border:1px solid var(--border-color);border-radius:10px;"><input type="radio" name="bgp" value="${i}"><span>${g.name}</span></label>`).join('')}<label style="display:flex;gap:10px;padding:10px;"><input type="radio" name="bgp" value="" checked>移出所有分组</label></div><div style="display:flex;gap:10px;margin-top:12px;"><button id="bgp-cancel" class="modal-btn modal-btn-secondary" style="flex:1;">取消</button><button id="bgp-save" class="modal-btn modal-btn-primary" style="flex:2;">确认</button></div>`;
    overlay.appendChild(panel); document.body.appendChild(overlay);
    panel.querySelector('#bgp-cancel').onclick = () => overlay.remove();
    panel.querySelector('#bgp-save').onclick = () => {
        const checked = panel.querySelector('input[name="bgp"]:checked'); if (!checked) return;
        groups.forEach(g => { if (g.items) g.items = g.items.filter(t => !selectedItems.includes(t)); });
        if (checked.value !== '') { const i = +checked.value; if (!groups[i].items) groups[i].items = []; selectedItems.forEach(t => { if (!groups[i].items.includes(t)) groups[i].items.push(t); }); }
        throttledSaveData(); _batchSelectedIndices.clear(); overlay.remove(); renderReplyLibrary();
    };
}

function deleteItem(index) {
    if (!confirm('确定删除吗？')) return;
    const ctx = _getGroupCtx();
    const item = _tabHasGroups() ? ctx.items[index] : null;
    if (currentMajorTab === 'reply' && currentSubTab === 'custom') customReplies.splice(index, 1);
    else if (currentSubTab === 'kaomoji') window.kaomojiLibrary.splice(index, 1);
    else if (currentSubTab === 'pokes_partner') window.partnerPokeLibrary.splice(index, 1);
    else if (currentSubTab === 'pokes_my') window.myPokeLibrary.splice(index, 1);
    else if (currentSubTab === 'statuses') customStatuses.splice(index, 1);
    else if (currentSubTab === 'mottos') customMottos.splice(index, 1);
    else if (currentSubTab === 'intros') customIntros.splice(index, 1);
    if (item && ctx.groups) ctx.groups.forEach(g => { if (g.items) g.items = g.items.filter(t => t !== item); });
    throttledSaveData(); renderReplyLibrary();
}

function editItem(index, oldText) {
    let newText = prompt('修改内容:', oldText);
    if (newText === null || !newText.trim()) return;
    if (currentMajorTab === 'reply' && currentSubTab === 'custom') customReplies[index] = newText.trim();
    else if (currentSubTab === 'kaomoji') window.kaomojiLibrary[index] = newText.trim();
    else if (currentSubTab === 'pokes_partner') window.partnerPokeLibrary[index] = newText.trim();
    else if (currentSubTab === 'pokes_my') window.myPokeLibrary[index] = newText.trim();
    else if (currentSubTab === 'statuses') customStatuses[index] = newText.trim();
    else if (currentSubTab === 'mottos') customMottos[index] = newText.trim();
    else if (currentSubTab === 'intros') customIntros[index] = newText.trim();
    throttledSaveData(); renderReplyLibrary();
}

function renderEmptyState(text) {
    return `<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;padding:50px 0;color:var(--text-secondary);opacity:.6;"><p>${text}</p></div>`;
}

function _doExport(selectedModules) {
    const data = { exportDate: new Date().toISOString(), modules: [] };
    selectedModules.forEach(m => {
        if (m.key === 'customReplies') { data.customReplies = customReplies; data.modules.push('replies'); }
        else if (m.key === 'kaomojiLibrary') { data.kaomojiLibrary = window.kaomojiLibrary; data.modules.push('kaomoji'); }
        else if (m.key === 'partnerPokeLibrary') { data.partnerPokeLibrary = window.partnerPokeLibrary; data.modules.push('partnerPokes'); }
        else if (m.key === 'myPokeLibrary') { data.myPokeLibrary = window.myPokeLibrary; data.modules.push('myPokes'); }
        else if (m.key === 'customStatuses') { data.customStatuses = customStatuses; data.modules.push('statuses'); }
        else if (m.key === 'customMottos') { data.customMottos = customMottos; data.modules.push('mottos'); }
        else if (m.key === 'customIntros') { data.customIntros = customIntros; data.modules.push('intros'); }
        else if (m.key === 'customEmojis') { data.customEmojis = customEmojis; data.modules.push('emojis'); }
        else if (m.key === 'stickerLibrary') { data.stickerLibrary = stickerLibrary; data.modules.push('stickers'); }
        else if (m.key === 'myStickerLibrary') { data.myStickerLibrary = myStickerLibrary; data.modules.push('myStickers'); }
        else if (m.key === 'customReplyGroups') { data.customReplyGroups = window.customReplyGroups || []; data.modules.push('groups'); }
        else if (m.key === 'customPokeGroups') { data.customPokeGroups = window.customPokeGroups || []; data.modules.push('pokeGroups'); }
        else if (m.key === 'customStatusGroups') { data.customStatusGroups = window.customStatusGroups || []; data.modules.push('statusGroups'); }
    });
    const fileName = `reply-library-${data.modules.join('+')}-${new Date().toISOString().slice(0,10)}.json`;
    exportDataToMobileOrPC(JSON.stringify(data, null, 2), fileName);
    showNotification('✓ 导出成功', 'success');
}

function _showExportUI() {
    const modules = [
        { id: '_re_replies', icon: ICONS.comment, label: '主字卡', count: customReplies.length, key: 'customReplies' },
        { id: '_re_kaomoji', icon: ICONS.kaomoji, label: '颜文字', count: (window.kaomojiLibrary||[]).length, key: 'kaomojiLibrary' },
        { id: '_re_pokes_partner', icon: ICONS.hand, label: '对方拍一拍', count: (window.partnerPokeLibrary||[]).length, key: 'partnerPokeLibrary' },
        { id: '_re_pokes_my', icon: ICONS.hand, label: '我方拍一拍', count: (window.myPokeLibrary||[]).length, key: 'myPokeLibrary' },
        { id: '_re_statuses', icon: ICONS.dot, label: '对方状态', count: customStatuses.length, key: 'customStatuses' },
        { id: '_re_mottos', icon: ICONS.quote, label: '顶部格言', count: customMottos.length, key: 'customMottos' },
        { id: '_re_intros', icon: ICONS.play, label: '开场动画', count: customIntros.length, key: 'customIntros' },
        { id: '_re_emojis', icon: ICONS.smile, label: 'Emoji 库', count: customEmojis.length, key: 'customEmojis' },
        { id: '_re_stickers', icon: ICONS.sticker, label: '表情库（对方）', count: stickerLibrary.length, key: 'stickerLibrary' },
        { id: '_re_my_stickers', icon: ICONS.sticker, label: '我的表情库', count: myStickerLibrary.length, key: 'myStickerLibrary' },
        { id: '_re_groups', icon: ICONS.folderBig, label: '字卡分组', count: (customReplyGroups||[]).length, key: 'customReplyGroups', extra: true },
        { id: '_re_pokg', icon: ICONS.folderBig, label: '拍一拍分组', count: (window.customPokeGroups||[]).length, key: 'customPokeGroups', extra: true },
        { id: '_re_statg', icon: ICONS.folderBig, label: '状态分组', count: (window.customStatusGroups||[]).length, key: 'customStatusGroups', extra: true }
    ];
    _showIOSheet('导出字卡', '选择要导出的模块', modules, ICONS.export, (selected) => { if (!selected.length) return showNotification('请至少选择一项', 'error'); _doExport(selected); });
}

function _parseFlexibleJSON(text) { try { return JSON.parse(text); } catch(e) { return JSON.parse(text.replace(/,\s*([}\]])/g, '$1')); } }

function _showImportUI(data) {
    const modules = [
        { id: '_ri_replies', icon: ICONS.comment, label: '主字卡', data: data.customReplies, key: 'customReplies' },
        { id: '_ri_kaomoji', icon: ICONS.kaomoji, label: '颜文字', data: data.kaomojiLibrary, key: 'kaomojiLibrary' },
        { id: '_ri_pokes_partner', icon: ICONS.hand, label: '对方拍一拍', data: data.partnerPokeLibrary, key: 'partnerPokeLibrary' },
        { id: '_ri_pokes_my', icon: ICONS.hand, label: '我方拍一拍', data: data.myPokeLibrary, key: 'myPokeLibrary' },
        { id: '_ri_statuses', icon: ICONS.dot, label: '对方状态', data: data.customStatuses, key: 'customStatuses' },
        { id: '_ri_mottos', icon: ICONS.quote, label: '顶部格言', data: data.customMottos, key: 'customMottos' },
        { id: '_ri_intros', icon: ICONS.play, label: '开场动画', data: data.customIntros, key: 'customIntros' },
        { id: '_ri_emojis', icon: ICONS.smile, label: 'Emoji 库', data: data.customEmojis, key: 'customEmojis' },
        { id: '_ri_stickers', icon: ICONS.sticker, label: '表情库（对方）', data: data.stickerLibrary, key: 'stickerLibrary' },
        { id: '_ri_my_stickers', icon: ICONS.sticker, label: '我的表情库', data: data.myStickerLibrary, key: 'myStickerLibrary' },
        { id: '_ri_groups', icon: ICONS.folderBig, label: '字卡分组', data: data.customReplyGroups, key: 'customReplyGroups', extra: true },
        { id: '_ri_pokg', icon: ICONS.folderBig, label: '拍一拍分组', data: data.customPokeGroups, key: 'customPokeGroups', extra: true },
        { id: '_ri_statg', icon: ICONS.folderBig, label: '状态分组', data: data.customStatusGroups, key: 'customStatusGroups', extra: true }
    ].filter(m => m.data !== undefined && m.data !== null && (Array.isArray(m.data) ? m.data.length > 0 : true));

    if (!modules.length) return showNotification('无效的备份文件', 'error');

    _showIOSheet('导入字卡', `包含 ${modules.length} 个模块`, modules, ICONS.import, (selected, mode) => {
        if (!selected.length) return showNotification('请至少选择一项', 'error');
        const overwrite = mode === 'overwrite';
        selected.forEach(m => {
            const val = data[m.key];
            if (overwrite) {
                if (m.key === 'customReplies') customReplies = val;
                else if (m.key === 'kaomojiLibrary') window.kaomojiLibrary = val;
                else if (m.key === 'partnerPokeLibrary') window.partnerPokeLibrary = val;
                else if (m.key === 'myPokeLibrary') window.myPokeLibrary = val;
                else if (m.key === 'customStatuses') customStatuses = val;
                else if (m.key === 'customMottos') customMottos = val;
                else if (m.key === 'customIntros') customIntros = val;
                else if (m.key === 'customEmojis') customEmojis = val;
                else if (m.key === 'stickerLibrary') stickerLibrary = val;
                else if (m.key === 'myStickerLibrary') myStickerLibrary = val;
                else if (m.key === 'customReplyGroups') window.customReplyGroups = val;
                else if (m.key === 'customPokeGroups') window.customPokeGroups = val;
                else if (m.key === 'customStatusGroups') window.customStatusGroups = val;
            } else {
                if (m.key === 'customReplies') customReplies = deduplicateContentArray([...customReplies, ...val], CONSTANTS.REPLY_MESSAGES).result;
                else if (m.key === 'kaomojiLibrary') window.kaomojiLibrary = deduplicateContentArray([...(window.kaomojiLibrary||[]), ...val]).result;
                else if (m.key === 'partnerPokeLibrary') window.partnerPokeLibrary = deduplicateContentArray([...(window.partnerPokeLibrary||[]), ...val]).result;
                else if (m.key === 'myPokeLibrary') window.myPokeLibrary = deduplicateContentArray([...(window.myPokeLibrary||[]), ...val]).result;
                else if (m.key === 'customStatuses') customStatuses = deduplicateContentArray([...customStatuses, ...val]).result;
                else if (m.key === 'customMottos') customMottos = deduplicateContentArray([...customMottos, ...val]).result;
                else if (m.key === 'customIntros') customIntros = deduplicateContentArray([...customIntros, ...val]).result;
                else if (m.key === 'customEmojis') customEmojis = [...new Set([...customEmojis, ...val])];
                else if (m.key === 'stickerLibrary') stickerLibrary = [...new Set([...stickerLibrary, ...val])];
                else if (m.key === 'myStickerLibrary') myStickerLibrary = [...new Set([...myStickerLibrary, ...val])];
            }
        });
        throttledSaveData(); renderReplyLibrary();
        showNotification(`✓ 导入成功（${overwrite ? '覆盖' : '追加'}）`, 'success');
    }, true);
}

function _showIOSheet(title, subtitle, modules, icon, onConfirm, showMode = false) {
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.6);backdrop-filter:blur(10px);display:flex;align-items:flex-end;justify-content:center;';
    overlay.innerHTML = `<div style="background:var(--secondary-bg);border-radius:24px 24px 0 0;width:100%;max-width:500px;padding:16px 22px;max-height:90vh;display:flex;flex-direction:column;"><div style="display:flex;justify-content:space-between;margin-bottom:10px;"><div><b>${title}</b><div style="font-size:12px;color:var(--text-secondary);">${subtitle}</div></div><button id="_io_close">${ICONS.close}</button></div><div style="overflow:auto;display:flex;flex-direction:column;gap:8px;">${modules.map(m => `<label style="display:flex;align-items:center;gap:10px;padding:12px;border:1.5px solid var(--border-color);border-radius:12px;background:var(--primary-bg);"><input type="checkbox" id="${m.id}" checked><span style="flex:1;">${m.label}</span><span style="font-size:11px;color:var(--text-secondary);">${m.displayCount !== undefined ? m.displayCount : (m.data ? m.data.length : m.count)} 条</span></label>`).join('')}${showMode ? `<div style="margin-top:10px;display:flex;gap:10px;"><label><input type="radio" name="_io_mode" value="merge" checked> 追加</label><label><input type="radio" name="_io_mode" value="overwrite"> 覆盖</label></div>` : ''}</div><div style="display:flex;gap:10px;margin-top:14px;"><button id="_io_cancel" class="modal-btn modal-btn-secondary" style="flex:1;">取消</button><button id="_io_confirm" class="modal-btn modal-btn-primary" style="flex:2;">确认</button></div></div>`;
    document.body.appendChild(overlay);
    const close = () => overlay.remove();
    overlay.querySelector('#_io_close').onclick = close;
    overlay.querySelector('#_io_cancel').onclick = close;
    overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
    overlay.querySelector('#_io_confirm').onclick = () => {
        const selected = modules.filter(m => document.getElementById(m.id)?.checked);
        const mode = showMode ? (overlay.querySelector('input[name="_io_mode"]:checked')?.value || 'merge') : 'export';
        close(); onConfirm(selected, mode);
    };
}

function _makeOverlay() { const o = document.createElement('div'); o.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.55);backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;'; return o; }

function initReplyLibraryListeners() {
    const addBtn = document.getElementById('add-custom-reply');
    if (addBtn) addBtn.onclick = () => {
        if (currentSubTab === 'emojis') {
            const input = prompt('添加 Emoji（每行一个，可多行）:');
            if (!input) return;
            input.split('\n').map(s => s.trim()).filter(Boolean).forEach(e => customEmojis.push(e));
            throttledSaveData(); renderReplyLibrary();
        } else if (currentSubTab === 'kaomoji') {
            const input = prompt('添加颜文字（每行一个）:');
            if (!input) return;
            input.split('\n').map(s => s.trim()).filter(Boolean).forEach(e => window.kaomojiLibrary.push(e));
            throttledSaveData(); renderReplyLibrary();
        } else {
            const text = prompt(`新增${_getGroupCtx().itemLabel}:`);
            if (!text || !text.trim()) return;
            if (currentMajorTab === 'reply' && currentSubTab === 'custom') customReplies.unshift(text.trim());
            else if (currentSubTab === 'pokes_partner') window.partnerPokeLibrary.unshift(text.trim());
            else if (currentSubTab === 'pokes_my') window.myPokeLibrary.unshift(text.trim());
            else if (currentSubTab === 'statuses') customStatuses.unshift(text.trim());
            else if (currentSubTab === 'mottos') customMottos.unshift(text.trim());
            else if (currentSubTab === 'intros') customIntros.unshift(text.trim());
            throttledSaveData(); renderReplyLibrary();
        }
    };
    const fileInput = document.getElementById('import-replies-input');
    if (fileInput && !fileInput._bound) {
        fileInput._bound = true;
        fileInput.addEventListener('change', e => {
            const f = e.target.files[0]; if (!f) return;
            const reader = new FileReader();
            reader.onload = ev => { try { const data = _normalizeImportData(_parseFlexibleJSON(ev.target.result)); _showImportUI(data); } catch(err) { showNotification('文件格式错误', 'error'); } };
            reader.readAsText(f); e.target.value = '';
        });
    }
    const closeBtn = document.getElementById('close-custom-replies');
    if (closeBtn) closeBtn.onclick = () => hideModal(document.getElementById('custom-replies-modal'));
}

function _normalizeImportData(data) {
    if (!data || typeof data !== 'object') return data;
    const known = ['customReplies','kaomojiLibrary','partnerPokeLibrary','myPokeLibrary','customPokes','customStatuses','customMottos','customIntros','customEmojis','stickerLibrary','myStickerLibrary','customReplyGroups','customPokeGroups','customStatusGroups'];
    if (known.some(k => data[k] !== undefined)) {
        if (!data.partnerPokeLibrary && data.customPokes) data.partnerPokeLibrary = data.customPokes;
        return data;
    }
    if (Array.isArray(data)) return { customReplies: data };
    return data;
}

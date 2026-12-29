/* group-chat.js — 群聊设置已删除，仅保留群成员渲染/消息归属 */

var groupChatSettings = (function() {
    try {
        var saved = JSON.parse(localStorage.getItem('groupChatSettings') || 'null');
        if (!saved) return { enabled: false, showAvatar: true, showName: true, members: [] };
        if (!saved.members) saved.members = [];
        return saved;
    } catch(e) {
        return { enabled: false, showAvatar: true, showName: true, members: [] };
    }
})();

(function loadGroupAvatars() {
    if (!window.localforage) return;
    var members = groupChatSettings.members || [];
    if (!members.length) return;
    var promises = members.map(function(m, i) {
        var ref = m.avatarRef || (m.id ? 'gca_' + m.id : 'gca_' + i);
        return localforage.getItem(ref).then(function(avatar) { m.avatar = avatar || null; }).catch(function() { m.avatar = null; });
    });
    Promise.all(promises).then(function() {
        if (typeof renderGroupMembersList === 'function') renderGroupMembersList();
    });
})();

function saveGroupChatSettings() {
    var members = groupChatSettings.members || [];
    var toSave = {
        enabled: groupChatSettings.enabled,
        showAvatar: groupChatSettings.showAvatar,
        showName: groupChatSettings.showName,
        members: members.map(function(m) {
            if (!m.id) m.id = 'gcm_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
            return { name: m.name, id: m.id, avatarRef: 'gca_' + m.id };
        })
    };
    try { localStorage.setItem('groupChatSettings', JSON.stringify(toSave)); } catch(e) {}
    if (window.localforage) {
        members.forEach(function(m) {
            if (!m.id) m.id = 'gcm_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
            localforage.setItem('gca_' + m.id, m.avatar || null).catch(function() {});
        });
    }
}

function renderGroupMembersList() {
    var list = document.getElementById('group-members-list');
    if (!list) return;
    if (!groupChatSettings.members || !groupChatSettings.members.length) {
        list.innerHTML = '<div style="text-align:center;padding:20px;color:var(--text-secondary);font-size:13px;">暂无成员</div>';
        return;
    }
    list.innerHTML = groupChatSettings.members.map(function(m, i) {
        var avatarHtml = m.avatar
            ? '<img src="' + m.avatar + '" style="width:36px;height:36px;border-radius:50%;object-fit:cover;">'
            : '<div style="width:36px;height:36px;border-radius:50%;background:rgba(var(--accent-color-rgb),0.15);display:flex;align-items:center;justify-content:center;"><i class="fas fa-user" style="font-size:14px;color:var(--accent-color);"></i></div>';
        return '<div style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:var(--primary-bg);border:1px solid var(--border-color);border-radius:10px;">'
            + avatarHtml
            + '<span style="flex:1;font-size:13px;font-weight:500;">' + (m.name || '成员' + (i + 1)) + '</span>'
            + '<button onclick="openEditGroupMember(' + i + ')" style="background:none;border:none;cursor:pointer;color:var(--accent-color);font-size:14px;padding:4px 8px;"><i class="fas fa-edit"></i></button>'
            + '<button onclick="deleteGroupMember(' + i + ')" style="background:none;border:none;cursor:pointer;color:#ff4757;font-size:14px;padding:4px 8px;"><i class="fas fa-trash-alt"></i></button>'
            + '</div>';
    }).join('');
}

/* 原群聊设置 UI 已删除，updateGroupModeUI 变成空函数防报错 */
function updateGroupModeUI() {}

window.openAddGroupMember = function() { /* 群聊设置已删，入口从会话管理新建群聊进入 */ };
window.openEditGroupMember = function(idx) { /* 可选保留成员编辑 */ 
    var member = groupChatSettings.members[idx]; if (!member) return;
    var name = prompt('修改成员名字：', member.name || '');
    if (name && name.trim()) { member.name = name.trim(); saveGroupChatSettings(); renderGroupMembersList(); }
};
window.closeGroupMemberEdit = function() { var m = document.getElementById('group-member-edit-modal'); if (m) hideModal(m); };
window.previewGroupMemberAvatar = function(input) { /* 保留为空，成员头像可在新建时处理 */ };
window.saveGroupMember = function() { /* 保留为空 */ };
window.deleteGroupMember = function(idx) {
    if (!confirm('确定删除该成员吗？')) return;
    groupChatSettings.members.splice(idx, 1);
    saveGroupChatSettings();
    renderGroupMembersList();
};

window.getGroupMemberForMessage = function(msgId) {
    if (!groupChatSettings.enabled || !groupChatSettings.members || !groupChatSettings.members.length) return null;
    var seed = 0, idStr = String(msgId);
    for (var i = 0; i < idStr.length; i++) seed += idStr.charCodeAt(i) * (i + 1);
    return groupChatSettings.members[seed % groupChatSettings.members.length];
};

/* 保留搜索、词云等兼容函数 */
window.switchStatsTab = function(tab) {
    var statsPanel = document.getElementById('stats-panel'), favoritesPanel = document.getElementById('favorites-panel');
    var searchPanel = document.getElementById('search-panel'), wordcloudPanel = document.getElementById('wordcloud-panel');
    document.querySelectorAll('.stats-nav-btn').forEach(function(b) { b.classList.remove('active'); });
    document.querySelector('.stats-nav-btn[data-tab="' + tab + '"]')?.classList.add('active');
    [statsPanel, favoritesPanel, searchPanel, wordcloudPanel].forEach(p => { if (p) p.style.display = 'none'; });
    if (tab === 'stats') { if (statsPanel) statsPanel.style.display = 'block'; }
    else if (tab === 'search') { if (searchPanel) searchPanel.style.display = 'block'; setTimeout(() => document.getElementById('msg-search-input')?.focus(), 100); }
    else if (tab === 'wordcloud') { if (wordcloudPanel) wordcloudPanel.style.display = 'block'; requestAnimationFrame(() => { if (typeof renderWordCloud === 'function') renderWordCloud(); }); }
    else { if (favoritesPanel) favoritesPanel.style.display = 'block'; if (typeof renderFavorites === 'function') renderFavorites(); }
};

/**
 * backup-engine.js — 统一备份/恢复（改版：含颜文字/双拍一拍/表情库等）
 */
(function (global) {
    'use strict';

    var MIN_MEDIA_CHARS = 800;

    function escapeRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
    function isDataMediaUrl(s) { return typeof s === 'string' && s.length > MIN_MEDIA_CHARS && /^data:(image|video|audio)\//i.test(s); }
    function isZipArrayBuffer(ab) {
        if (!ab || ab.byteLength < 4) return false;
        var u = new Uint8Array(ab);
        return u[0] === 0x50 && u[1] === 0x4b && (u[2] === 0x03 || u[2] === 0x05 || u[2] === 0x07) && (u[3] === 0x04 || u[3] === 0x06 || u[3] === 0x08);
    }
    function dataUrlToBinary(dataUrl) {
        if (typeof dataUrl !== 'string') return null;
        var m = /^data:([^,]+),([\s\S]*)$/.exec(dataUrl);
        if (!m) return null;
        var header = m[1], body = m[2].replace(/\s/g, ''), mime = header.split(';')[0].trim(), isB64 = /;base64/i.test(header);
        if (isB64) {
            try {
                var binary = atob(body), len = binary.length, bytes = new Uint8Array(len);
                for (var i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
                return { mime: mime, bytes: bytes };
            } catch (e) { return null; }
        }
        try { return { mime: mime, bytes: new TextEncoder().encode(decodeURIComponent(body)) }; } catch (e2) { return null; }
    }
    function uint8ToBase64Chunked(u8) {
        var CHUNK = 0x8000, str = '';
        for (var i = 0; i < u8.length; i += CHUNK) str += String.fromCharCode.apply(null, u8.subarray(i, Math.min(i + CHUNK, u8.length)));
        return btoa(str);
    }
    function binaryToDataUrl(mime, u8) { return 'data:' + (mime || 'application/octet-stream') + ';base64,' + uint8ToBase64Chunked(u8); }
    function deepCloneJsonSafe(obj) {
        try { return JSON.parse(JSON.stringify(obj, function (k, v) { if (v instanceof Date) return v.toISOString(); return v; })); } catch (e) { return obj; }
    }
    function extractMediaTree(node, state) {
        if (!state) state = { store: {}, map: new Map(), n: 0 };
        if (node === null || node === undefined) return node;
        if (typeof node === 'string') {
            if (isDataMediaUrl(node)) {
                var id = state.map.get(node);
                if (!id) { id = 'm' + state.n++; state.map.set(node, id); state.store[id] = node; }
                return { __mRef: id };
            }
            return node;
        }
        if (Array.isArray(node)) return node.map(function (x) { return extractMediaTree(x, state); });
        if (typeof node === 'object') {
            if (node instanceof Date) return node.toISOString();
            var out = {};
            for (var k in node) { if (Object.prototype.hasOwnProperty.call(node, k)) out[k] = extractMediaTree(node[k], state); }
            return out;
        }
        return node;
    }
    function inlineMediaTree(node, store) {
        if (!store) store = {};
        if (node === null || node === undefined) return node;
        if (typeof node === 'object' && !Array.isArray(node) && node.__mRef && typeof node.__mRef === 'string') {
            var blob = store[node.__mRef];
            return blob !== undefined && blob !== null ? blob : node;
        }
        if (Array.isArray(node)) return node.map(function (x) { return inlineMediaTree(x, store); });
        if (typeof node === 'object') {
            var o = {};
            for (var k in node) { if (Object.prototype.hasOwnProperty.call(node, k)) o[k] = inlineMediaTree(node[k], store); }
            return o;
        }
        return node;
    }
    function processLocalStorageValueForExport(str, state) {
        if (str == null || typeof str !== 'string') return str;
        if (isDataMediaUrl(str)) {
            var id = state.map.get(str);
            if (!id) { id = 'm' + state.n++; state.map.set(str, id); state.store[id] = str; }
            return JSON.stringify({ __mRef: id });
        }
        try { return JSON.stringify(extractMediaTree(JSON.parse(str), state)); } catch (e) { return str; }
    }
    function processLocalStorageValueForImport(str, store) {
        if (str == null || typeof str !== 'string') return str;
        try { return JSON.stringify(inlineMediaTree(JSON.parse(str), store)); } catch (e) { return str; }
    }
    function inferBackupSessionId(lfKeys, appPrefix) {
        var pfx = appPrefix || (typeof APP_PREFIX !== 'undefined' ? APP_PREFIX : 'CHAT_APP_V3_');
        var skipParts = ['MIGRATION', 'sessionList', 'lastSessionId', 'customThemes', 'themeSchemes'];
        for (var i = 0; i < lfKeys.length; i++) {
            var sk = lfKeys[i];
            if (!sk || !sk.startsWith(pfx)) continue;
            if (skipParts.some(function (s) { return sk.startsWith(pfx + s); })) continue;
            var after = sk.slice(pfx.length), u = after.indexOf('_');
            if (u > 0) return after.slice(0, u);
        }
        return null;
    }
    function remapLfKey(key, oldSid, newSid) {
        if (!oldSid || !newSid || oldSid === newSid || !key) return key;
        return key.replace(new RegExp(escapeRe(oldSid), 'g'), newSid);
    }

    /* 新模块关键词也纳入模块排除逻辑 */
    function buildModuleSkipPatterns(flags) {
        flags = flags || {};
        var p = [];
        if (!flags.inclStickers) p.push('stickerLibrary', 'myStickerLibrary');
        if (!flags.inclThemes) p.push('backgroundGallery', 'chatBackground', 'partnerAvatar', 'myAvatar', 'playerCover');
        if (!flags.inclMsgs) p.push('chatMessages');
        if (!flags.inclSet) p.push('chatSettings', 'partnerPersonas', 'showPartnerNameInChat');
        if (!flags.inclCustom) p.push('customReplies', 'kaomojiLibrary', 'customPokes', 'partnerPokeLibrary', 'myPokeLibrary', 'customStatuses', 'customMottos', 'customIntros', 'customEmojis', 'customReplyGroups', 'customPokeGroups', 'customPokeGroupsPartner', 'customPokeGroupsMy', 'customStatusGroups', 'customSurveyHistory');
        if (!flags.inclAnn) p.push('anniversaries');
        if (!flags.inclThemes) p.push('customThemes', 'themeSchemes');
        if (!flags.inclDg) p.push('dg_custom_data', 'dg_status_pool', 'weekly_fortune', 'daily_fortune', 'customWeather_');
        return p;
    }
    function shouldSkipKeyGroupChat(key, flags) {
        if (!key) return true;
        if (key.startsWith('annHeaderBg_')) return true;
        if (key.indexOf('dg_header_bg') !== -1 || key.indexOf('dg_overlay_bg') !== -1) return true;
        var patterns = buildModuleSkipPatterns(flags || {});
        return patterns.some(function (p) { return key.indexOf(p) !== -1; });
    }

    async function buildBackupPayload(flags) {
        flags = flags || { inclMsgs: true, inclSet: true, inclCustom: true, inclAnn: true, inclThemes: true, inclDg: true, inclStickers: true };
        var lfData = {}, keys = await localforage.keys();
        for (var i = 0; i < keys.length; i++) {
            var key = keys[i];
            if (shouldSkipKeyGroupChat(key, flags)) continue;
            try { var rawVal = await localforage.getItem(key); if (rawVal != null) lfData[key] = deepCloneJsonSafe(rawVal); } catch (e) {}
        }
        var lsData = {};
        for (var j = 0; j < localStorage.length; j++) {
            var lk = localStorage.key(j);
            if (!lk || shouldSkipKeyGroupChat(lk, flags)) continue;
            try { lsData[lk] = localStorage.getItem(lk); } catch (e2) {}
        }
        var state = { store: {}, map: new Map(), n: 0 };
        var lfOut = {};
        for (var k in lfData) { if (Object.prototype.hasOwnProperty.call(lfData, k)) lfOut[k] = extractMediaTree(lfData[k], state); }
        var lsOut = {};
        for (var k2 in lsData) { if (Object.prototype.hasOwnProperty.call(lsData, k2)) lsOut[k2] = processLocalStorageValueForExport(lsData[k2], state); }
        return {
            type: 'chatapp-backup-v4', formatVersion: 4, appName: 'ChatApp',
            timestamp: new Date().toISOString(),
            sessionId: typeof SESSION_ID !== 'undefined' ? SESSION_ID : null,
            appPrefix: typeof APP_PREFIX !== 'undefined' ? APP_PREFIX : 'CHAT_APP_V3_',
            modules: flags, mediaStore: state.store, localforage: lfOut, localStorage: lsOut
        };
    }

    function serializeBackupV4(payload) { return '\uFEFF' + JSON.stringify(payload); }
    function downloadBlob(blob, fileName) {
        if (typeof downloadFileFallback === 'function') { downloadFileFallback(blob, fileName); return; }
        var url = URL.createObjectURL(blob), a = document.createElement('a');
        a.href = url; a.download = fileName; a.style.display = 'none';
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    }

    async function parseZipBackup(arrayBuffer) {
        if (typeof JSZip === 'undefined') throw new Error('JSZip 未加载');
        var zip = await JSZip.loadAsync(arrayBuffer);
        var jsonFile = zip.file('backup.json');
        if (!jsonFile) {
            var names = Object.keys(zip.files).filter(function (n) { var e = zip.files[n]; return e && !e.dir && /\.json$/i.test(n); });
            if (names.length === 1) jsonFile = zip.file(names[0]);
        }
        if (!jsonFile) throw new Error('ZIP 内未找到 backup.json');
        var raw = await jsonFile.async('string');
        if (raw.length && raw.charCodeAt(0) === 0xFEFF) raw = raw.slice(1);
        var data = JSON.parse(raw), idx = data.mediaIndex;
        if (data.formatVersion === 5 && data.type === 'chatapp-backup-v5' && idx && typeof idx === 'object') {
            var built = {}, ids = Object.keys(idx);
            for (var i = 0; i < ids.length; i++) {
                var id = ids[i], meta = idx[id];
                var path = (meta && meta.path) ? meta.path : ('media/' + id);
                var zf = zip.file(path);
                if (!zf) continue;
                var mimeMeta = (meta && meta.mime) ? meta.mime : 'application/octet-stream';
                if (mimeMeta === 'text/plain+dataurl') built[id] = await zf.async('string');
                else { var ab = await zf.async('arraybuffer'); built[id] = binaryToDataUrl(mimeMeta, new Uint8Array(ab)); }
            }
            var ms = data.mediaStore || {};
            for (var k in ms) { if (Object.prototype.hasOwnProperty.call(ms, k) && built[k] == null) built[k] = ms[k]; }
            data.mediaStore = built;
        }
        return data;
    }

    async function loadBackupFromArrayBuffer(ab) {
        if (isZipArrayBuffer(ab)) return await parseZipBackup(ab);
        var text = new TextDecoder('utf-8', { fatal: false }).decode(ab);
        if (text.length && text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
        return JSON.parse(text);
    }
    async function loadBackupFromFile(file) { var ab = await file.arrayBuffer(); return await loadBackupFromArrayBuffer(ab); }

    async function exportBackupToFile(flags) {
        if (typeof showNotification === 'function') showNotification('正在打包备份…', 'info', 4000);
        var payload = await buildBackupPayload(flags);
        var dateStr = new Date().toISOString().slice(0, 10);
        var fileNameZip = 'chatapp-backup-' + dateStr + '.zip';

        if (typeof JSZip !== 'undefined') {
            try {
                var zip = new JSZip(), store = payload.mediaStore || {}, mediaIndex = {};
                for (var sid in store) {
                    if (!Object.prototype.hasOwnProperty.call(store, sid)) continue;
                    var url = store[sid], parts = dataUrlToBinary(url), path = 'media/' + sid;
                    if (parts && parts.bytes && parts.bytes.length) { zip.file(path, parts.bytes, { binary: true }); mediaIndex[sid] = { path: path, mime: parts.mime }; }
                    else { var txtPath = path + '.txt'; zip.file(txtPath, String(url)); mediaIndex[sid] = { path: txtPath, mime: 'text/plain+dataurl' }; }
                }
                var jsonBody = {
                    type: 'chatapp-backup-v5', formatVersion: 5, appName: payload.appName,
                    timestamp: payload.timestamp, sessionId: payload.sessionId, appPrefix: payload.appPrefix,
                    modules: payload.modules, localforage: payload.localforage, localStorage: payload.localStorage, mediaIndex: mediaIndex
                };
                zip.file('backup.json', '\uFEFF' + JSON.stringify(jsonBody));
                var zipBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
                downloadBlob(zipBlob, fileNameZip);
                if (typeof showNotification === 'function') showNotification('已导出 ZIP 备份', 'success', 3500);
                return;
            } catch (zipErr) { console.error('[backup] ZIP 导出失败', zipErr); }
        }
        var str = serializeBackupV4(payload);
        var blob = new Blob([str], { type: 'application/json;charset=utf-8' });
        downloadBlob(blob, 'chatapp-backup-' + dateStr + '.json');
        if (typeof showNotification === 'function') showNotification('已导出 JSON 备份', 'success');
    }

    function getLfSource(data) {
        if (!data || typeof data !== 'object') return {};
        var a = data.indexedDB || {}, b = data.localforage || {}, out = {};
        for (var k in a) if (Object.prototype.hasOwnProperty.call(a, k)) out[k] = a[k];
        for (var k2 in b) if (Object.prototype.hasOwnProperty.call(b, k2)) out[k2] = b[k2];
        return out;
    }
    function matchAnyNeedles(key, needles) { if (!key || !needles || !needles.length) return false; for (var i = 0; i < needles.length; i++) if (key.indexOf(needles[i]) !== -1) return true; return false; }
    function matchLsKey(key, cat) {
        if (!cat) return false;
        if (cat.localStorageNeedles && matchAnyNeedles(key, cat.localStorageNeedles)) return true;
        if (cat.localStoragePrefixes && cat.localStoragePrefixes.some(function (p) { return key.indexOf(p) === 0; })) return true;
        return false;
    }
    function filterLfByCategories(lf, selectedIds, categories) {
        if (!selectedIds || !selectedIds.length) return {};
        var selected = categories.filter(function (c) { return selectedIds.indexOf(c.id) !== -1; }), out = {};
        for (var k in lf) { if (Object.prototype.hasOwnProperty.call(lf, k) && selected.some(function (c) { return matchAnyNeedles(k, c.indexedDBNeedles); })) out[k] = lf[k]; }
        return out;
    }
    function filterLsByCategories(ls, selectedIds, categories) {
        if (!selectedIds || !selectedIds.length) return {};
        var selected = categories.filter(function (c) { return selectedIds.indexOf(c.id) !== -1; }), out = {};
        for (var k in ls) { if (Object.prototype.hasOwnProperty.call(ls, k) && selected.some(function (c) { return matchLsKey(k, c); })) out[k] = ls[k]; }
        return out;
    }

    async function applyBackupToStorage(data, opt) {
        opt = opt || {};
        var selective = !!opt.selective, mediaStore = data.mediaStore || {}, lfRaw = getLfSource(data), lsRaw = data.localStorage || {};
        if (selective && opt.selectedCategoryIds && opt.categories) {
            lfRaw = filterLfByCategories(lfRaw, opt.selectedCategoryIds, opt.categories);
            lsRaw = filterLsByCategories(lsRaw, opt.selectedCategoryIds, opt.categories);
        }
        var lfKeys = Object.keys(lfRaw);
        var backupSid = data.sessionId || inferBackupSessionId(lfKeys, data.appPrefix);
        var curSid = typeof SESSION_ID !== 'undefined' ? SESSION_ID : null;
        var appPfx = data.appPrefix || (typeof APP_PREFIX !== 'undefined' ? APP_PREFIX : 'CHAT_APP_V3_');
        var needRemap = backupSid && curSid && backupSid !== curSid;

        for (var i = 0; i < lfKeys.length; i++) {
            var lk = lfKeys[i], targetKey = needRemap ? remapLfKey(lk, backupSid, curSid) : lk;
            try { await localforage.setItem(targetKey, inlineMediaTree(lfRaw[lk], mediaStore)); } catch (e) { console.warn('写入失败', targetKey, e); }
        }
        for (var k in lsRaw) {
            if (!Object.prototype.hasOwnProperty.call(lsRaw, k)) continue;
            var targetLsKey = needRemap ? remapLfKey(k, backupSid, curSid) : k;
            try {
                var lsv = processLocalStorageValueForImport(lsRaw[k], mediaStore);
                if (typeof lsv === 'string' && lsv.indexOf('data:image/') === 0 && lsv.length > 2000) continue;
                localStorage.setItem(targetLsKey, lsv);
            } catch (e2) {}
        }
        if (needRemap) {
            try {
                var slKey = appPfx + 'sessionList', sl = await localforage.getItem(slKey);
                if (Array.isArray(sl)) {
                    var remappedSl = sl.map(function (s) { if (s && s.id === backupSid) { var copy = Object.assign({}, s); copy.id = curSid; return copy; } return s; });
                    await localforage.setItem(slKey, remappedSl);
                }
            } catch (e4) {}
        }
        if (typeof APP_PREFIX !== 'undefined' && typeof SESSION_ID !== 'undefined') { try { await localforage.setItem(APP_PREFIX + 'lastSessionId', SESSION_ID); } catch (e3) {} }
    }

    function isFullBackupShape(d) {
        if (!d || typeof d !== 'object') return false;
        if (d.formatVersion === 5 && d.type === 'chatapp-backup-v5') return true;
        if (d.formatVersion === 4 && d.type === 'chatapp-backup-v4') return true;
        if (d.type === 'full' || (typeof d.type === 'string' && d.type.indexOf('full-backup') !== -1)) return true;
        if (d.indexedDB && typeof d.indexedDB === 'object') return true;
        if (d.localforage && typeof d.localforage === 'object') return true;
        return false;
    }

    global.ChatBackup = {
        MIN_MEDIA_CHARS: MIN_MEDIA_CHARS,
        extractMediaTree: extractMediaTree, inlineMediaTree: inlineMediaTree,
        buildBackupPayload: buildBackupPayload, exportBackupToFile: exportBackupToFile,
        loadBackupFromFile: loadBackupFromFile, loadBackupFromArrayBuffer: loadBackupFromArrayBuffer,
        applyBackupToStorage: applyBackupToStorage, serializeBackupV4: serializeBackupV4,
        getLfSource: getLfSource, isFullBackupShape: isFullBackupShape,
        shouldSkipKeyGroupChat: shouldSkipKeyGroupChat, buildModuleSkipPatterns: buildModuleSkipPatterns
    };
})(typeof window !== 'undefined' ? window : this);

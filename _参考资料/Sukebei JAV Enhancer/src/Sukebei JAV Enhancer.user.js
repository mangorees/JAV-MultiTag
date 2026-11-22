// ==UserScript==
// @name         Sukebei JAV Enhancer
// @namespace    https://github.com/reesgogo
// @version      1.9.0
// @description  Sukebei.nyaa.si 增强工具 - 完整番号识别 + 三列复制
// @author       Grok + rees
// @match        https://sukebei.nyaa.si/*
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_addStyle
// @grant        GM_setClipboard
// @grant        GM_xmlhttpRequest
// @run-at       document-end
// ==/UserScript==

(function() {
    'use strict';

    let config = GM_getValue('sukebei_config', {
        autoQuery: true,
        concurrency: 2,
        cacheEnabled: true
    });

    let cache = GM_getValue('sukebei_cache', {});
    let processingQueue = [];
    let isProcessing = false;
    let processedRows = new WeakSet();

    GM_addStyle(`
        .sukebei-enhancer-panel {
            position:fixed!important; left:5px!important; top:35%!important; z-index:2147483647!important;
            background:rgba(15,15,25,0.95)!important; color:#ddd!important; padding:8px!important; border-radius:8px!important;
            font-family:system-ui,sans-serif!important; box-shadow:0 8px 25px rgba(0,0,0,0.7)!important;
            width:52px!important; border:1px solid #ff4081!important;
        }
        .sukebei-enhancer-btn {
            display:block!important; margin:6px 0!important; padding:10px 0!important;
            background:linear-gradient(135deg,#ff4081,#f50057)!important; color:white!important;
            border:none!important; border-radius:6px!important; cursor:pointer!important;
            font-size:18px!important; text-align:center!important; width:100%!important;
            height:42px!important; line-height:42px!important;
        }
        .sukebei-enhancer-btn:hover { transform:scale(1.08); }
        .sukebei-result {
            font-size:12.5px!important; color:#4ade80; margin:4px 0; padding:4px 8px;
            background:rgba(0,0,0,0.6); border-radius:4px; line-height:1.4;
        }
        .processed-row { border-left:3px solid #4ade80!important; }
        .select-checkbox { margin-right:8px; transform:scale(1.2); cursor:pointer; }
        .toast { position:fixed; top:20px; right:20px; padding:12px 20px; border-radius:6px; z-index:2147483647; font-weight:bold; }
    `);

    // 用户提供的完整番号识别规则
    const CODE_PATTERNS = [
        /FC2-PPV-?(\d{6,8})/i,
        /FC2PPV-?(\d{6,8})/i,
        /FC2-?(\d{6,8})/i,
        /(SSIS|SSNI|SONE|IPX|IPZZ|MIDE|MIDV|MIAA|MIFD|JUQ|JUL|PRED|DASS|CAWD|ABP|ABF|STAR|STARS|SDDE|SDMM|EBOD|WANZ|FSDSS|HMN|SNIS|SOE|GVG|RBD|RCT|DVDES|NACR|JUX|JUY|PPPD|SIRO)-?(\d{2,6})/i,
        /(200GANA|300MIUM|261ARA|259LUXU|200MAAN|300NTK|230ORECO|229SCUTE|420HOI|428SUKE|HEYZO|TOKYOHOT|1PONDO|CARIB)-?(\d{3,6})/i
    ];

    function extractCode(title) {
        if (!title) return null;
        title = title.trim().replace(/\[.*?\]|\(.*?\)/g, '').trim();

        for (let pattern of CODE_PATTERNS) {
            let m = title.match(pattern);
            if (m) {
                if (m[1].toUpperCase().includes('FC2')) {
                    return `FC2-PPV-${m[2] || m[1]}`;
                }
                return `${m[1].toUpperCase()}-${m[2]}`;
            }
        }

        // 兜底普通番号识别
        let m = title.match(/([A-Z]{2,12})-?(\d{2,7})/i);
        if (m && m[1].length >= 2 && m[2].length >= 3) {
            return `${m[1].toUpperCase()}-${m[2]}`;
        }

        return null;
    }

    // 素人番号智能补全
    function getPossibleCodes(code) {
        const codes = [code];
        if (code.match(/^(GANA|MIUM|ARA|LUXU|MAAN|NTK|ORECO|SCUTE|HOI|SUKE)/i)) {
            const num = code.replace(/^[A-Z]+-?/, '');
            codes.push(`200${code}`);
            codes.push(`300${code}`);
            codes.push(`200${num}`);
        }
        if (code.match(/^(MIAB|NTR|FSDSS)/i)) {
            codes.push(`200${code}`);
        }
        return [...new Set(codes)];
    }

    function normalizeDate(dateStr) {
        return dateStr ? dateStr.replace(/\//g, '-').trim() : '未知';
    }

    function fetchWithGM(url) {
        return new Promise((resolve, reject) => {
            GM_xmlhttpRequest({
                method: "GET", url, timeout: 12000,
                headers: {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"},
                onload: r => r.status === 200 ? resolve(r.responseText) : reject(),
                onerror: reject,
                ontimeout: reject
            });
        });
    }

    async function queryReleaseDate(originalCode) {
        if (config.cacheEnabled && cache[originalCode]) return cache[originalCode];

        const possibleCodes = getPossibleCodes(originalCode);

        for (let code of possibleCodes) {
            try {
                const html = await fetchWithGM(`https://www.avbase.net/works?q=${encodeURIComponent(code)}`);

                let m = html.match(/\/works\/date\/(\d{4}-\d{2}-\d{2})/i);
                if (!m) m = html.match(/(\d{4}\/\d{2}\/\d{2})/);

                if (m) {
                    const result = { date: normalizeDate(m[1]), source: 'AVBase', code: code };
                    cache[originalCode] = result;
                    GM_setValue('sukebei_cache', cache);
                    console.log(`✅ ${originalCode} → ${result.date} (使用 ${code})`);
                    return result;
                }
            } catch (e) {}
        }
        return { date: '未知', source: 'AVBase' };
    }

    async function processRow(row) {
        if (processedRows.has(row)) return;
        processedRows.add(row);

        const titleCell = row.querySelector('td:nth-child(2)');
        if (!titleCell) return;

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.className = 'select-checkbox';
        titleCell.insertBefore(checkbox, titleCell.firstChild);

        const titleLink = titleCell.querySelector('a');
        if (!titleLink) return;

        const code = extractCode(titleLink.textContent);
        if (!code) return;

        let resultDiv = row.querySelector('.sukebei-result') || document.createElement('div');
        resultDiv.className = 'sukebei-result';
        titleLink.parentElement.appendChild(resultDiv);
        resultDiv.textContent = `🔍 ${code} 查询中...`;

        const data = await queryReleaseDate(code);
        resultDiv.innerHTML = `📼 ${code} | 📅 ${data.date} <small>(${data.source})</small>`;
        row.classList.add('processed-row');
        row.dataset.code = code;
        row.dataset.date = data.date;
    }

    function scanAllRows(force = false) {
        if ('requestIdleCallback' in window) {
            requestIdleCallback(() => processVisibleRows(force));
        } else {
            processVisibleRows(force);
        }
    }

    function processVisibleRows(force) {
        document.querySelectorAll('table.torrent-list tr').forEach(row => {
            if (row.cells?.length > 1 && (force || !processedRows.has(row))) {
                processingQueue.push(() => processRow(row));
            }
        });
        processQueue();
    }

    async function processQueue() {
        if (isProcessing) return;
        isProcessing = true;
        while (processingQueue.length) {
            const batch = processingQueue.splice(0, Math.max(1, config.concurrency || 2));
            await Promise.all(batch.map(fn => fn().catch(()=>{})));
            if (processingQueue.length) await new Promise(r => setTimeout(r, 350));
        }
        isProcessing = false;
    }

    function copyAllMagnets() {
        const checkedCheckboxes = document.querySelectorAll('table.torrent-list tr input[type="checkbox"]:checked');
        const rows = checkedCheckboxes.length > 0
            ? Array.from(checkedCheckboxes).map(cb => cb.closest('tr'))
            : document.querySelectorAll('table.torrent-list tr');

        let lines = [];

        rows.forEach(row => {
            const titleLink = row.querySelector('td:nth-child(2) a');
            if (!titleLink) return;

            const code = row.dataset.code || extractCode(titleLink.textContent) || '未知';
            const date = row.dataset.date || '未知';
            const magnetLinks = row.querySelectorAll('a[href^="magnet:"]');

            magnetLinks.forEach(magnetLink => {
                lines.push(`${code}\t${date}\t${magnetLink.href}`);
            });
        });

        if (lines.length === 0) {
            showToast('⚠️ 未找到磁链', '#f87171');
            return;
        }

        GM_setClipboard(lines.join('\n'));
        showToast(`✅ 已复制 ${lines.length} 条记录（番号 + 日期 + 磁链）`, '#22c55e');
    }

    function showToast(msg, color = '#22c55e') {
        const t = document.createElement('div');
        t.className = 'toast';
        t.style.background = color;
        t.style.color = 'white';
        t.textContent = msg;
        document.body.appendChild(t);
        setTimeout(() => t.remove(), 2400);
    }

    function createSettingsModal() {
        const modal = document.createElement('div');
        modal.style = `position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);background:#1f2937;color:#e5e7eb;
            padding:25px;border-radius:12px;z-index:2147483647;width:480px;max-height:85vh;overflow-y:auto;
            box-shadow:0 25px 70px rgba(0,0,0,0.9);border:1px solid #ff4081;`;
        modal.innerHTML = `
            <h2 style="margin:0 0 20px 0;color:#ff4081">⚙️ 设置</h2>
            <label style="display:block;margin:12px 0"><input type="checkbox" id="autoQuery" ${config.autoQuery?'checked':''}> 自动查询</label>
            <label style="display:block;margin:12px 0">并发数: <input type="number" id="concurrency" value="${config.concurrency}" min="1" max="3" style="width:70px"></label>
            <div style="margin-top:25px;text-align:right">
                <button id="clearCache" style="background:#ca8a04;color:white;padding:9px 18px;margin-right:12px;border:none;border-radius:5px;cursor:pointer">清除缓存</button>
                <button id="saveBtn" style="background:#22c55e;color:black;padding:9px 20px;border:none;border-radius:5px;cursor:pointer;margin-right:8px">💾 保存</button>
                <button id="closeBtn" style="background:#ef4444;color:white;padding:9px 20px;border:none;border-radius:5px;cursor:pointer">关闭</button>
            </div>
        `;
        document.body.appendChild(modal);

        modal.querySelector('#saveBtn').onclick = () => {
            config.autoQuery = modal.querySelector('#autoQuery').checked;
            config.concurrency = parseInt(modal.querySelector('#concurrency').value) || 2;
            GM_setValue('sukebei_config', config);
            showToast('✅ 设置已保存', '#22c55e');
            modal.remove();
        };
        modal.querySelector('#closeBtn').onclick = () => modal.remove();
        modal.querySelector('#clearCache').onclick = () => {
            if (confirm('清除缓存？')) {
                GM_setValue('sukebei_cache', {});
                cache = {};
                showToast('🗑️ 缓存已清除', '#eab308');
            }
        };
    }

    function createControlPanel() {
        if (document.querySelector('.sukebei-enhancer-panel')) return;
        const panel = document.createElement('div');
        panel.className = 'sukebei-enhancer-panel';
        panel.innerHTML = `
            <button class="sukebei-enhancer-btn" id="copyBtn" title="复制三列 (V)">📋</button>
            <button class="sukebei-enhancer-btn" id="queryBtn" title="查询日期 (O)">🔍</button>
            <button class="sukebei-enhancer-btn" id="settingsBtn" title="设置">⚙️</button>
        `;
        document.body.appendChild(panel);

        panel.querySelector('#copyBtn').onclick = copyAllMagnets;
        panel.querySelector('#queryBtn').onclick = () => scanAllRows(true);
        panel.querySelector('#settingsBtn').onclick = createSettingsModal;
    }

    function setupShortcuts() {
        document.addEventListener('keydown', e => {
            if (['INPUT','TEXTAREA'].includes(document.activeElement?.tagName)) return;
            if (e.key.toLowerCase() === 'v') copyAllMagnets();
            if (e.key.toLowerCase() === 'o') scanAllRows(true);
        });
    }

    function init() {
        createControlPanel();
        setupShortcuts();
        setTimeout(() => { if (config.autoQuery) scanAllRows(); }, 1000);

        new MutationObserver(() => setTimeout(() => { if (config.autoQuery) scanAllRows(); }, 600))
            .observe(document.body, {childList: true, subtree: true});

        console.log('%c✅ Sukebei JAV Enhancer v1.9.0 加载成功（增强番号识别）', 'color:#ff4081;font-weight:bold');
    }

    window.addEventListener('load', init);
})();
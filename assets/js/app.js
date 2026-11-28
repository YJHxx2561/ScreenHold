/* ============================================================
 * ScreenHold —— 应用装配：工具栏、访问统计与启动
 * 依赖：config.js、core.js、wallpaper.js、controls.js
 * ============================================================ */
(function () {
    'use strict';

    const SH = window.ScreenHold || {};
    const CFG = SH.cfg || {};
    const { $, $$, toast } = SH;

    /* ============================================================
     * 工具栏：主题、全屏、隐藏界面、设置面板
     * ============================================================ */
    function initToolbar() {
        $('themeToggleBtn') && $('themeToggleBtn').addEventListener('click', function (e) {
            e.stopPropagation();
            SH.setTheme(SH.effectiveTheme() === 'dark' ? 'light' : 'dark');
        });
        $$('[data-theme-choice]').forEach(b => b.addEventListener('click', function (e) {
            e.stopPropagation();
            SH.setTheme(this.getAttribute('data-theme-choice'));
        }));

        const fsBtn = $('fullscreenBtn');
        if (fsBtn) fsBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            if (document.fullscreenElement) document.exitFullscreen();
            else if (document.documentElement.requestFullscreen) {
                document.documentElement.requestFullscreen().catch(() => toast('浏览器拒绝了全屏请求'));
            } else toast('当前浏览器不支持全屏');
        });
        document.addEventListener('fullscreenchange', function () {
            const btn = $('fullscreenBtn');
            if (!btn) return;
            btn.title = document.fullscreenElement ? '退出全屏' : '进入全屏';
        });

        const ui = $('uiLayer'), hint = $('restoreHint');
        let hintTimer = null, hintFadeTimer = null;
        // 提示只短暂出现，随后自动淡出；界面恢复时立即清掉
        function flashHint() {
            if (!hint) return;
            clearTimeout(hintTimer);
            clearTimeout(hintFadeTimer);
            hint.classList.remove('hidden', 'leaving');
            hintTimer = setTimeout(function () {
                hint.classList.add('leaving');
                hintFadeTimer = setTimeout(function () { hint.classList.add('hidden'); }, 450);
            }, 2600);
        }
        function hideHint() {
            if (!hint) return;
            clearTimeout(hintTimer);
            clearTimeout(hintFadeTimer);
            hint.classList.remove('leaving');
            hint.classList.add('hidden');
        }
        $('hideUiBtn') && $('hideUiBtn').addEventListener('click', function (e) {
            e.stopPropagation();
            if (ui) ui.classList.add('hidden-ui');
            $('settingsPanel') && $('settingsPanel').classList.add('hidden');
            flashHint();
        });

        const btn = $('settingsBtn'), panel = $('settingsPanel'), close = $('settingsClose');
        if (btn) btn.addEventListener('click', function (e) {
            e.stopPropagation();
            if (panel) panel.classList.toggle('hidden');
        });
        if (close) close.addEventListener('click', function (e) {
            e.stopPropagation();
            if (panel) panel.classList.add('hidden');
        });
        if (panel) panel.addEventListener('click', function (e) { e.stopPropagation(); });

        document.addEventListener('click', function () {
            if (panel && !panel.classList.contains('hidden')) panel.classList.add('hidden');
            if (ui && ui.classList.contains('hidden-ui')) {
                ui.classList.remove('hidden-ui');
                hideHint();
            }
        });
    }

    /* ============================================================
     * 访问统计：与 desktop-web / my-homepage 相同的 WebViso 后端
     * 首次访问计数一次；每 60 秒只读刷新显示；重新可见计一次；
     * 离开页面用 sendBeacon 兜底。
     * ============================================================ */
    function initStats() {
        const api = CFG.statsApi;
        if (!api) return;
        const path = location.protocol === 'file:' ? '/' : (location.pathname || '/');
        const base = {
            url: path,
            hostname: location.protocol === 'file:' ? 'local-file' : location.hostname,
            referrer: document.referrer || ''
        };
        function paint(pv, uv) {
            if (pv != null) { const el = $('page_pv'); if (el) el.textContent = pv; }
            if (uv != null) { const el = $('page_uv'); if (el) el.textContent = uv; }
        }
        function post(payload) {
            return fetch(api, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(Object.assign({}, base, payload))
            }).then(r => r.json());
        }
        function record() {
            return post({ pv: true, uv: true })
                .then(d => { if (d && d.ret === 'OK' && d.data) paint(d.data.pv, d.data.uv); })
                .catch(() => {});
        }
        function refreshDisplay() {
            return post({})
                .then(d => { if (d && d.ret === 'OK' && d.data && d.data.pv != null) paint(d.data.pv, d.data.uv); })
                .catch(() => {});
        }
        record();
        window.__statsTimer = setInterval(refreshDisplay, 60000);
        document.addEventListener('visibilitychange', function () { if (!document.hidden) record(); });
        window.addEventListener('pagehide', function () {
            try {
                navigator.sendBeacon(api, new Blob([JSON.stringify(Object.assign({}, base, { pv: true, uv: true }))], { type: 'application/json' }));
            } catch (e) {}
        });
    }

    function start() {
        SH.initCore();
        SH.wallpaper.init();
        SH.initControls();
        initToolbar();
        initStats();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
})();

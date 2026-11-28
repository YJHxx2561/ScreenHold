/* ============================================================
 * ScreenHold —— 核心工具、主题、背景与烧屏防护
 * 依赖：config.js。所有模块通过 window.ScreenHold 协作。
 * ============================================================ */
(function () {
    'use strict';

    const CFG = window.SCREENHOLD_CONFIG || {};
    const K = CFG.storageKeys || {};

    const $ = id => document.getElementById(id);
    const $$ = (sel, root) => Array.prototype.slice.call((root || document).querySelectorAll(sel));
    const store = {
        get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
        set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
        remove(k) { try { localStorage.removeItem(k); } catch (e) {} }
    };
    function setText(id, txt) { const el = $(id); if (el) el.textContent = txt; }
    function withBust(url) {
        const sep = url.indexOf('?') === -1 ? '?' : '&';
        return url + sep + 't=' + Date.now() + '&r=' + Math.random().toString(36).slice(2);
    }
    function sha256(text) {
        if (window.crypto && crypto.subtle) {
            return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
                .then(buf => Array.prototype.map.call(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join(''));
        }
        return Promise.resolve('');
    }
    let toastTimer = null;
    function toast(msg) {
        const el = $('toast');
        if (!el) return;
        el.textContent = msg;
        el.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
    }

    /* ============================================================
     * 主题：跟随系统（默认）/ 暗色 / 亮色
     * ============================================================ */
    let themeMode = store.get(K.themeMode, '');
    if (!themeMode) {
        const old = store.get(K.legacyTheme, ''); // 兼容旧版本保存的明暗主题
        themeMode = (old === 'dark' || old === 'light') ? old : 'system';
    }
    if (!['system', 'dark', 'light'].includes(themeMode)) themeMode = 'system';
    const systemDark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

    function effectiveTheme() {
        return themeMode === 'system' ? (systemDark && systemDark.matches ? 'dark' : 'light') : themeMode;
    }
    function applyTheme(opts) {
        const eff = effectiveTheme();
        document.documentElement.setAttribute('data-theme', eff);
        $$('[data-theme-choice]').forEach(b => b.classList.toggle('active', b.getAttribute('data-theme-choice') === themeMode));
        const use = document.querySelector('#themeToggleBtn use');
        if (use) use.setAttribute('href', eff === 'dark' ? '#i-moon' : '#i-sun');
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute('content', eff === 'dark' ? '#050505' : '#f4f2ed');
        const btn = $('themeToggleBtn');
        if (btn) {
            const label = themeMode === 'system' ? '跟随系统（' + (eff === 'dark' ? '暗色' : '亮色') + '）' : (eff === 'dark' ? '暗色' : '亮色');
            btn.title = '当前' + label + '，点击切换明暗';
        }
        // 主题变化时纯色背景回到该主题默认值，避免白字白底等“切换无效”的观感
        if (opts && opts.resetSolid && solidColorPicked) {
            solidColor = '';
            solidColorPicked = false;
            store.remove(K.solidColor);
        }
        applySolidColor();
    }
    function setTheme(next) {
        themeMode = ['system', 'dark', 'light'].includes(next) ? next : 'system';
        store.set(K.themeMode, themeMode);
        store.set(K.legacyTheme, themeMode);
        applyTheme({ resetSolid: true });
    }
    function initSystemTheme() {
        if (!systemDark) return;
        const onChange = () => { if (themeMode === 'system') applyTheme({ resetSolid: true }); };
        if (systemDark.addEventListener) systemDark.addEventListener('change', onChange);
        else if (systemDark.addListener) systemDark.addListener(onChange);
    }

    /* ============================================================
     * 背景：纯色 / 随机图
     * ============================================================ */
    let bgMode = store.get(K.bgMode, 'solid');
    if (bgMode !== 'solid' && bgMode !== 'random') bgMode = 'solid';
    let solidColorPicked = !!store.get(K.solidColor, '');
    let solidColor = store.get(K.solidColor, '');

    function defaultSolid() { return effectiveTheme() === 'dark' ? '#050505' : '#f4f2ed'; }
    function applySolidColor() {
        document.documentElement.style.setProperty('--solid-bg', solidColor || defaultSolid());
        const input = $('solidColorInput');
        if (input) input.value = solidColor || defaultSolid();
        $$('.swatch').forEach(b => b.classList.toggle('active', b.getAttribute('data-color') === (solidColor || defaultSolid())));
    }
    function updateBgUI() {
        $$('[data-bg]').forEach(b => b.classList.toggle('active', b.getAttribute('data-bg') === bgMode));
        $('solidOptions') && $('solidOptions').classList.toggle('hidden', bgMode !== 'solid');
        $('randomOptions') && $('randomOptions').classList.toggle('hidden', bgMode !== 'random');
        document.body.classList.toggle('random-bg', bgMode === 'random');
        const badge = $('bgBadge');
        if (badge) {
            badge.classList.toggle('on', bgMode === 'random');
            badge.innerHTML = '<i class="badge-dot"></i>' + (bgMode === 'random' ? '随机图背景' : '纯色背景');
        }
    }
    function setBgMode(mode) {
        bgMode = mode === 'random' ? 'random' : 'solid';
        store.set(K.bgMode, bgMode);
        updateBgUI();
        const wp = window.ScreenHold && window.ScreenHold.wallpaper;
        if (!wp) return;
        if (bgMode === 'random') { wp.load(); wp.scheduleAuto(); }
        else wp.stopAutoForSolid();
    }
    function renderSwatches() {
        const box = $('solidSwatches');
        if (box) {
            (CFG.solidBackgrounds || []).forEach(item => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'swatch';
                b.title = item.name;
                b.setAttribute('aria-label', item.name);
                b.setAttribute('data-color', item.color);
                b.style.background = item.color;
                b.addEventListener('click', () => pickSolid(item.color));
                box.appendChild(b);
            });
        }
        const input = $('solidColorInput');
        if (input) input.addEventListener('input', function () { pickSolid(this.value); });
    }
    function pickSolid(color) {
        solidColor = color;
        solidColorPicked = true;
        store.set(K.solidColor, color);
        applySolidColor();
    }

    /* ============================================================
     * OLED 烧屏防护
     * ============================================================ */
    let burnEnabled = store.get(K.burn, '1') === '1';
    let burnLevel = store.get(K.burnLevel, 'standard');
    if (!(burnLevel in (CFG.burnLevels || {}))) burnLevel = 'standard';
    function applyBurn() {
        const cfg = (CFG.burnLevels || {})[burnLevel];
        document.body.classList.toggle('burn-active', burnEnabled);
        document.documentElement.style.setProperty('--drift-x', cfg.x);
        document.documentElement.style.setProperty('--drift-y', cfg.y);
        document.documentElement.style.setProperty('--burn-period', cfg.period);
        $$('[data-burn]').forEach(b => b.classList.toggle('active', b.getAttribute('data-burn') === burnLevel));
        const badge = $('burnBadge');
        if (badge) {
            badge.className = 'badge' + (burnEnabled ? ' on' : '');
            badge.innerHTML = '<i class="badge-dot"></i>' + (burnEnabled ? '烧屏防护开启' : '烧屏防护关闭');
        }
        setText('burnState', burnEnabled
            ? cfg.label + '强度 · 每 ' + cfg.seconds + ' 秒微移一次，背景亮度缓慢呼吸'
            : '防护已关闭，静态元素可能长时间停留在同一批像素上');
    }
    function initBurn() {
        const toggle = $('burnToggle');
        if (toggle) {
            toggle.checked = burnEnabled;
            toggle.addEventListener('change', function () {
                burnEnabled = this.checked;
                store.set(K.burn, burnEnabled ? '1' : '0');
                applyBurn();
            });
        }
        $$('[data-burn]').forEach(b => b.addEventListener('click', function (e) {
            e.stopPropagation();
            burnLevel = this.getAttribute('data-burn');
            store.set(K.burnLevel, burnLevel);
            applyBurn();
        }));
        applyBurn();
    }

    function initCore() {
        renderSwatches();
        initSystemTheme();
        applyTheme();
        updateBgUI();
        applySolidColor();
        $$('[data-bg]').forEach(b => b.addEventListener('click', function (e) {
            e.stopPropagation();
            setBgMode(this.getAttribute('data-bg'));
        }));
        initBurn();
    }

    window.ScreenHold = window.ScreenHold || {};
    Object.assign(window.ScreenHold, {
        cfg: CFG, keys: K,
        $, $$, store, setText, withBust, sha256, toast,
        effectiveTheme, setTheme, applyTheme, initSystemTheme,
        isRandom: () => bgMode === 'random',
        setBgMode, updateBgUI, applySolidColor, initCore
    });
})();

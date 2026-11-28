/* ============================================================
 * ScreenHold —— 随机图模块
 * 完整复刻 desktop-web 的图源、图集、接口、CDN 与自动更换方式。
 * 依赖：config.js、core.js
 * ============================================================ */
(function () {
    'use strict';

    const SH = window.ScreenHold || {};
    const CFG = SH.cfg || {};
    const K = SH.keys || {};
    const { $, $$, store, setText, withBust, sha256, toast } = SH;
    const WALLPAPER_SOURCES = CFG.wallpaperSources || {};
    const WALLPAPER_CDNS = CFG.wallpaperCdns || {};
    const WALLPAPER_APIS = CFG.wallpaperApis || {};
    const WALLPAPER_GALLERIES = CFG.wallpaperGalleries || {};
    const WALLPAPER_GALLERY_HASH = CFG.wallpaperGalleryPasswordHash || '';

    let source = store.get(K.wallpaperSource, 'dmoe');
    if (!WALLPAPER_SOURCES[source]) source = 'dmoe';
    let api = store.get(K.wallpaperApi, 'imgsss');
    if (api === 'imgss') { api = 'imgsss'; store.set(K.wallpaperApi, api); } // 迁移旧键名
    if (!WALLPAPER_APIS[api]) api = 'imgsss';
    let gallery = '1';
    let galleryType = store.get(K.wallpaperGalleryType, 'image');
    let unlocked = false;
    try { unlocked = sessionStorage.getItem(K.galleryUnlocked) === '1'; } catch (e) {}
    let media = store.get(K.wallpaperMedia, 'image');
    if (['image', 'acg', 'video'].indexOf(media) === -1) media = 'image';
    let cdn = store.get(K.wallpaperCdn, 'eo');
    if (!WALLPAPER_CDNS[cdn]) cdn = 'cf';
    let customApi = store.get(K.wallpaperCustomApi, '');
    let autoEnabled = store.get(K.wallpaperAutoEnabled, '0') === '1';
    let autoInterval = parseInt(store.get(K.wallpaperAutoInterval, '60'), 10);
    if (isNaN(autoInterval) || autoInterval < 5) autoInterval = 60;
    let autoTimer = null;

    /* ---------- URL 构造 ---------- */
    function orientation() { return window.innerWidth / window.innerHeight >= 1 ? 'landscape' : 'portrait'; }
    function mediaType() {
        if (gallery !== '1') return galleryType;
        return media === 'image' ? orientation() : media;
    }
    function selfPath() {
        const cfg = WALLPAPER_APIS[api] || WALLPAPER_APIS.imgsss;
        return cfg.base + gallery + '/' + cdn + '/' + mediaType();
    }
    function buildUrl() {
        if (source === 'custom' && customApi) return withBust(customApi);
        if (source === 'dmoe') return withBust(WALLPAPER_SOURCES.dmoe.url);
        if (source === 'selfhost') return withBust(selfPath());
        if (Math.random() < 0.5) return withBust(WALLPAPER_SOURCES.dmoe.url); // mixed
        return withBust(selfPath());
    }

    /* ---------- 双层交叉淡入 ---------- */
    const layerA = $('wallpaper'), layerB = $('wallpaperFade');
    let front = layerA, back = layerB;
    let loadToken = 0;

    function clearVideo(layer) {
        if (!layer) return;
        $$('video', layer).forEach(v => { try { v.pause(); } catch (e) {} v.remove(); });
    }
    function pauseVideo(layer) {
        if (!layer) return;
        $$('video', layer).forEach(v => { try { v.pause(); } catch (e) {} });
    }
    function fadeIn(token, done) {
        if (token !== loadToken || !back) { if (done) done(); return; }
        back.style.opacity = '0';
        back.classList.add('loaded');
        setTimeout(function () { if (token === loadToken) back.style.opacity = '1'; }, 50);
        setTimeout(function () {
            if (token !== loadToken) return;
            if (front) { front.style.opacity = '0'; front.classList.remove('loaded'); pauseVideo(front); }
            const tmp = front; front = back; back = tmp;
            if (done) done();
        }, 900);
    }
    function load() {
        if (!SH.isRandom()) return;
        const refreshBtn = $('refreshBgBtn');
        const token = ++loadToken;
        if (refreshBtn) refreshBtn.classList.add('loading');
        const url = buildUrl();
        let settled = false, videoTried = false, fallbackTimer = null;
        const stopLoading = () => { if (refreshBtn && token === loadToken) refreshBtn.classList.remove('loading'); };

        function present(kind, videoEl) {
            if (settled || token !== loadToken || !back) return;
            settled = true;
            clearTimeout(fallbackTimer);
            clearVideo(back);
            if (kind === 'video') {
                back.style.backgroundImage = '';
                back.appendChild(videoEl);
                const p = videoEl.play();
                if (p && p.catch) p.catch(function () {});
            } else {
                back.style.backgroundImage = 'url("' + url.replace(/"/g, '%22') + '")';
            }
            back.dataset.media = kind;
            fadeIn(token, stopLoading);
        }
        function tryVideo() {
            if (settled || videoTried || token !== loadToken || !back) return;
            videoTried = true;
            clearTimeout(fallbackTimer);
            clearVideo(back);
            back.style.backgroundImage = '';
            const video = document.createElement('video');
            video.className = 'wallpaper-video';
            video.autoplay = true;
            video.loop = true;
            video.muted = true;
            video.playsInline = true;
            video.setAttribute('playsinline', '');
            video.setAttribute('webkit-playsinline', '');
            video.preload = 'auto';
            video.setAttribute('aria-hidden', 'true');
            let videoSettled = false;
            video.addEventListener('loadeddata', function () {
                if (videoSettled) return;
                videoSettled = true;
                present('video', video);
            }, { once: true });
            video.addEventListener('error', function () {
                if (videoSettled) return;
                videoSettled = true;
                clearVideo(back);
                settled = true;
                clearTimeout(fallbackTimer);
                stopLoading();
            }, { once: true });
            video.src = url;
            back.appendChild(video);
        }
        const img = new Image();
        img.onload = function () { present('image'); };
        img.onerror = function () { tryVideo(); };
        img.src = url;
        fallbackTimer = setTimeout(function () { if (!settled) tryVideo(); }, 12000);
    }
    function stopAutoForSolid() {
        if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
        [layerA, layerB].forEach(layer => {
            if (!layer) return;
            layer.style.opacity = '0';
            layer.classList.remove('loaded');
            clearVideo(layer);
        });
    }

    /* ---------- 自动更换 ---------- */
    function scheduleAuto() {
        if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
        if (!autoEnabled || !SH.isRandom()) return;
        autoTimer = setInterval(load, autoInterval * 1000);
    }
    function updateAutoUI() {
        const toggle = $('autoWpEnabled'), input = $('autoWpInterval'), status = $('autoWpStatus');
        if (toggle) toggle.checked = autoEnabled;
        if (input) input.value = autoInterval;
        $$('.auto-wp-preset').forEach(b => b.classList.toggle('active', parseInt(b.getAttribute('data-sec'), 10) === autoInterval));
        if (status) {
            const min = Math.floor(autoInterval / 60), sec = autoInterval % 60;
            const label = autoInterval >= 60 ? (min + '分' + (sec ? sec + '秒' : '')) : (autoInterval + '秒');
            status.textContent = autoEnabled ? '已开启 · 每 ' + label + ' 更换' : '已关闭';
        }
    }
    function setAutoEnabled(on) {
        autoEnabled = !!on;
        store.set(K.wallpaperAutoEnabled, autoEnabled ? '1' : '0');
        if (autoEnabled && !SH.isRandom()) SH.setBgMode('random');
        updateAutoUI();
        scheduleAuto();
    }
    function setAutoInterval(sec) {
        sec = parseInt(sec, 10);
        if (isNaN(sec) || sec < 5) sec = 60;
        autoInterval = sec;
        store.set(K.wallpaperAutoInterval, String(autoInterval));
        updateAutoUI();
        scheduleAuto();
    }

    /* ---------- 图源菜单 ---------- */
    function applySourceMenu() {
        $$('.source-option').forEach(btn => btn.classList.toggle('active', btn.getAttribute('data-source') === source));
        const isApiSource = source === 'selfhost';
        ['wpGalleryOptions', 'wpApiOptions', 'wpMediaOptions', 'wpCdnOptions'].forEach(id => {
            const el = $(id);
            if (el) el.classList.toggle('hidden', !isApiSource);
        });
        $$('[data-gallery]').forEach(b => b.classList.toggle('active', b.getAttribute('data-gallery') === gallery));
        $$('[data-api]').forEach(b => b.classList.toggle('active', b.getAttribute('data-api') === api));
        $$('[data-cdn]').forEach(b => b.classList.toggle('active', b.getAttribute('data-cdn') === cdn));
        const seg = $('wpMediaSeg');
        const cfg = WALLPAPER_GALLERIES[gallery] || WALLPAPER_GALLERIES['1'];
        const currentType = gallery === '1' ? media : galleryType;
        if (seg) {
            seg.innerHTML = '';
            cfg.types.forEach(t => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'seg-btn' + (t.id === currentType ? ' active' : '');
                b.textContent = t.label;
                b.setAttribute('data-media-choice', t.id);
                seg.appendChild(b);
            });
        }
        const box = $('wpCustomApi'), input = $('wpCustomApiInput');
        if (box) box.classList.toggle('hidden', source !== 'custom');
        if (input && source === 'custom') input.value = customApi;
        const name = (WALLPAPER_SOURCES[source] || {}).name || '';
        const suffix = source === 'selfhost' ? ' · ' + ((WALLPAPER_APIS[api] || {}).name || '') : '';
        setText('bgSourceName', '当前图源：' + name + suffix);
    }
    // 任何图源/接口/图集/内容/CDN 变更都统一切到随机图并刷新
    function useRandom() {
        if (SH.isRandom()) load();
        else SH.setBgMode('random');
    }
    function pickSource(picked) {
        source = picked;
        store.set(K.wallpaperSource, source);
        applySourceMenu();
        useRandom();
    }
    function applyGallery(picked) {
        gallery = picked;
        const cfg = WALLPAPER_GALLERIES[picked] || WALLPAPER_GALLERIES['1'];
        galleryType = cfg.types[0].id;
        store.set(K.wallpaperGalleryType, galleryType);
        applySourceMenu();
        useRandom();
    }

    function init() {
        applySourceMenu();
        updateAutoUI();
        if (SH.isRandom()) { SH.updateBgUI(); load(); scheduleAuto(); }

        const refreshBtn = $('refreshBgBtn');
        if (refreshBtn) refreshBtn.addEventListener('click', load);

        $$('.source-option').forEach(btn => btn.addEventListener('click', function (e) {
            e.stopPropagation();
            const picked = this.getAttribute('data-source');
            if (picked === 'custom' && !customApi) {
                source = 'custom';
                store.set(K.wallpaperSource, source);
                applySourceMenu();
                const input = $('wpCustomApiInput');
                if (input) input.focus();
                return;
            }
            pickSource(picked);
        }));
        $$('[data-gallery]').forEach(btn => btn.addEventListener('click', function (e) {
            e.stopPropagation();
            const picked = this.getAttribute('data-gallery');
            const cfg = WALLPAPER_GALLERIES[picked];
            if (cfg && cfg.locked && !unlocked) {
                const input = window.prompt('「' + cfg.name + '」需要密码，请输入：');
                if (input === null) return;
                sha256(input).then(function (hash) {
                    if (hash && hash === WALLPAPER_GALLERY_HASH) {
                        unlocked = true;
                        try { sessionStorage.setItem(K.galleryUnlocked, '1'); } catch (er) {}
                        applyGallery(picked);
                    } else {
                        window.alert('密码错误，无法访问该图集。');
                    }
                }).catch(function () { window.alert('当前环境无法校验密码（需 HTTPS 或 localhost）。'); });
                return;
            }
            applyGallery(picked);
        }));
        $$('[data-api]').forEach(btn => btn.addEventListener('click', function (e) {
            e.stopPropagation();
            api = this.getAttribute('data-api');
            store.set(K.wallpaperApi, api);
            applySourceMenu();
            useRandom();
        }));
        const mediaSeg = $('wpMediaSeg');
        if (mediaSeg) mediaSeg.addEventListener('click', function (e) {
            const btn = e.target.closest('[data-media-choice]');
            if (!btn) return;
            e.stopPropagation();
            const choice = btn.getAttribute('data-media-choice');
            if (gallery === '1') { media = choice; store.set(K.wallpaperMedia, media); }
            else { galleryType = choice; store.set(K.wallpaperGalleryType, galleryType); }
            applySourceMenu();
            useRandom();
        });
        $$('[data-cdn]').forEach(btn => btn.addEventListener('click', function (e) {
            e.stopPropagation();
            cdn = this.getAttribute('data-cdn');
            store.set(K.wallpaperCdn, cdn);
            applySourceMenu();
            useRandom();
        }));

        const apiInput = $('wpCustomApiInput'), apiSave = $('wpCustomApiSave');
        function saveCustomApi() {
            if (!apiInput) return;
            let val = apiInput.value.trim();
            if (!val) { apiInput.placeholder = '请先输入 API 地址'; return; }
            if (!/^https?:\/\//i.test(val)) val = 'https://' + val;
            customApi = val;
            store.set(K.wallpaperCustomApi, customApi);
            pickSource('custom');
            toast('自定义图源已保存');
        }
        if (apiSave) apiSave.addEventListener('click', function (e) { e.stopPropagation(); saveCustomApi(); });
        if (apiInput) {
            apiInput.addEventListener('click', e => e.stopPropagation());
            apiInput.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') saveCustomApi(); });
        }

        const toggle = $('autoWpEnabled');
        if (toggle) {
            toggle.addEventListener('click', e => e.stopPropagation());
            toggle.addEventListener('change', function () { setAutoEnabled(this.checked); });
        }
        $$('.auto-wp-preset').forEach(b => b.addEventListener('click', function (e) {
            e.stopPropagation();
            setAutoInterval(parseInt(this.getAttribute('data-sec'), 10));
            if (!autoEnabled) setAutoEnabled(true);
        }));
        const intervalInput = $('autoWpInterval');
        if (intervalInput) intervalInput.addEventListener('change', function () { setAutoInterval(this.value); });
        const up = $('intervalUp'), down = $('intervalDown');
        if (up) up.addEventListener('click', function (e) { e.stopPropagation(); setAutoInterval(autoInterval + 5); });
        if (down) down.addEventListener('click', function (e) { e.stopPropagation(); setAutoInterval(Math.max(5, autoInterval - 5)); });
    }

    window.ScreenHold = window.ScreenHold || {};
    window.ScreenHold.wallpaper = { init, load, stopAutoForSolid, scheduleAuto };
})();

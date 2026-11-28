/* ============================================================
 * ScreenHold —— 配置文件
 *
 * 纯静态站点，无需构建。日常维护只需改这个文件，保存刷新即可：
 *   · 随机图图源      → WALLPAPER_SOURCES / WALLPAPER_APIS
 *   · 纯色背景色板    → SOLID_BACKGROUNDS
 *   · OLED 防护强度   → BURN_LEVELS
 *   · 访问统计后端    → STATS_API
 *   · 图集密码哈希    → WALLPAPER_GALLERY_PASSWORD_HASH
 *   · 本地存储键名    → STORAGE_KEYS（交互代码不写死键名）
 *
 * 随机图部分完整沿用 desktop-web 项目的图源、接口与选择方式。
 * ============================================================ */

(function (global) {
    'use strict';

    /* ---------- 纯色背景色板 ---------- */
    const SOLID_BACKGROUNDS = [
        { id: 'void',   name: '纯黑',   color: '#050505' },
        { id: 'graphite', name: '石墨', color: '#161719' },
        { id: 'ink',    name: '墨蓝',   color: '#0b1220' },
        { id: 'paper',  name: '纸白',   color: '#f4f2ed' },
        { id: 'sand',   name: '暖沙',   color: '#e9dfcf' },
        { id: 'mint',   name: '青雾',   color: '#dceae4' }
    ];

    /* ---------- 随机图图源（复刻 desktop-web） ----------
     * dmoe     樱花 DMOE 二次元随机图
     * selfhost 作者自建图源（内含 3 种接口方式，见 WALLPAPER_APIS）
     * mixed    在 dmoe 与 selfhost（当前自建接口）之间随机
     * custom   用户自定义 API（浏览器端输入并保存）
     *
     * 自建图源由 img-api-function 搭建，路径模板 /api/{repo}/{cdn}/{type}：
     *   imgsss https://imgsss.api.yjhup.com  PHP 平台 HelioHost
     *   imgs   https://imgs.api.yjhup.com    PHP 平台 serv00
     *   img    https://img.api.yjhup.com     Cloudflare Pages Functions
     * cdn=cf/eo；type 为 landscape/portrait（按屏幕）、acg（动图）、video（视频）。
     */
    const WALLPAPER_APIS = {
        imgsss: { name: 'HelioHost', base: 'https://imgsss.api.yjhup.com/api/' },
        imgs:  { name: 'Serv00',       base: 'https://imgs.api.yjhup.com/api/' },
        img:   { name: 'Cloudflare Pages', base: 'https://img.api.yjhup.com/api/' }
    };
    const WALLPAPER_CDNS = {
        cf: { name: 'Cloudflare' },
        eo: { name: 'EdgeOne' }
    };
    // 密码不明文存储：SHA-256 校验，哈希值与 desktop-web 保持一致。
    const WALLPAPER_GALLERY_PASSWORD_HASH = 'e8d14712afcd674d958597b51fe1024a4fe309640c43e211157acb471b6fa02d';
    const WALLPAPER_GALLERIES = {
        '1':  { name: '主图库', locked: false, types: [
            { id: 'image', label: '图片' }, { id: 'acg', label: 'ACG 动图' }, { id: 'video', label: '视频' }
        ] },
        mp:   { name: '绘本图库', locked: true, types: [
            { id: 'random', label: '全部随机' }
        ] },
        p:    { name: '精选图库', locked: true, types: [
            { id: 'random', label: '全部随机' }
        ] }
    };
    const WALLPAPER_SOURCES = {
        dmoe:     { name: '樱花 DMOE · 二次元', url: 'https://www.dmoe.cc/random.php' },
        selfhost: { name: '作者自建图源', url: WALLPAPER_APIS.imgsss.base },
        mixed:    { name: '两者随机', url: '' },
        custom:   { name: '自定义图源', url: '' }
    };

    /* ---------- 访问统计（与 desktop-web / my-homepage 同一 WebViso 后端） ---------- */
    const STATS_API = 'https://stats.web.yjhup.com/api/visit';

    /* ---------- OLED 烧屏防护强度 ----------
     * 位移幅度很小，只是避免静态像素长期受同一刺激，不影响阅读。
     */
    const BURN_LEVELS = {
        gentle:   { x: '0.6px', y: '0.6px', period: '150s', label: '轻柔', seconds: 150 },
        standard: { x: '1.5px', y: '1.5px', period: '90s',  label: '标准', seconds: 90 },
        strong:   { x: '3px',   y: '3px',   period: '45s',  label: '加强', seconds: 45 }
    };

    /* ---------- localStorage / sessionStorage 键名 ----------
     * 集中在此处，避免散落在交互代码里；壁纸相关键沿用 desktop-web，
     * 便于两个站点之间迁移用户设置。
     */
    const STORAGE_KEYS = {
        themeMode: 'screenhold-theme-mode',
        legacyTheme: 'screenhold-theme',
        bgMode: 'screenhold-bg-mode',
        solidColor: 'screenhold-solid-color',
        wake: 'screenhold-wake',
        timerMode: 'screenhold-timer-mode',
        burn: 'screenhold-burn',
        burnLevel: 'screenhold-burn-level',
        wallpaperSource: 'wallpaper-source',
        wallpaperApi: 'wallpaper-api',
        wallpaperGalleryType: 'wallpaper-gallery-type',
        wallpaperMedia: 'wallpaper-media',
        wallpaperCdn: 'wallpaper-cdn',
        wallpaperCustomApi: 'wallpaper-custom-api',
        wallpaperAutoEnabled: 'wallpaper-auto-enabled',
        wallpaperAutoInterval: 'wallpaper-auto-interval',
        galleryUnlocked: 'wp-gallery-unlocked'
    };

    global.SCREENHOLD_CONFIG = {
        solidBackgrounds: SOLID_BACKGROUNDS,
        wallpaperSources: WALLPAPER_SOURCES,
        wallpaperCdns: WALLPAPER_CDNS,
        wallpaperApis: WALLPAPER_APIS,
        wallpaperGalleries: WALLPAPER_GALLERIES,
        wallpaperGalleryPasswordHash: WALLPAPER_GALLERY_PASSWORD_HASH,
        burnLevels: BURN_LEVELS,
        storageKeys: STORAGE_KEYS,
        statsApi: STATS_API
    };
})(window);

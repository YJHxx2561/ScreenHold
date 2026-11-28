# ScreenHold

一个纯静态的「屏幕常亮助手」。打开页面即可阻止设备熄屏，同时提供计时、OLED 烧屏防护和多种背景选择。无需构建、无需数据库，把文件丢到任意静态托管即可运行。

## 功能

| 模块 | 说明 |
| --- | --- |
| 屏幕常亮 | 使用 Screen Wake Lock API 阻止熄屏，默认开启；切到后台再返回会自动重新申请。浏览器不支持或拒绝时给出明确提示 |
| 计时 | 正计时记录本次常亮时长；倒计时支持手动设定与 5 / 15 / 25 / 60 分钟快捷时长，结束时有文字与标题提示 |
| OLED 烧屏防护 | 默认开启，按轻柔 / 标准 / 加强三档周期性地微移界面元素并让背景亮度缓慢呼吸，降低静态像素长期停留在同一位置的风险 |
| 背景 | 纯色背景（内置色板 + 自定义取色）与随机图背景可切换 |
| 随机图 | 完整复刻 desktop-web 的实现：樱花 DMOE、作者自建图源、两者随机、自定义图源；自建图源可选 HelioHost / Serv00 / Cloudflare Pages 三种接口，主图库 / 绘本 / 精选三个图集（后两者需密码解锁，仅本次会话有效），图片 / ACG 动图 / 视频三种内容类型，Cloudflare / EdgeOne 两种 CDN，并可设置自动更换间隔 |
| 主题 | 跟随系统（默认）/ 暗色 / 亮色，三态可切换并记忆 |
| 访问统计 | 使用与 desktop-web、my-homepage 相同的 WebViso 后端，页脚显示访问人次与人数 |
| 页脚 | 只显示版权信息，不显示备案信息 |

所有用户选择（主题、背景、图源、计时模式、唤醒锁、烧屏防护等）都保存在浏览器 `localStorage` 中；绘本 / 精选图集的解锁状态保存在 `sessionStorage`，关闭标签页后失效。

## 目录结构

```
.
├── index.html              页面结构与设置面板
├── assets/
│   ├── config.js           ★ 所有可配置项：图源、色板、防护强度、存储键名、统计后端
│   ├── style.css           样式、设计变量、响应式规则、烧屏防护动画
│   └── js/
│       ├── core.js         工具函数、主题、背景、烧屏防护
│       ├── wallpaper.js    随机图：图源 / 图集 / 接口 / CDN / 自动更换
│       ├── controls.js     屏幕常亮（Wake Lock）与计时器
│       └── app.js          工具栏、访问统计、启动装配
└── README.md
```

日常维护只需修改 `assets/config.js`，保存刷新即可生效；交互代码不写死存储键名。脚本按 `config → core → wallpaper → controls → app` 的顺序加载，通过 `window.ScreenHold` 命名空间协作。

## 本地预览

直接双击 `index.html` 可以打开，但 Wake Lock、图集密码校验（Web Crypto）等功能需要安全上下文，建议用本地 HTTP 服务预览：

```bash
# Python 3
python -m http.server 8777

# 或 Node.js
npx serve -l 8777
```

然后访问 `http://localhost:8777`。

## 部署方式

项目是纯静态站点，构建命令留空，输出目录为 `.`（或 `/`）。任选其一：

### 1. Cloudflare Pages（推荐）

- **连接 Git 仓库**：Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git，选择本仓库；Framework preset = `None`，Build command 留空，Build output directory = `/`，Deploy。
- **直接上传**：Cloudflare Dashboard → Workers & Pages → Create → Pages → Upload assets，把整个项目目录拖进去（含 `assets/` 与 `index.html`），Deploy。

### 2. GitHub Pages

仓库 → Settings → Pages → Source 选 `Deploy from a branch`，分支选 `main`，目录选 `/ (root)`，保存后等待部署。

访问地址为 `https://<用户名>.github.io/ScreenHold/`。若样式或脚本 404，检查 `index.html` 中是否使用了相对路径（本项目已使用相对路径）。

### 3. Vercel

Vercel → Add New → Project，导入本仓库；Framework Preset 选 `Other`，Build Command 留空，Output Directory 填 `.`，Deploy。

### 4. Netlify

Netlify → Add new site → Import an existing project，导入本仓库；Build command 留空，Publish directory 填 `.`，Deploy。

### 5. 任意静态服务器 / 对象存储

把整个目录上传到 Nginx、Apache、腾讯云 COS、阿里云 OSS 等支持静态托管的服务，入口指向 `index.html` 即可，无需特殊配置。

## 说明

- **HTTPS 是推荐环境**：Wake Lock 与图集密码校验（Web Crypto）通常要求安全上下文（`https://` 或 `localhost`）；用 `file://` 双击打开时这些能力可能不可用，页面会自动降级并给出提示。
- **访问统计**：后端为 `https://stats.web.yjhup.com/api/visit`，按域名与路径区分站点；不想统计时把 `assets/config.js` 的 `statsApi` 置空即可。
- **随机图接口**：DMOE 与作者自建图源均为公开接口，无需密钥；自定义图源地址由用户在页面设置面板中输入，只保存在本地浏览器。
- **密码校验**：绘本 / 精选图集的密码不明文存储，代码里只放 SHA-256 哈希；校验在浏览器本地进行，密码不会上传。

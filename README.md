# 墨起山海 · 国风沉浸首页

一个零依赖的静态单页：水墨开场 → 山峦浮现 → 云海流动 → 仙鹤掠过 → 朱砂印章，五个场景以墨迹遮罩转场串联；由 Nginx 托管，并预留独立的 `/api/` 子路径供你的接口接入。

## 快速开始

```bash
# 启动（默认宿主机端口 8080）
docker compose up -d

# 打开主页
# http://127.0.0.1:8080/

# 停止
docker compose down
```

单一命令启动：`docker compose up -d`。如需修改端口，先复制配置再调整：

```bash
cp .env.example .env
# 编辑 .env：HTTP_PORT=9090
docker compose up -d --force-recreate
```

## 路由约定

| 路径 | 行为 |
| --- | --- |
| `/` | 主页 HTML |
| `/assets/**` | CSS / JS / SVG 静态资源（缺失文件返回 404） |
| `/api/`、`/api/<任意路径>` | 代理到 `API_UPSTREAM`；默认返回占位 JSON，绝不返回主页 HTML |
| `/api` | 308 重定向到 `/api/` |
| 其他未知非 API 路径 | 回退到主页 HTML（SPA fallback） |

验证命令：

```bash
curl -i http://127.0.0.1:8080/
curl -i http://127.0.0.1:8080/assets/css/style.css
curl -i http://127.0.0.1:8080/api/
curl -i http://127.0.0.1:8080/api/health
curl -i http://127.0.0.1:8080/api
curl -i http://127.0.0.1:8080/some/deep/page
curl -i http://127.0.0.1:8080/missing.css

# 容器内检查 Nginx 语法
docker compose exec web nginx -t
```

默认占位响应：

```json
{"status":"ok","message":"API placeholder"}
```

## 接入你自己的接口

1. `cp .env.example .env`。
2. 修改 `.env` 中的 `API_UPSTREAM`，值为你的服务地址，**只填 origin**：

   ```dotenv
   API_UPSTREAM=http://backend:3000
   ```

   不要写成 `http://backend:3000/v1/`：代理会保留原始 `/api/...` 路径，带路径会导致上游地址被改写。
3. 重建容器让环境变量生效：

   ```bash
   docker compose up -d --force-recreate web
   ```

4. 验证：`curl -i http://127.0.0.1:8080/api/health`，响应应来自你的上游而非占位 JSON 或主页 HTML。

代理已透传 `Host`、`X-Real-IP`、`X-Forwarded-For`、`X-Forwarded-Proto`、`X-Forwarded-Host`。若你的上游部署在宿主机而非 Compose 网络内，请使用 `host.docker.internal`（macOS / Windows 开箱可用；Linux 需要额外主机映射）。本仓库不含任何凭据；如上游需要鉴权，请在你的环境中补充 header 配置，不要把密钥写入仓库。

## 目录结构

```text
.
├─ docker-compose.yml             # 一键启动 Nginx
├─ .env.example                   # 端口与 API 上游示例（无凭据）
├─ nginx/
│  └─ default.conf.template       # 静态托管、SPA fallback、gzip/缓存、独立 /api/
├─ site/
│  ├─ index.html                  # 语义化页面结构与全部示例文案
│  └─ assets/
│     ├─ css/style.css            # 设计令牌、动画、响应式、可访问性降级
│     ├─ js/main.js               # 场景状态机、滚动显现、粒子与视差降级
│     └─ media/*.svg              # 本地水墨/山云/仙鹤/印章装饰图
└─ README.md
```

## 修改文案与场景

- 页面标题、首屏文案、章节文字：直接编辑 `site/index.html` 中标注「文案可替换」的段落。
- 场景数量与顺序：`site/index.html` 中的 `[data-scene]` 节点；`site/assets/js/main.js` 会自动读取数量与顺序。
- 配色：`site/assets/css/style.css` 顶部的 `:root` 设计令牌。

## 可访问性与动效说明

- 语义化 `header/main/footer`、全页唯一 `h1`、中文 `lang="zh-CN"` 与 viewport 声明。
- 自动转场提供「上一个 / 暂停或继续 / 下一个」按钮，键盘可达且有清晰焦点环；手动操作会重置自动播放计时，切换结果通过 `aria-live` 播报。
- 尊重 `prefers-reduced-motion: reduce`：自动播放默认暂停，粒子、视差、遮罩与入场动画停止，内容仍完整可读可操作。
- 装饰性 SVG 与粒子均对辅助技术隐藏；按钮触控区域不小于 44×44 CSS px。

## 已知边界

- HTTPS / 域名 / CDN 未实施，仅在 Nginx 模板中留扩展位。
- 占位 JSON 不是业务接口，仅用于验证 `/api/` 路由独占；真实接口请按上文配置上游。
- 无外部字体、图片或脚本依赖；旧浏览器会降级为静态可读页面（无堆叠场景动画）。

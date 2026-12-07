# 部署说明（GitHub Pages）

本站是纯静态站点，产物为 `docs/.vitepress/dist`。仓库已内置 GitHub Actions 工作流（`.github/workflows/deploy.yml`），**推 `main` 即自动校验、构建、发布**，无需本地手动打包上传。

`npm run build` 末尾会自动执行 `scripts/postbuild.mjs`：按产物里真实存在的页面生成 `sitemap.xml`，并在 `robots.txt` 里声明 Sitemap（未配置 `VITEPRESS_SITE_URL` 时不生成 sitemap，避免假地址）。

## 一、首次启用（只需一次）

1. 仓库 **Settings → Pages**
2. **Build and deployment → Source** 选 **GitHub Actions**（不是 "Deploy from a branch"）
3. 保存即可。之后每次 `push main` 自动部署，PR 只做构建校验、不发布。

## 二、工作流做了什么

| 步骤 | 说明 |
|---|---|
| checkout（完整历史） | 页面底部"最后更新"取自 Git 提交时间 |
| Node 22 + `npm ci` | 按 lockfile 安装 |
| `npm run check` | frontmatter 校验（title / description / source / verified 等） |
| `npm test` | 校验器单测 + 绩点公式单测 |
| 计算 base 与站点地址 | 仓库名是 `xxx.github.io` → base `/`；否则 base `/仓库名/` |
| `npm run build` | VitePress 构建 + postbuild 生成 sitemap |
| upload / deploy | 仅 `main` 分支发布到 GitHub Pages |

环境变量由工作流自动注入，**不要**在命令行传 `--base`，也不要改 `config.mts` 里的常量——base 只从 `VITEPRESS_BASE` 读取，改一处会导致 favicon、og:image 与资源前缀不一致。

## 三、如果要自定义域名

1. 在仓库根目录放 `docs/public/CNAME`，内容为你的域名（一行，无协议），例如：

   ```
   wiki.example.com
   ```

2. DNS 里把该域名 CNAME 指向 `你的用户名.github.io`。
3. 仓库 **Settings → Pages → Custom domain** 填同一个域名，勾选 **Enforce HTTPS**。
4. 根域名部署需要把 base 固定为 `/`：在 `deploy.yml` 的"计算 base"步骤里，把 `value=/$REPO_NAME/` 改成 `value=/`。

> 不改 base 就绑自定义域名，页面能打开但样式和图标会 404——这是最常见的踩坑点。

## 四、常见问题

| 现象 | 原因 | 处理 |
|---|---|---|
| 样式/图标 404，文字正常 | base 与实际路径不符 | 检查 `VITEPRESS_BASE` 或自定义域名的 base |
| 没有 sitemap.xml、canonical 指向错 | 没设 `VITEPRESS_SITE_URL` | 工作流已自动注入；第三方部署时手动补上正式域名 |
| 后台（Pages CMS）插入的图片 404 | `.pages.yml` 的 `media.output` 与 base 不一致 | 改成 `/<base>/img`，例如 `/TGU-Wiki/img` |
| 搜索框无结果 | 首次部署后索引未生成 | 等 1～2 分钟，或清浏览器缓存 |
| Actions 报 frontmatter 错误 | 新增页面缺 `description` / `source` / `verified` | 按报错里的文件与字段补齐 |

## 五、本地核对（可选）

```bash
npm ci
npm run verify   # frontmatter 校验 + 单测 + 构建
```

Node ≥ 20（推荐 22 LTS）。

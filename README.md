# 天工百科 · TGU-wiki

天津工业大学**非官方**校园知识库，VitePress 构建的纯静态站点，零服务器、零数据库成本。

> 本站与学生无关的任何官方机构无隶属关系，内容仅供参考，一切以学校官方发布为准。

## 本地运行

```bash
npm ci                    # 按 lockfile 安装，和 CI 一致
npm run dev               # http://localhost:5173
npm run check             # 校验 frontmatter（缺字段/日期非法/来源缺失直接失败）
npm run test              # 单测：frontmatter 解析器 + 绩点公式
npm run verify            # check + test + build，提交前跑这个
npm run build             # 产物在 docs/.vitepress/dist
```

要求 Node ≥ 20，推荐 22 LTS（见 `.nvmrc`）。

::: tip 部署相关的环境变量
`VITEPRESS_BASE`（子路径，如 `/tiangong-wiki/`）、`VITEPRESS_SITE_URL`（正式域名，用于 sitemap 与 canonical）、`VITEPRESS_REPO`（编辑链接用的仓库）。
base 只有这一处来源——**不要再改 config 里的常量，也不要传 `--base`**，否则 `head` 里的 favicon/图标会和资源前缀对不上。
:::

## 目录约定

```
docs/
├─ .vitepress/config.mts   导航、侧栏、搜索、SEO、robots
├─ .vitepress/theme/       主题扩展（PageMeta）、品牌色、GPA 计算器
├─ public/                 图片、logo、robots.txt
├─ guide/                  入学 · 新生
├─ life/                   校园生活
├─ study/                  学业
├─ growth/                 成长（社团、实践、竞赛、资助）
├─ about/                  关于本站、常用电话与网址
├─ handbook/               学生手册全文（脚本生成，35 篇）
├─ reference/              共建表格原文归档（不手动编辑）
└─ index.md                首页
```

- 文件名一律**英文小写短横线**：`anti-fraud.md`
- 每个内容页必须带 `title` / `description` / `updated` / `source`；`verified` 用布尔值
- 写完跑 `npm run verify`，死链会直接让构建失败
- `reference/` 由 `scripts/import-sheet.py` 从腾讯表格生成（正文 + 原表图片 + 原链接），别手改：

```bash
python3 scripts/import-sheet.py \
  --skill-dir "<腾讯文档 skill 目录>" --file-id <表格 ID>
```

  图片会压成 WebP 落到 `docs/public/img/reference/<子表>/`；脚本只跳过导览页、子表标题行和装饰横幅。
- `handbook/` 由 `scripts/import-handbook.py --docx <手册.docx>` 生成（按篇拆分、表格转 Markdown）；换新版手册直接重跑。
- `guide/admission-guide.md` 由 `scripts/import-admission-guide.py --pdf <报考指南.pdf>` 生成（逐页抽图 + 原文件下载）。
- 原文件（docx/pdf）放 `docs/public/files/`，页面上用 `/files/xxx` 链接；这类链接已加入 `ignoreDeadLinks`。

## 部署

| 目标 | 方式 |
|---|---|
| **EdgeOne Pages**（主，国内） | 控制台导入 GitHub 仓库 → 构建命令 `npm run build` → 输出目录 `docs/.vitepress/dist` |
| **GitHub Pages**（备） | 仓库 Settings → Pages → Source 选 GitHub Actions，推 main 自动部署 |

GitHub Pages 由 workflow 自动注入 `VITEPRESS_BASE`（仓库名不是 `*.github.io` 时自动加 `/<repo>/`），不需要手改配置。EdgeOne 部署在根域名时留空即可；若也走子路径，在控制台里把 `VITEPRESS_BASE` 设为同一个值。


## 内容规范

见 `/about/style-guide`。三条硬规则：

1. 只写可验证的事实，不写人身评价；
2. 政策类必须有来源和日期；
3. 不贴含个人信息的截图。

## 编辑后台（Pages CMS）

让不会 Git 的同学也能改内容，零成本、零后端。

1. 打开 <https://app.pagescms.org>，用 GitHub 登录；
2. 安装 GitHub App 到本仓库（只授权这一个仓库）；
3. 选择仓库与分支（`main`），Pages CMS 会读取根目录的 `.pages.yml`；
4. 之后编辑者登录就能看到「入学 / 校园生活 / 学业 / 关于本站」四个栏目。

配置要点：

| 配置 | 值 | 说明 |
|---|---|---|
| `media.input` | `docs/public/img` | 图片上传落盘位置 |
| `media.output` | `/img` | 正文里引用的 URL 前缀 |
| `format` | `yaml-frontmatter` | 与现有页面一致 |
| 正文字段 | `type: text` | **刻意不用富文本**，避免表格与 `:::` 提示块被改坏 |

## 品牌资产

| 资产 | 文件 | 说明 |
|---|---|---|
| 圆形校标（浅色） | `docs/public/logo.png` | 256×256，原稿线稿，白底转透明，导航栏 32px |
| 圆形校标（深色） | `docs/public/logo-badge.png` | 紫底白图版本，深色模式自动切换 |
| 站点图标 | `favicon.png` / `apple-touch-icon.png` | 白圆底 + 原稿，深色标签栏也能看清 |
| 主色 | `#74256A` | 天工紫，PANTONE 512C，见 `theme/custom.css` |

> 校标版权归天津工业大学所有，本站仅作标识使用，不代表官方授权。`config.mts` 里的 `themeConfig.logo` 支持 `{ light, dark }` 两套图，深色模式会把紫色线稿换成紫底白图，否则在深色背景上对比度不够。
> 若要换回中性标识，把 `logo` 指到自己的图形即可。

## 许可

内容 CC BY-NC-SA 4.0；站点代码 MIT。

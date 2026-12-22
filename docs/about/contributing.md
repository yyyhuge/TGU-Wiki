---
title: 贡献指南
description: 三种参与方式，不会写代码也能贡献
tags: [关于, 贡献]
updated: 2026-12-22
source:
  - 本站编辑组
verified: true
---

# 贡献指南

## 选一条适合你的路

| 你会什么 | 走哪条路 | 耗时 |
|---|---|---|
| 只会用微信、打字 | 提 Issue 告诉我们 | 5 分钟 |
| 会用网页后台 | Pages CMS 在线编辑 | 15 分钟 |
| 会 Git | Fork + PR | 30 分钟 |

## 方式一：提 Issue（最推荐给新生）

在仓库 Issues 页选择模板：

- **📝 我要投稿**：写清栏目、标题、正文、你的信息来源
- **🐛 内容有误**：贴页面链接 + 错在哪 + 正确信息 + 来源

编辑会在 7 日内认领并录入，署名记在你的 GitHub ID 下。

## 方式二：网页后台（Pages CMS）

不用装软件，手机浏览器也能改。

1. 打开 `app.pagescms.org`，用 GitHub 账号登录（没有就免费注册一个）；
2. 首次进入会让你选仓库，选 `TGU-Wiki`（yyyhuge/TGU-Wiki）；
3. 左侧选栏目（入学 / 校园生活 / 学业 / 关于本站），点开要改的页面；
4. 改标题、摘要、正文；
5. 点 Save —— 会自动提交到仓库，CI 构建后 1～2 分钟上线。

::: warning 正文是 Markdown，不是 Word
- 表格用 `|` 分隔，`---` 是表头分割线；
- `::: tip` / `::: warning` 是提示块，**首尾的 `:::` 要成对保留**；
- 不确定的语法别硬改，保存前翻到页面顶部看「预览」，或改用提 Issue 的方式。
:::

`updated` 字段一定要改成今天，否则页面会一直挂着"过期未核实"的提示。

## 方式三：本地开发

```bash
git clone https://github.com/yyyhuge/TGU-Wiki.git
cd TGU-Wiki
npm ci
npm run dev      # 本地预览 http://localhost:5173
```

改 `docs/` 下的 Markdown，提交 PR。

## 写作前必读

1. **一页一件事**，超过 2000 字就拆；
2. 文件名用**英文短横线**：`anti-fraud.md`，不要用中文；
3. 必须填 frontmatter：`title` / `description` / `updated` / `source`；
4. 政策类内容**必须给来源**，没来源的会被打回；
5. 不写教师姓名评价、不写未经证实的负面传闻、不贴含个人信息的截图。

详细格式见[写作规范](/about/style-guide)。

## 编辑分工

| 板块 | 负责人 | 职责 |
|---|---|---|
| 入学 | 待认领 | 每年 7-8 月核对报到信息 |
| 生活 | 待认领 | 每学期核对食堂/快递/班车 |
| 学业 | 待认领 | 跟教务处通知同步 |
| 技术 | 待认领 | 构建、部署、组件 |

想认领一个板块，在 Issue 里说一声即可。

## 相关页面

- [写作规范](/about/style-guide)：Frontmatter、结构与图片规范
- [更新日志](/about/changelog)：站点最近改了什么
- [免责声明](/about/disclaimer)：内容时效与版权说明
- [友链 · 其他高校 Wiki](/about/friends)：同类校园知识库

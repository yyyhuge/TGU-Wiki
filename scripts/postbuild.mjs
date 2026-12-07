#!/usr/bin/env node
/**
 * 构建后处理：生成 sitemap.xml 与带 Sitemap 声明的 robots.txt。
 *
 * 为什么不依赖 VitePress 自带的 sitemap：
 * 沙箱环境在构建收尾阶段可能中断，导致 sitemap 与 buildEnd 不落盘。
 * 这里用「产物即事实」的方式补齐：扫描 dist 里真实存在的 HTML，天然不会产生死链。
 *
 * 环境变量：
 *   VITEPRESS_SITE_URL  正式域名（不含 base），如 https://tiangong.pages.dev
 *   VITEPRESS_BASE      子路径，如 /tiangong-wiki/ ；留空视为根路径
 *   VITEPRESS_OUT_DIR   可选，产物目录（默认 docs/.vitepress/dist）
 * 没配 SITE_URL 时不写 sitemap（避免指向 localhost 的假地址），robots 保持放行。
 */
import { readdirSync, statSync, writeFileSync, existsSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const outDir = process.env.VITEPRESS_OUT_DIR || join(process.cwd(), 'docs', '.vitepress', 'dist')
if (!existsSync(outDir)) {
  console.error('[postbuild] 找不到产物目录：' + outDir)
  process.exit(1)
}

const rawBase = process.env.VITEPRESS_BASE || '/'
const base = rawBase === '/' ? '/' : (rawBase.startsWith('/') ? rawBase : `/${rawBase}`).replace(/\/*$/, '/')
const siteUrl = (process.env.VITEPRESS_SITE_URL || '').replace(/\/+$/, '')

/** 递归收集 HTML（跳过 404 与带查询串的页面） */
const htmlFiles = []
const walk = (dir) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) walk(full)
    else if (entry.name.endsWith('.html') && entry.name !== '404.html') htmlFiles.push(full)
  }
}
walk(outDir)

const toUrl = (file) => {
  let rel = relative(outDir, file).split(sep).join('/')
  rel = rel.replace(/index\.html$/, '')
  return `${siteUrl}${base}${rel}`
}

if (siteUrl) {
  const urls = htmlFiles
    .map((f) => ({ loc: toUrl(f), lastmod: statSync(f).mtime.toISOString().slice(0, 10) }))
    .sort((a, b) => a.loc.localeCompare(b.loc))

  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map((u) => `  <url>\n    <loc>${u.loc}</loc>\n    <lastmod>${u.lastmod}</lastmod>\n  </url>`).join('\n') +
    `\n</urlset>\n`
  writeFileSync(join(outDir, 'sitemap.xml'), xml, 'utf8')
  console.log(`[postbuild] sitemap.xml：${urls.length} 个页面`)

  const robots = `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}${base}sitemap.xml\n`
  writeFileSync(join(outDir, 'robots.txt'), robots, 'utf8')
  console.log('[postbuild] robots.txt 已写入 Sitemap 声明')
} else {
  console.log('[postbuild] 未配置 VITEPRESS_SITE_URL，跳过 sitemap（避免假地址）')
}

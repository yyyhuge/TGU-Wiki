#!/usr/bin/env node
/**
 * Frontmatter 校验：缺字段、日期非法、来源缺失直接让 CI 失败。
 * 规则见 README「内容规范」与 /about/style-guide。
 *
 *   npm run check              校验 docs 下所有内容页
 *   npm run check -- --strict  把警告也当作错误
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import {
  needsSource,
  parseFrontmatter,
  validatePage
} from './lib/frontmatter.mjs'

const ROOT = 'docs'
// 目录即规则：这些目录下的每一页都要有 title/description/updated/source
const CHECK_DIRS = ['guide', 'life', 'study', 'growth', 'about', 'reference']
const strict = process.argv.includes('--strict')

const walk = (dir) => {
  const out = []
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) out.push(...walk(p))
    else if (name.endsWith('.md')) out.push(p)
  }
  return out
}

const errors = []
const warnings = []
const titles = new Map()
let checked = 0

for (const dir of CHECK_DIRS) {
  let files = []
  try {
    files = walk(join(ROOT, dir))
  } catch {
    continue // 目录还没建，跳过
  }

  for (const file of files) {
    checked++
    const rel = relative(ROOT, file).replace(/\\/g, '/')

    const parsed = parseFrontmatter(readFileSync(file, 'utf8'))
    if (!parsed.ok) {
      errors.push(`${rel}  ${parsed.reason}`)
      continue
    }

    const data = parsed.data
    // reference/ 下是表格原文归档，只要求 title + updated
    const isArchive = rel.startsWith('reference/')
    const result = validatePage({
      rel,
      data: isArchive
        ? { description: '资料归档页', ...data }
        : data
    })
    errors.push(...result.errors)
    warnings.push(...result.warnings)

    if (!isArchive && needsSource(rel) && !('source' in data)) {
      errors.push(
        `${rel}  缺少 source（${rel.split('/')[0]} 栏目的内容必须标注来源）`
      )
    }

    const title = String(data.title ?? '').trim()
    if (title) {
      if (titles.has(title)) {
        errors.push(
          `${rel}  title「${title}」与 ${titles.get(title)} 重复，搜索与面包屑会混淆`
        )
      } else {
        titles.set(title, rel)
      }
    }
  }
}

for (const w of warnings) console.warn(`⚠ ${w}`)
for (const e of errors) console.error(`✗ ${e}`)

console.log(
  `\n检查 ${checked} 个页面：${errors.length} 个错误，${warnings.length} 个警告。`
)

if (strict && warnings.length) {
  console.error('--strict 模式下警告也视为失败。')
  process.exit(1)
}
process.exit(errors.length ? 1 : 0)

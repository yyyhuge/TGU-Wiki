/**
 * Frontmatter 解析与校验（无第三方依赖）。
 * 只支持本站实际用到的 YAML 子集：
 *   key: 标量
 *   key: [a, b]        行内数组
 *   key:
 *     - a
 *     - b              缩进数组
 * 解析不到位的情况宁可报错，也不静默放过——CI 的价值就在这里。
 */

const isQuoted = (s) => /^(['"]).*\1$/.test(s)
const unquote = (s) => (isQuoted(s) ? s.slice(1, -1) : s)

/** 去掉行尾注释（只在引号外裁剪） */
const stripComment = (line) => {
  let inSingle = false
  let inDouble = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === "'" && !inDouble) inSingle = !inSingle
    else if (ch === '"' && !inSingle) inDouble = !inDouble
    else if (ch === '#' && !inSingle && !inDouble && (i === 0 || /\s/.test(line[i - 1]))) {
      return line.slice(0, i).trimEnd()
    }
  }
  return line
}

const parseInlineList = (raw) =>
  raw
    .replace(/^\[/, '')
    .replace(/\]$/, '')
    .split(',')
    .map((s) => unquote(s.trim()))
    .filter(Boolean)

/**
 * @returns {{ ok: true, data: Record<string, unknown>, body: string } | { ok: false, reason: string }}
 */
export function parseFrontmatter(raw) {
  const text = String(raw).replace(/^\uFEFF/, '')
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---(\r?\n|$)/)
  if (!m) return { ok: false, reason: '缺少 frontmatter（文件必须以 --- 开头）' }

  const lines = m[1].split(/\r?\n/)
  const data = {}
  let currentKey = null

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (!line.trim()) continue

    // 缩进列表项：  - value
    const item = line.match(/^\s+-\s*(.*)$/)
    if (item) {
      if (!currentKey) {
        return { ok: false, reason: `第 ${i + 2} 行是列表项但没有对应的字段名` }
      }
      if (!Array.isArray(data[currentKey])) data[currentKey] = []
      data[currentKey].push(unquote(stripComment(item[1]).trim()))
      continue
    }

    if (/^\s/.test(line)) {
      return { ok: false, reason: `第 ${i + 2} 行缩进异常，本站只支持单层 frontmatter` }
    }

    const kv = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/)
    if (!kv) return { ok: false, reason: `第 ${i + 2} 行不是 key: value 格式：${line}` }

    const key = kv[1]
    const value = stripComment(kv[2]).trim()
    currentKey = key

    if (value === '') {
      data[key] = [] // 可能是列表占位，后续行会 push
    } else if (value.startsWith('[') && value.endsWith(']')) {
      data[key] = parseInlineList(value)
    } else {
      data[key] = unquote(value)
    }
  }

  // 空的列表占位退化为空字符串
  for (const [k, v] of Object.entries(data)) {
    if (Array.isArray(v) && v.length === 0) data[k] = ''
  }

  return { ok: true, data, body: text.slice(m[0].length) }
}

export const REQUIRED_FIELDS = ['title', 'description', 'updated']
export const STALE_DAYS = 365
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

/** 真实存在的日期（拒绝 2026-02-30 这类） */
export const isRealDate = (s) => {
  if (!DATE_RE.test(s)) return false
  const [y, m, d] = s.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  return (
    dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
  )
}

/**
 * 校验单页。
 * @param {{ rel: string, data: Record<string, unknown>, now?: number, today?: string }} args
 * @returns {{ errors: string[], warnings: string[] }}
 */
export function validatePage({ rel, data, now = Date.now(), today }) {
  const errors = []
  const warnings = []

  for (const key of REQUIRED_FIELDS) {
    if (!data[key] || String(data[key]).trim() === '') {
      errors.push(`${rel}  缺少字段 ${key}`)
    }
  }

  const updated = String(data.updated ?? '')
  if (updated) {
    if (!isRealDate(updated)) {
      errors.push(`${rel}  updated 必须是真实存在的 YYYY-MM-DD，当前是 "${updated}"`)
    } else {
      const day = today ?? new Date(now).toISOString().slice(0, 10)
      if (updated > day) errors.push(`${rel}  updated（${updated}）晚于今天，禁止预填`)
      const age = Math.floor((now - Date.parse(`${updated}T00:00:00Z`)) / 86_400_000)
      if (age > STALE_DAYS) {
        warnings.push(`${rel}  距最后核实已 ${Math.floor(age / 30)} 个月，需复核`)
      }
    }
  }

  if ('verified' in data) {
    const v = String(data.verified)
    if (v !== 'true' && v !== 'false') {
      errors.push(`${rel}  verified 只能是 true / false，当前是 "${v}"`)
    }
  }

  if ('tags' in data && data.tags && !Array.isArray(data.tags)) {
    errors.push(`${rel}  tags 必须是数组，例如 tags: [新生, 报到]`)
  }

  if ('source' in data) {
    const sources = Array.isArray(data.source) ? data.source : [data.source]
    if (sources.filter(Boolean).length === 0) {
      errors.push(`${rel}  source 不能为空数组`)
    }
    if (sources.some((s) => /TODO|待补|未填/.test(String(s)))) {
      warnings.push(`${rel}  source 仍是占位内容，发布前需补来源`)
    }
  }

  if (/TODO/.test(String(data.description ?? ''))) {
    warnings.push(`${rel}  description 仍是 TODO`)
  }

  return { errors, warnings }
}

/** 政策类页面：必须有来源（guide/study/growth 下的内容都算） */
export const POLICY_DIRS = ['guide', 'study', 'growth', 'about', 'life']
export const needsSource = (rel) => POLICY_DIRS.some((d) => rel.startsWith(`${d}/`) || rel.startsWith(`${d}\\`))

import test from 'node:test'
import assert from 'node:assert/strict'
import {
  isRealDate,
  parseFrontmatter,
  validatePage
} from './lib/frontmatter.mjs'

const page = (fm) => `---\n${fm}\n---\n\n# 正文\n`

test('解析标量、行内数组与缩进数组', () => {
  const r = parseFrontmatter(
    page(
      [
        'title: 报到流程与材料',
        'tags: [新生, 报到]',
        'updated: 2026-11-29',
        'source:',
        '  - 天工学工 2026 级新生入学指南',
        '  - "2026 年新生手册"',
        'verified: true'
      ].join('\n')
    )
  )
  assert.equal(r.ok, true)
  assert.equal(r.data.title, '报到流程与材料')
  assert.deepEqual(r.data.tags, ['新生', '报到'])
  assert.deepEqual(r.data.source, ['天工学工 2026 级新生入学指南', '2026 年新生手册'])
  assert.equal(r.data.verified, 'true')
})

test('缺少 frontmatter 直接判失败', () => {
  const r = parseFrontmatter('# 只有正文\n')
  assert.equal(r.ok, false)
  assert.match(r.reason, /缺少 frontmatter/)
})

test('列表项没有父字段时报错，而不是静默丢弃', () => {
  const r = parseFrontmatter(page(['  - 孤儿项'].join('\n')))
  assert.equal(r.ok, false)
  assert.match(r.reason, /列表项/)
})

test('日期必须真实存在', () => {
  assert.equal(isRealDate('2026-11-29'), true)
  assert.equal(isRealDate('2026-02-30'), false)
  assert.equal(isRealDate('2026-13-01'), false)
  assert.equal(isRealDate('2026/11/29'), false)
})

test('必填字段缺失会报错', () => {
  const { errors } = validatePage({
    rel: 'guide/x.md',
    data: { title: '标题' },
    now: Date.parse('2026-12-07T00:00:00Z')
  })
  assert.ok(errors.some((e) => e.includes('description')))
  assert.ok(errors.some((e) => e.includes('updated')))
})

test('updated 不能晚于今天', () => {
  const { errors } = validatePage({
    rel: 'study/x.md',
    data: { title: 'a', description: 'b', updated: '2027-01-01' },
    now: Date.parse('2026-12-07T00:00:00Z')
  })
  assert.ok(errors.some((e) => e.includes('晚于今天')))
})

test('verified 只接受布尔字符串', () => {
  const { errors } = validatePage({
    rel: 'study/x.md',
    data: { title: 'a', description: 'b', updated: '2026-11-29', verified: 'yes' },
    now: Date.parse('2026-12-07T00:00:00Z')
  })
  assert.ok(errors.some((e) => e.includes('verified')))
})

test('超过一年未核实的页面给出过期警告', () => {
  const { warnings } = validatePage({
    rel: 'life/x.md',
    data: { title: 'a', description: 'b', updated: '2024-01-01', verified: 'true' },
    now: Date.parse('2026-12-07T00:00:00Z')
  })
  assert.ok(warnings.some((w) => w.includes('需复核')))
})

test('tags 写成标量会报错（防止富文本编辑器改坏）', () => {
  const { errors } = validatePage({
    rel: 'life/x.md',
    data: { title: 'a', description: 'b', updated: '2026-11-29', tags: '新生, 报到' },
    now: Date.parse('2026-12-07T00:00:00Z')
  })
  assert.ok(errors.some((e) => e.includes('tags')))
})

test('source 里的 TODO 只警告不阻断', () => {
  const { warnings } = validatePage({
    rel: 'guide/x.md',
    data: { title: 'a', description: 'b', updated: '2026-11-29', source: ['TODO'] },
    now: Date.parse('2026-12-07T00:00:00Z')
  })
  assert.ok(warnings.some((w) => w.includes('占位')))
})

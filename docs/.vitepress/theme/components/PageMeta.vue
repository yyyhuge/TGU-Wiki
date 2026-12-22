<script setup lang="ts">
import { computed } from 'vue'
import { useData } from 'vitepress'

const { frontmatter, page } = useData()

const STALE_DAYS = 365

/** 只处理"内容页"，首页（layout: home）与没有 title 的资料页不渲染 */
const visible = computed(() => Boolean(frontmatter.value.title) && !frontmatter.value.layout)

const source = computed<string[]>(() => {
  const raw = frontmatter.value.source
  if (!raw) return []
  return Array.isArray(raw) ? raw.filter(Boolean) : [String(raw)]
})

const updated = computed<string>(() => {
  const v = frontmatter.value.updated
  if (!v) return ''
  // YAML 里的 2026-12-13 会被解析成 Date，序列化后是 ISO 串，这里统一成 YYYY-MM-DD
  const m = String(v).match(/^\d{4}-\d{2}-\d{2}/)
  return m ? m[0] : String(v)
})

const verified = computed<boolean | null>(() => {
  const v = frontmatter.value.verified
  if (v === true || v === 'true') return true
  if (v === false || v === 'false') return false
  return null
})

/** 距最后核实日期的天数；日期非法或缺失时返回 null */
const ageDays = computed<number | null>(() => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(updated.value)) return null
  const then = Date.parse(`${updated.value}T00:00:00Z`)
  if (Number.isNaN(then)) return null
  return Math.floor((Date.now() - then) / 86_400_000)
})

const stale = computed(() => ageDays.value !== null && ageDays.value > STALE_DAYS)

const staleText = computed(() => {
  if (!stale.value || ageDays.value === null) return ''
  const months = Math.floor(ageDays.value / 30)
  return `本页距上次核实已 ${months} 个月，政策、价格可能已变，请以学校官方发布为准。`
})

const appliesTo = computed<string>(() => String(frontmatter.value.appliesTo ?? ''))
const note = computed<string>(() => String(frontmatter.value.note ?? ''))
</script>

<template>
  <div v-if="visible" class="page-meta">
    <p v-if="stale" class="stale-banner" role="status">
      <strong>⚠ 内容可能过期</strong>：{{ staleText }}
    </p>

    <div v-if="source.length || updated || verified !== null || appliesTo" class="meta-bar">
      <span v-if="appliesTo" class="meta-chip">
        <span class="meta-k">适用</span>
        <span class="meta-v">{{ appliesTo }}</span>
      </span>

      <span v-if="updated" class="meta-chip">
        <span class="meta-k">核实</span>
        <time class="meta-v" :datetime="updated">{{ updated }}</time>
        <span v-if="verified === true" class="badge ok" title="已对照学校官方来源核对">已核实</span>
        <span v-else-if="verified === false" class="badge warn" title="内容待进一步核实">待核实</span>
      </span>

      <details v-if="source.length" class="meta-src">
        <summary class="meta-chip">
          <span class="meta-k">来源</span>
          <span class="meta-v src-preview">{{ source[0] }}</span>
          <span v-if="source.length > 1" class="src-count">等 {{ source.length }} 条</span>
          <span class="chev" aria-hidden="true">▾</span>
        </summary>
        <ul class="src">
          <li v-for="s in source" :key="s">{{ s }}</li>
        </ul>
      </details>

      <a
        class="meta-edit"
        :href="`https://github.com/yyyhuge/TGU-Wiki/edit/main/docs/${page.relativePath}`"
        target="_blank"
        rel="noreferrer"
      >
        改这一页
      </a>
    </div>

    <p v-if="note" class="meta-note">{{ note }}</p>
  </div>
</template>

<style scoped>
.page-meta {
  margin: 20px 0 4px;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--vp-c-text-2);
}

.stale-banner {
  margin: 0 0 10px;
  padding: 10px 12px;
  border-left: 4px solid #e6a23c;
  background: rgba(230, 162, 60, 0.12);
  border-radius: 4px;
  font-size: 13px;
  color: var(--vp-c-text-1);
}

.meta-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
}

.meta-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 26px;
  padding: 2px 10px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 999px;
  background: var(--vp-c-bg-soft);
  white-space: nowrap;
}

.meta-k {
  font-size: 11px;
  color: var(--vp-c-text-3);
  letter-spacing: 0.02em;
}

.meta-v {
  color: var(--vp-c-text-1);
  font-weight: 500;
}

.badge {
  display: inline-block;
  padding: 0 6px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  line-height: 17px;
}

.badge.ok {
  color: #15803d;
  background: rgba(34, 197, 94, 0.14);
}

.badge.warn {
  color: #b45309;
  background: rgba(245, 158, 11, 0.16);
}

.dark .badge.ok {
  color: #4ade80;
  background: rgba(74, 222, 128, 0.14);
}

.dark .badge.warn {
  color: #fbbf24;
  background: rgba(251, 191, 36, 0.14);
}

.meta-src {
  min-width: 0;
  max-width: 100%;
}

.meta-src summary {
  cursor: pointer;
  list-style: none;
  user-select: none;
}

.meta-src summary::-webkit-details-marker {
  display: none;
}

.meta-src summary:hover {
  border-color: var(--vp-c-brand-1);
}

.meta-src summary:hover .meta-v {
  color: var(--vp-c-brand-1);
}

.src-preview {
  max-width: 165px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.src-count {
  font-size: 11px;
  color: var(--vp-c-text-3);
  white-space: nowrap;
}

.chev {
  font-size: 11px;
  color: var(--vp-c-text-3);
  transition: transform 0.2s ease;
}

.meta-src[open] .chev {
  transform: rotate(180deg);
}

.meta-src[open] {
  flex-basis: 100%;
  order: 5;
}

.src {
  margin: 6px 0 2px;
  padding: 8px 12px 8px 26px;
  border-left: 2px solid var(--vp-c-divider);
  border-radius: 0 6px 6px 0;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
}

.src li {
  margin: 2px 0;
}

.meta-edit {
  margin-left: 0;
  padding: 2px 4px;
  color: var(--vp-c-text-3);
  font-size: 12px;
  text-decoration: none;
  white-space: nowrap;
  transition: color 0.2s;
}

.meta-edit:hover {
  color: var(--vp-c-brand-1);
}

.meta-note {
  margin: 6px 0 0;
  color: var(--vp-c-text-3);
}

@media (max-width: 640px) {
  .page-meta {
    margin-top: 14px;
  }

  .src-preview {
    max-width: 130px;
  }

  .meta-edit {
    margin-left: 0;
    flex-basis: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .chev,
  .meta-edit {
    transition: none;
  }
}
</style>

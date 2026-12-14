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
    <p v-if="stale" class="stale-banner">
      <strong>⚠ 内容可能过期</strong>：{{ staleText }}
    </p>

    <dl v-if="source.length || updated || verified !== null || appliesTo" class="meta-list">
      <template v-if="appliesTo">
        <dt>适用范围</dt>
        <dd>{{ appliesTo }}</dd>
      </template>

      <template v-if="updated">
        <dt>最后核实</dt>
        <dd>
          <time :datetime="updated">{{ updated }}</time>
          <span v-if="verified === true" class="badge ok">已核实</span>
          <span v-else-if="verified === false" class="badge warn">待核实</span>
        </dd>
      </template>

      <template v-if="source.length">
        <dt>来源</dt>
        <dd>
          <ul class="src">
            <li v-for="s in source" :key="s">{{ s }}</li>
          </ul>
        </dd>
      </template>
    </dl>

    <p v-if="note" class="meta-note">{{ note }}</p>

    <p class="meta-edit">
      <a :href="`https://github.com/yyyhuge/tiangong-wiki/edit/main/docs/${page.relativePath}`" target="_blank" rel="noreferrer">
        发现错误？直接改这一页
      </a>
    </p>
  </div>
</template>

<style scoped>
.page-meta {
  margin: 20px 0 8px;
  padding: 12px 16px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  background: var(--vp-c-bg-soft);
  font-size: 13px;
  line-height: 1.7;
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

.meta-list {
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr);
  gap: 4px 10px;
  margin: 0;
}

.meta-list dt {
  color: var(--vp-c-text-3);
}

.meta-list dd {
  margin: 0;
  color: var(--vp-c-text-1);
}

.badge {
  display: inline-block;
  margin-left: 8px;
  padding: 0 6px;
  border-radius: 4px;
  font-size: 12px;
  line-height: 18px;
}

.badge.ok {
  color: #1a7f37;
  background: rgba(26, 127, 55, 0.12);
}

.badge.warn {
  color: #b26a00;
  background: rgba(178, 106, 0, 0.14);
}

.src {
  margin: 0;
  padding-left: 16px;
}

.src li {
  margin: 0;
}

.meta-note {
  margin: 8px 0 0;
  color: var(--vp-c-text-3);
}

.meta-edit {
  margin: 8px 0 0;
  font-size: 12px;
}

.meta-edit a {
  color: var(--vp-c-brand-1);
  text-decoration: none;
}

.meta-edit a:hover {
  text-decoration: underline;
}

@media (max-width: 640px) {
  .meta-list {
    grid-template-columns: minmax(0, 1fr);
    gap: 2px;
  }

  .meta-list dt {
    font-size: 12px;
  }
}
</style>

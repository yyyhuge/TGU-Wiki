<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  averageScore,
  computeGpa,
  toNum,
  totalCredit as sumCredit
} from '../utils/gpa.mjs'

type Row = { id: number; name: string; credit: string; score: string }

let seq = 0
const newRow = (): Row => ({ id: ++seq, name: '', credit: '', score: '' })

const rows = ref<Row[]>([newRow(), newRow(), newRow()])

const addRow = () => rows.value.push(newRow())
const removeRow = (id: number) => {
  if (rows.value.length <= 1) {
    rows.value = [newRow()]
    return
  }
  rows.value = rows.value.filter((r) => r.id !== id)
}
const reset = () => {
  rows.value = [newRow(), newRow(), newRow()]
}

/** 计算逻辑抽到 utils/gpa.mjs，公式改动有单测兜底 */
const totalCredit = computed(() => sumCredit(rows.value))
const weighted = computed(() => averageScore(rows.value))
const gpa = computed(() => computeGpa(rows.value))

const creditPoint = (r: Row) => {
  const c = toNum(r.credit)
  const s = toNum(r.score)
  if (c <= 0 || s < 0 || s > 100) return '—'
  return (c * s).toFixed(0)
}

const fmt = (n: number) => (totalCredit.value ? n.toFixed(2) : '—')
</script>

<template>
  <div class="gpa-calc">
    <div class="gpa-head">
      <div>
        <p class="gpa-title">GPA 计算器</p>
        <p class="gpa-sub">按天工口径：平均学分绩（百分制）+ 4 分制折算。数据只在本地计算，不会上传。</p>
      </div>
      <button class="gpa-btn ghost" type="button" @click="reset">清空</button>
    </div>

    <div class="gpa-table">
      <div class="gpa-row gpa-row--head">
        <span>课程</span>
        <span>学分</span>
        <span>成绩</span>
        <span class="col-cp">学分绩</span>
        <span class="col-del" aria-hidden="true"></span>
      </div>

      <div v-for="row in rows" :key="row.id" class="gpa-row">
        <input v-model="row.name" type="text" placeholder="例：高等数学" aria-label="课程名称" />
        <input
          v-model="row.credit"
          type="number"
          min="0"
          step="0.5"
          placeholder="4"
          inputmode="decimal"
          aria-label="学分"
        />
        <input
          v-model="row.score"
          type="number"
          min="0"
          max="100"
          step="1"
          placeholder="85"
          inputmode="numeric"
          aria-label="成绩"
        />
        <span class="col-cp cp">{{ creditPoint(row) }}</span>
        <button class="gpa-del" type="button" aria-label="删除这一行" @click="removeRow(row.id)">
          ×
        </button>
      </div>
    </div>

    <div class="gpa-actions">
      <button class="gpa-btn" type="button" @click="addRow">+ 添加一门课</button>
    </div>

    <div class="gpa-result">
      <div class="cell">
        <span class="label">总学分</span>
        <span class="value">{{ totalCredit ? totalCredit.toFixed(1) : '—' }}</span>
      </div>
      <div class="cell">
        <span class="label">平均学分绩</span>
        <span class="value">{{ fmt(weighted) }}</span>
      </div>
      <div class="cell primary">
        <span class="label">4 分制绩点</span>
        <span class="value">{{ fmt(gpa) }}</span>
      </div>
    </div>

    <p class="gpa-note">
      注：任选课、社会实践课不计入平均学分绩；五级制成绩请先折算（优 95 / 良 85 / 中 75 / 及格 65 / 不及格 55）。
    </p>
  </div>
</template>

<style scoped>
.gpa-calc {
  margin: 24px 0;
  padding: 20px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: var(--vp-c-bg-soft);
}

.gpa-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}

.gpa-title {
  margin: 0;
  font-size: 15px;
  font-weight: 500;
  color: var(--vp-c-text-1);
}

.gpa-sub {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--vp-c-text-2);
}

.gpa-table {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.gpa-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 84px 84px 88px 28px;
  gap: 8px;
  align-items: center;
}

.gpa-row--head {
  font-size: 12px;
  color: var(--vp-c-text-3);
  padding: 0 2px;
}

.gpa-row--head .col-cp {
  text-align: center;
}

.gpa-row input {
  width: 100%;
  height: 36px;
  padding: 0 10px;
  font-size: 13px;
  color: var(--vp-c-text-1);
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  outline: none;
  transition: border-color 0.2s;
}

.gpa-row input:focus {
  border-color: var(--vp-c-brand-1);
}

.cp {
  font-size: 13px;
  color: var(--vp-c-text-2);
  text-align: center;
}

.gpa-del {
  width: 28px;
  height: 28px;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: var(--vp-c-text-3);
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
}

.gpa-del:hover {
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
}

.gpa-actions {
  margin-top: 12px;
}

.gpa-btn {
  height: 34px;
  padding: 0 14px;
  font-size: 13px;
  color: #fff;
  background: var(--vp-c-brand-1);
  border: 1px solid var(--vp-c-brand-1);
  border-radius: 8px;
  cursor: pointer;
}

.gpa-btn:hover {
  background: var(--vp-c-brand-2);
  border-color: var(--vp-c-brand-2);
}

.gpa-btn.ghost {
  color: var(--vp-c-text-2);
  background: transparent;
  border-color: var(--vp-c-divider);
}

.gpa-btn.ghost:hover {
  color: var(--vp-c-brand-1);
  border-color: var(--vp-c-brand-1);
  background: transparent;
}

.gpa-result {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px dashed var(--vp-c-divider);
}

.cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.cell .label {
  font-size: 12px;
  color: var(--vp-c-text-2);
}

.cell .value {
  font-size: 22px;
  font-weight: 500;
  color: var(--vp-c-text-1);
  font-variant-numeric: tabular-nums;
}

.cell.primary .value {
  color: var(--vp-c-brand-1);
}

.gpa-note {
  margin: 14px 0 0;
  font-size: 12px;
  line-height: 1.7;
  color: var(--vp-c-text-3);
}

@media (max-width: 640px) {
  .gpa-calc {
    padding: 14px;
  }

  .gpa-row {
    grid-template-columns: minmax(0, 1fr) 56px 56px 56px 24px;
    gap: 5px;
  }

  .gpa-row input {
    height: 34px;
    padding: 0 6px;
    font-size: 12px;
  }

  .cell .value {
    font-size: 18px;
  }
}
</style>

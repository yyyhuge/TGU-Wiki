/**
 * 绩点换算（纯函数，便于单测）——与 /study/gpa 页面的公式保持一致。
 *  平均学分绩 = ∑(成绩×学分) / ∑学分
 *  4 分制绩点 = 4 − 3 × (100 − 平均学分绩)² / 1600
 *
 * 用纯 JS 而不是 TS，是为了让 node --test 直接跑，不需要额外编译步骤。
 */

/** 五级制成绩折算为百分制分数 */
export const GRADE_MAP = {
  优秀: 95,
  良好: 85,
  中等: 75,
  及格: 65,
  不及格: 55
}

/** 把输入转成有限数字，非法输入记 0 */
export const toNum = (v) => {
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? n : 0
}

/** 过滤掉学分非正、成绩越界的行 */
export const validCourses = (rows) =>
  rows
    .map((r) => ({ credit: toNum(r.credit), score: toNum(r.score) }))
    .filter((r) => r.credit > 0 && r.score >= 0 && r.score <= 100)

export const totalCredit = (rows) =>
  validCourses(rows).reduce((s, r) => s + r.credit, 0)

export const averageScore = (rows) => {
  const list = validCourses(rows)
  const credits = list.reduce((s, r) => s + r.credit, 0)
  if (!credits) return 0
  return list.reduce((s, r) => s + r.score * r.credit, 0) / credits
}

export const gpaFromAverage = (avg) => {
  if (!Number.isFinite(avg) || avg <= 0) return 0
  return Math.max(0, 4 - (3 * (100 - avg) ** 2) / 1600)
}

export const computeGpa = (rows) => gpaFromAverage(averageScore(rows))

import test from 'node:test'
import assert from 'node:assert/strict'
import {
  averageScore,
  computeGpa,
  gpaFromAverage,
  totalCredit,
  validCourses
} from '../docs/.vitepress/theme/utils/gpa.mjs'

const near = (a, b, eps = 0.005) =>
  assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`)

test('公式关键点与 /study/gpa 页面的对照表一致', () => {
  near(gpaFromAverage(100), 4.0)
  near(gpaFromAverage(95), 3.95)
  near(gpaFromAverage(90), 3.81)
  near(gpaFromAverage(85), 3.58)
  near(gpaFromAverage(80), 3.25)
  near(gpaFromAverage(75), 2.83)
  near(gpaFromAverage(70), 2.31)
  near(gpaFromAverage(65), 1.7)
  near(gpaFromAverage(60), 1.0)
})

test('加权平均按学分计算，不是简单平均', () => {
  const rows = [
    { credit: 4, score: 90 },
    { credit: 1, score: 60 }
  ]
  // (90*4 + 60*1) / 5 = 84
  near(averageScore(rows), 84)
  near(totalCredit(rows), 5)
})

test('非法行被过滤：学分 0、成绩越界、空值', () => {
  const rows = [
    { credit: '0', score: '90' },
    { credit: '3', score: '120' },
    { credit: '', score: '80' },
    { credit: '2', score: '80' }
  ]
  assert.equal(validCourses(rows).length, 1)
  near(totalCredit(rows), 2)
  near(averageScore(rows), 80)
})

test('空输入返回 0，不抛异常', () => {
  assert.equal(totalCredit([]), 0)
  assert.equal(averageScore([]), 0)
  assert.equal(computeGpa([]), 0)
  assert.equal(gpaFromAverage(Number.NaN), 0)
})

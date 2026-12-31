import test from 'node:test'
import assert from 'node:assert/strict'
import katex from 'katex'
import { chapters, chapterOf, lessons } from '../src/course.ts'
import { armPoints, epoch, blankModel, gaussian, rotate, integrate, sample, stats } from '../src/math.ts'

test('Lesson order, unique deep links, quizzes and annotated formulas', () => {
  const ids = new Set()
  let last = -1
  for (const [i, lesson] of lessons.entries()) {
    const c = chapterOf(i)
    assert(c >= 0 && c < chapters.length && c >= last && c <= last + 1)
    last = c
    assert(!ids.has(lesson.id))
    ids.add(lesson.id)
    assert(lesson.quiz[1][lesson.quiz[2]])
    assert(lesson.quiz[3])
    for (const [, body, formula, definition] of lesson.sections) {
      if (formula) {
        assert(definition)
        katex.renderToString(formula, { displayMode: true, strict: 'error' })
      }
      for (const text of [body, definition ?? '']) {
        assert.equal((text.match(/\$/g) ?? []).length % 2, 0)
        for (const m of text.matchAll(/\$([^$]+)\$/g)) katex.renderToString(m[1], { strict: 'error' })
      }
    }
  }
  assert.equal(last, chapters.length - 1)
})

test('Arm forward kinematics respects segment lengths and units', () => {
  const pts = armPoints(0, 0, 0)
  assert.deepEqual(pts, [
    [0, 0, 12],
    [35, 0, 12],
    [64, 0, 12],
  ])
  for (const q of [
    [-90, 38, 115],
    [22, 62, 88],
    [90, 85, 20],
  ]) {
    const arm = armPoints(...q)
    for (const [i, length] of [35, 29].entries()) {
      const d = arm[i].map((x, k) => x - arm[i + 1][k])
      assert(Math.abs(Math.hypot(...d) - length) < 1e-10)
    }
  }
})

test('Numerical trajectories converge and the methods use distinct updates', () => {
  assert.deepEqual(integrate(1), [1, 2])
  assert.deepEqual(integrate(1, true), [1, 2.5])
  const error = (n, h) => Math.abs(integrate(n, h).at(-1) - Math.E)
  assert(error(16, true) < error(16, false))
  assert(error(16, false) < error(8, false))
  const d = (n) => {
    const [x, y] = rotate(n).at(-1)
    return Math.hypot(x, y - 1)
  }
  assert(d(32) < d(4))
})

test('Training moves held-out noise to the target mean and scale', () => {
  const model = blankModel()
  const rand = gaussian(4242),
    noise = gaussian(251)
  const heldout = Array.from({ length: 450 }, () => [noise(), noise()])
  assert.deepEqual(sample(model, heldout), heldout)
  const loss = epoch(model, rand)
  for (let i = 0; i < 298; i++) epoch(model, rand)
  assert(epoch(model, rand) < loss)
  const result = stats(sample(model, heldout))
  assert(Math.abs(result.mean[0] - 2) < 0.05)
  assert(Math.abs(result.mean[1] - 1) < 0.05)
  assert(Math.abs(result.sd - 0.3) < 0.05)
})

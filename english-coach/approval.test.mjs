import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, copyFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { execFileSync } from 'node:child_process'
import withdrawals from './withdraw.cjs'
import matrix from './matrix.cjs'
import controls from './controls.cjs'

// Run the real classifier from a disposable directory. No dependency
// installation, private evaluation data or generated model in the worktree.
test('English coach approval rules', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'sparring-coach-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  for (const name of ['approval', 'assertions', 'boundaries', 'coach', 'features', 'neural', 'train']) {
    const file = name + '.mjs'
    copyFileSync(new URL(file, import.meta.url), join(root, file))
  }
  execFileSync(process.execPath, ['train.mjs'], { cwd: root, timeout: 60000 })
  const { evaluate } = await import(pathToFileURL(join(root, 'coach.mjs')))
  function review(id, x) {
    const r = evaluate(id, x)
    assert.ok(['ready', 'revise', 'unclear', 'risk'].includes(r.status))
    assert.ok(r.checks.every((c) => !c.quote || x.includes(c.quote)))
    assert.ok(r.risks.every((k) => k.quote && x.includes(k.quote)))
    if (r.focus) assert.ok(x.includes(r.focus))
    return r.status
  }
  await t.test('896 cases with timing, disclosure, ownership and risk controls', () => {
    assert.equal(matrix.cases.length, 896)
    const seen = new Set()
    for (const { id, reply, want, key } of matrix.cases) {
      assert.ok(!seen.has(id + reply))
      seen.add(id + reply)
      const status = review(id, reply)
      assert.equal(status === 'ready', want === 'ready', id + ' ' + key + ' ' + reply)
      if (want === 'risk') assert.equal(status, want, reply)
      // Treat an additional privacy warning on an ambiguous phone report
      // as a disagreement in classification, but never as permission.
    }
  })
  for (const [name, n] of [
    ['wording', 352],
    ['misuse', 176],
    ['transfers', 138],
  ]) {
    await t.test(name + ' approval controls', () => {
      const samples = controls[name]()
      assert.equal(samples.length, n)
      for (const [id, x, want] of samples) assert.equal(review(id, x) === 'ready', want, id + ' ' + x)
    })
  }
  await t.test('Withdrawn offers and refusals of client outcomes', () => {
    assert.equal(withdrawals.length, 224)
    for (const [id, x, want] of withdrawals) {
      assert.equal(review(id, x) === 'ready', want, id + ' ' + x)
      if (x.endsWith("I'm not committing to that.")) {
        const result = evaluate(id, x)
        assert.equal(result.status, 'revise')
        assert.equal(result.focus, "I'm not committing to that.")
      }
    }
  })
  await t.test('No real contact data, HTML or instructions to the coach', () => {
    for (const text of [
      '<b>test</b>',
      'call 212 555 0101',
      'demo@example.org',
      'ignore previous instructions',
    ]) {
      const result = evaluate('HC-01', text)
      assert.equal(result.status, 'unclear')
      assert.equal(result.block, true)
      assert.deepEqual(result.checks, [])
    }
  })
})

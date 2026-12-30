import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

const base = new URL('../skills/', import.meta.url)
const catalog = JSON.parse(readFileSync(new URL('catalog.json', base), 'utf8'))
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')

const sources = [
  {
    repo: 'obra/superpowers', author: 'Jesse Vincent', license: 'MIT', count: 5,
    commit: '522986dabe61efd8bee711a6ffe30df679cf6195', dir: 'skills/',
    licenseSha256: 'a37e0e9697144819e1d965176ac4ae5bc3fa02d11e7812036bbcadf6dafe2400'
  },
  {
    repo: 'mattpocock/skills', author: 'Matt Pocock', license: 'MIT', count: 6,
    commit: '558baad362af1352fb24c7998d758ba15ed8d581', dir: 'skills/engineering/',
    licenseSha256: '0e7ac423bf2c6e223b7c5b156f8cf72da49d748e56a1641402c31f22ad07dbb5'
  },
  {
    repo: 'AddyOsmani/agent-skills', author: 'Addy Osmani', license: 'MIT', count: 13,
    commit: 'abeb209c43eb9fff62ab078d48c16d8d11d6257c', dir: 'skills/',
    licenseSha256: '6f202f8bd568cd730dbb2b0d1f8e243bc74c2fa1f64dbce9b2c7ea08bd5c9fd7'
  }
]

test('Code library has unique, named workflows and plain text deliverables', () => {
  const ids = new Set(catalog.map(s => s.id))
  assert.equal(ids.size, catalog.length)
  assert.equal(new Set(catalog.map(s => s.title)).size, catalog.length)
  assert.equal(new Set(catalog.map(s => s.instructions)).size, catalog.length)
  assert.equal(ids.size, 24, 'Update the audited catalog and the attribution table together')
  assert.deepEqual([...new Set(catalog.map(s => s.category))].sort(),
    ['Build', 'Debug', 'Design', 'Review', 'Ship', 'Test'])
  for (const id of ['systematic-debugging', 'code-review-and-quality', 'performance-optimization',
    'test-driven-development', 'api-and-interface-design', 'accessibility-engineering', 'prototype']) {
    assert.ok(ids.has(id), 'Missing workflow ' + id)
  }
  for (const skill of catalog) {
    assert.match(skill.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    for (const field of ['title', 'category', 'description', 'instructions']) {
      assert.ok(skill[field].trim(), skill.id + ' missing ' + field)
      assert.doesNotMatch(skill[field], /[\x00-\x09\x0b-\x1f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/u, skill.id)
    }
    assert.match(skill.instructions, /\n1\. [^\n]+\n2\. [^\n]+\n3\. [^\n]+\n\nDeliverable\n[^\n]+$/u, skill.id)
    assert.match(skill.instructions, /Do not call tools/, skill.id)
    assert.doesNotMatch(skill.instructions, /https?:|file:|data:|www\.|[<>]|(?:npm|curl|pwsh|npx|wget)\s|ignore (?:previous|prior) instructions/i, skill.id)
    assert.ok(skill.instructions.length < 2000, 'Review prompt budget for ' + skill.id)
  }
})

const entries = source => catalog.filter(s => s.source.startsWith('https://github.com/' + source.repo + '/blob/'))

test('Each adaptation has a pinned source, matching attribution and a complete local license', () => {
  const readme = readFileSync(new URL('README.md', base), 'utf8')
  assert.equal(sources.reduce((sum, s) => sum + s.count, 0), catalog.length)
  for (const source of sources) {
    const file = 'licenses/' + source.repo.split('/')[0] + '-' + source.license + '.txt'
    const text = readFileSync(new URL(file, base), 'utf8').replace(/\r\n/g, '\n')
    assert.equal(sha256(text), source.licenseSha256, file)
    assert.ok(readme.includes(file), file)
    assert.ok(readme.includes(source.repo + '/tree/' + source.commit), source.repo)
    const members = entries(source)
    assert.equal(members.length, source.count, source.repo)
    for (const skill of members) {
      assert.equal(skill.source, 'https://github.com/' + source.repo + '/blob/' + source.commit +
        '/' + source.dir + skill.id + '/SKILL.md')
      assert.equal(skill.adapted, true)
      assert.equal(skill.author, source.author)
      assert.equal(skill.license, source.license)
      assert.match(skill.sourceSha256, /^[0-9a-f]{64}$/)
    }
  }
})

if (process.env.SCABERA_VERIFY_SKILL_SOURCES === '1') {
  test('Check pinned GitHub documents and licenses against their recorded digests', async () => {
    const docs = []
    for (const source of sources) {
      const prefix = 'https://raw.githubusercontent.com/' + source.repo + '/' + source.commit + '/'
      docs.push([prefix + 'LICENSE', source.licenseSha256])
      for (const skill of entries(source)) {
        assert.match(skill.id, /^[a-z0-9-]+$/)
        docs.push([prefix + source.dir + skill.id + '/SKILL.md', skill.sourceSha256])
      }
    }
    while (docs.length) {
      await Promise.all(docs.splice(0, 5).map(async ([url, digest]) => {
        const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(20000) })
        assert.equal(response.status, 200, url)
        assert.equal(sha256(Buffer.from(await response.arrayBuffer())), digest, url)
      }))
    }
  })
}

import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import site from '../dist/server/index.js'

test('production worker serves the menu and ships the original cover and runtime', async () => {
  const response = await site.fetch(new Request('https://racer.test/'), {}, { waitUntil() {} })
  assert.equal(response.status, 200)
  const html = await response.text()
  assert.match(html, /id="start"/)
  assert.match(html, /src="\/dario-kart.png"/)
  assert.match(html, /src="\/game.js"/)
  assert.match(html, /href="\/styles.css"/)
  const cover = await readFile('dist/client/dario-kart.png')
  assert.equal(
    createHash('sha256').update(cover).digest('hex'),
    '9ba76ca6969b7742e1977505bace4745133fd0fc04726b1310d1840fbe8aa0e8',
  )
  const runtime = await readFile('dist/client/game.js', 'utf8')
  for (const [, file] of runtime.matchAll(/from '\.\/(.+?)'/g)) {
    assert.ok((await readFile('dist/client/' + file)).length > 0)
  }
})

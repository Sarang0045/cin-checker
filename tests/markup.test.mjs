import test from 'node:test';
import assert from 'node:assert/strict';

test('the input controls and SVG symbols all have distinct IDs', async () => {
  const {readFile} = await import('node:fs/promises');
  const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');
  const ids = Array.from(html.matchAll(/\bid="([^"]+)"/g), m=>m[1]);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(html.includes('button id="paste"'));
  for (const m of html.matchAll(/<use href="#([^"]+)"/g)) assert.ok(ids.includes(m[1]));
});

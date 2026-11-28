import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, mkdirSync, copyFileSync, readFileSync, writeFileSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from './server.js';

const root = mkdtempSync(join(tmpdir(), 'layout-editor-'));
const keymapFile = join(root, 'config', 'lily58.keymap');
mkdirSync(join(root, 'config'));
copyFileSync(new URL('../config/lily58.keymap', import.meta.url), keymapFile);
const original = readFileSync(keymapFile, 'utf8');

let server;
let base;
before(async () => {
  server = createServer(root);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => {
  server.close();
  rmSync(root, { recursive: true });
});

const put = (path, body) => fetch(base + path, { method: 'PUT', body });

test('GET /api/keymap returns the keymap', async () => {
  const res = await fetch(`${base}/api/keymap`);
  assert.equal(res.status, 200);
  assert.equal(await res.text(), original);
});

test('AC-9: PUT /api/keymap writes a valid keymap and refuses an invalid one', async () => {
  const edited = original.replace('&kp ESC', '&kp Q');
  assert.equal((await put('/api/keymap', edited)).status, 204);
  assert.equal(readFileSync(keymapFile, 'utf8'), edited);

  const res = await put('/api/keymap', original.replace('&kp TAB', ''));
  assert.equal(res.status, 400);
  assert.match(await res.text(), /57 bindings/);
  assert.equal(readFileSync(keymapFile, 'utf8'), edited);
});

test('AC-8: save, list and open a variant', async () => {
  assert.deepEqual(await (await fetch(`${base}/api/variants`)).json(), []);
  assert.equal((await put('/api/variants/gaming', original)).status, 204);
  assert.equal(readFileSync(join(root, 'layouts', 'gaming.keymap'), 'utf8'), original);
  assert.deepEqual(await (await fetch(`${base}/api/variants`)).json(), ['gaming']);
  const res = await fetch(`${base}/api/variants/gaming`);
  assert.equal(res.status, 200);
  assert.equal(await res.text(), original);
  assert.equal((await fetch(`${base}/api/variants/missing`)).status, 404);
});

test('AC-8: invalid variant names are rejected and nothing is written', async () => {
  for (const name of ['bad%20name', '..%2Fx', 'a.b']) {
    assert.equal((await put(`/api/variants/${name}`, original)).status, 400, name);
  }
  assert.deepEqual(readdirSync(join(root, 'layouts')), ['gaming.keymap']);
  assert.ok(!existsSync(join(root, 'x.keymap')));
});

test('serves only whitelisted files', async () => {
  assert.equal((await fetch(`${base}/keymap.js`)).status, 200);
  for (const path of ['/config/lily58.keymap', '/web/server.js', '/server.js']) {
    assert.equal((await fetch(base + path)).status, 404, path);
  }
});

test('refuses requests with a foreign Host header', async () => {
  const status = await new Promise((resolve, reject) => {
    http
      .get({ host: '127.0.0.1', port: server.address().port, path: '/api/keymap', headers: { Host: 'evil.example' } }, (res) => {
        res.resume();
        resolve(res.statusCode);
      })
      .on('error', reject);
  });
  assert.equal(status, 403);
});

// --- Iteration 2: versioned layouts ---

const post = (path, body, headers = {}) =>
  fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
const layoutFile = (name, v) => join(root, 'layouts', name, `v${String(v).padStart(3, '0')}.keymap`);
const today = new Date().toISOString().slice(0, 10);

test('AC-16/17: create a layout and save versions with notes', async () => {
  const res = await post('/api/layouts/work', { text: original, create: true });
  assert.equal(res.status, 201);
  const v1 = await res.json();
  assert.equal(v1.version, 1);
  const file1 = readFileSync(layoutFile('work', 1), 'utf8');
  assert.equal(file1, `// layout: work v1 (${today})\n${original}`);
  assert.equal(v1.text, file1);

  const edited = v1.text.replace('&kp ESC', '&kp Q');
  const res2 = await post('/api/layouts/work', { text: edited, note: 'esc to q' });
  assert.equal(res2.status, 201);
  assert.equal((await res2.json()).version, 2);
  assert.equal(readFileSync(layoutFile('work', 1), 'utf8'), file1, 'v1 unchanged');
  assert.ok(readFileSync(layoutFile('work', 2), 'utf8').startsWith(`// layout: work v2 (${today}): esc to q\n`));

  const { layouts } = await (await fetch(`${base}/api/layouts`)).json();
  assert.deepEqual(layouts, [{ name: 'work', versions: [
    { version: 1, date: today, note: '' },
    { version: 2, date: today, note: 'esc to q' },
  ] }]);
  const got = await fetch(`${base}/api/layouts/work/1`);
  assert.equal(await got.text(), file1);
});

test('AC-16/17: refuses duplicates, invalid keymaps and bad names; never overwrites', async () => {
  assert.equal((await post('/api/layouts/work', { text: original, create: true })).status, 409);
  const bad = await post('/api/layouts/work', { text: original.replace('&kp TAB', '') });
  assert.equal(bad.status, 400);
  assert.match(await bad.text(), /57 bindings/);
  assert.equal(existsSync(layoutFile('work', 3)), false);
  for (const name of ['bad%20name', 'a.b', '..%2Fx']) {
    assert.equal((await post(`/api/layouts/${name}`, { text: original })).status, 400, name);
  }
  // A version placed by hand is kept; the next save goes after it.
  const v5 = '// hand placed\n' + original;
  writeFileSync(layoutFile('work', 5), v5);
  assert.equal((await (await post('/api/layouts/work', { text: original })).json()).version, 6);
  assert.equal(readFileSync(layoutFile('work', 5), 'utf8'), v5);
});

test('AC-15/19: apply copies a version byte for byte and is reported as applied', async () => {
  assert.equal((await post('/api/apply', { name: 'work', version: 2 })).status, 204);
  assert.equal(readFileSync(keymapFile, 'utf8'), readFileSync(layoutFile('work', 2), 'utf8'));
  assert.deepEqual((await (await fetch(`${base}/api/layouts`)).json()).applied, { name: 'work', version: 2 });

  writeFileSync(keymapFile, readFileSync(keymapFile, 'utf8') + '\n');
  assert.equal((await (await fetch(`${base}/api/layouts`)).json()).applied, null);

  assert.equal((await post('/api/apply', { name: 'work', version: 99 })).status, 404);
  assert.equal((await post('/api/apply', { name: 'work', version: '2' })).status, 400);
});

test('writes require JSON from the same origin', async () => {
  const plain = await fetch(`${base}/api/apply`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: '{"name":"work","version":1}' });
  assert.equal(plain.status, 415);
  assert.equal((await post('/api/apply', { name: 'work', version: 1 }, { Origin: 'http://evil.example' })).status, 403);
  assert.equal((await post('/api/apply', { name: 'work', version: 1 }, { Origin: base })).status, 204);
});

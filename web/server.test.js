import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, mkdirSync, copyFileSync, readFileSync, existsSync, readdirSync, rmSync } from 'node:fs';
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

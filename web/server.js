// Local server for the layout editor: serves the page and reads/writes keymap files.
// Run from the repo: `node web/server.js` (PORT env var overrides 8058).

import http from 'node:http';
import { readFile, writeFile, readdir, mkdir, copyFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parse, withHeader, readHeader } from './keymap.js';

const STATIC = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/keymap.js': ['keymap.js', 'text/javascript; charset=utf-8'],
};
const VARIANT = /^\/api\/variants\/([A-Za-z0-9_-]+)$/;
const LAYOUT = /^\/api\/layouts\/([A-Za-z0-9_-]+)(?:\/(\d+))?$/;
const NAME = /^[A-Za-z0-9_-]+$/;
const TEXT = 'text/plain; charset=utf-8';
const JSON_TYPE = 'application/json';

const fail = (status, message) => Object.assign(new Error(message), { status });
const noDir = (err) => (err.code === 'ENOENT' ? [] : Promise.reject(err));
const versionFile = (dir, version) => join(dir, `v${String(version).padStart(3, '0')}.keymap`);

// Version numbers present in a layout directory, ascending.
async function versionsOf(dir) {
  const files = await readdir(dir).catch(noDir);
  return files.map((f) => /^v(\d+)\.keymap$/.exec(f)?.[1]).filter(Boolean).map(Number).sort((a, b) => a - b);
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

// JSON bodies only: a cross-site form or text/plain POST cannot send this without a CORS preflight.
async function readJson(req) {
  if (!req.headers['content-type']?.startsWith(JSON_TYPE)) throw fail(415, 'expected application/json');
  try {
    return JSON.parse(await readBody(req));
  } catch {
    throw fail(400, 'invalid JSON');
  }
}

export function createServer(root) {
  const keymapFile = join(root, 'config', 'lily58.keymap');
  const layoutsDir = join(root, 'layouts');

  const server = http.createServer(async (req, res) => {
    const send = (status, body = '', type = TEXT) => {
      res.writeHead(status, { 'Content-Type': type });
      res.end(body);
    };
    // Only refuse-able content is written: the keymap must parse, or the file stays as it was.
    const save = async (file) => {
      const text = await readBody(req);
      try {
        parse(text);
      } catch (err) {
        return send(400, err.message);
      }
      await writeFile(file, text);
      send(204);
    };

    try {
      // Blocks DNS rebinding; writes are PUT, so cross-site pages also need a CORS preflight we never answer.
      const { port } = server.address();
      if (![`127.0.0.1:${port}`, `localhost:${port}`].includes(req.headers.host)) return send(403, 'forbidden host');
      if (req.headers.origin && req.headers.origin !== `http://${req.headers.host}`) return send(403, 'forbidden origin');

      const path = req.url.split('?')[0];
      if (req.method === 'GET' && STATIC[path]) {
        const [file, type] = STATIC[path];
        return send(200, await readFile(join(import.meta.dirname, file)), type);
      }
      if (path === '/api/keymap') {
        if (req.method === 'GET') return send(200, await readFile(keymapFile));
        if (req.method === 'PUT') return await save(keymapFile);
      }
      // ponytail: reads every version file on each listing; add an index if layouts grow to hundreds of versions.
      if (path === '/api/layouts' && req.method === 'GET') {
        const keymap = await readFile(keymapFile, 'utf8');
        const dirs = (await readdir(layoutsDir, { withFileTypes: true }).catch(noDir))
          .filter((d) => d.isDirectory() && NAME.test(d.name))
          .map((d) => d.name)
          .sort();
        let applied = null;
        const layouts = [];
        for (const name of dirs) {
          const versions = [];
          for (const version of await versionsOf(join(layoutsDir, name))) {
            const text = await readFile(versionFile(join(layoutsDir, name), version), 'utf8');
            if (text === keymap) applied = { name, version };
            versions.push({ version, ...(readHeader(text) ?? { date: '', note: '' }) });
          }
          layouts.push({ name, versions });
        }
        return send(200, JSON.stringify({ layouts, applied }), JSON_TYPE);
      }
      if (path.startsWith('/api/layouts/')) {
        const [, name, version] = LAYOUT.exec(path) ?? [];
        if (!name) return send(400, 'layout names may only use letters, digits, - and _');
        const dir = join(layoutsDir, name);
        if (req.method === 'GET' && version) return send(200, await readFile(versionFile(dir, Number(version))));
        if (req.method === 'POST' && !version) {
          const { text, note = '', create = false } = await readJson(req);
          if (typeof text !== 'string') return send(400, 'text must be a string');
          try {
            parse(text);
          } catch (err) {
            return send(400, err.message);
          }
          const existing = await versionsOf(dir);
          if (create && existing.length) return send(409, `layout ${name} already exists`);
          const next = (existing.at(-1) ?? 0) + 1;
          const out = withHeader(text, { name, version: next, date: new Date().toISOString().slice(0, 10), note });
          await mkdir(dir, { recursive: true });
          await writeFile(versionFile(dir, next), out, { flag: 'wx' }); // versions are never overwritten
          return send(201, JSON.stringify({ version: next, text: out }), JSON_TYPE);
        }
      }
      if (path === '/api/apply' && req.method === 'POST') {
        const { name, version } = await readJson(req);
        if (!NAME.test(String(name)) || !Number.isInteger(version) || version < 1) return send(400, 'name and version required');
        await copyFile(versionFile(join(layoutsDir, name), version), keymapFile);
        return send(204);
      }
      if (path === '/api/variants' && req.method === 'GET') {
        const files = await readdir(layoutsDir).catch((err) => (err.code === 'ENOENT' ? [] : Promise.reject(err)));
        const names = files.filter((f) => f.endsWith('.keymap')).map((f) => f.slice(0, -'.keymap'.length)).sort();
        return send(200, JSON.stringify(names), 'application/json');
      }
      if (path.startsWith('/api/variants/')) {
        const name = VARIANT.exec(path)?.[1];
        if (!name) return send(400, 'variant names may only use letters, digits, - and _');
        const file = join(layoutsDir, `${name}.keymap`);
        if (req.method === 'GET') return send(200, await readFile(file));
        if (req.method === 'PUT') {
          await mkdir(layoutsDir, { recursive: true });
          return await save(file);
        }
      }
      send(404, 'not found');
    } catch (err) {
      if (err.status) send(err.status, err.message);
      else if (err.code === 'ENOENT') send(404, 'not found');
      else if (err.code === 'EEXIST') send(409, 'version already exists');
      else send(500, err.message);
    }
  });
  return server;
}

if (import.meta.main) {
  const port = Number(process.env.PORT) || 8058;
  createServer(join(import.meta.dirname, '..')).listen(port, '127.0.0.1', () => {
    console.log(`Layout editor: http://127.0.0.1:${port}/`);
  });
}

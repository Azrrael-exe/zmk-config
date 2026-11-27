// Local server for the layout editor: serves the page and reads/writes keymap files.
// Run from the repo: `node web/server.js` (PORT env var overrides 8058).

import http from 'node:http';
import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parse } from './keymap.js';

const STATIC = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/keymap.js': ['keymap.js', 'text/javascript; charset=utf-8'],
};
const VARIANT = /^\/api\/variants\/([A-Za-z0-9_-]+)$/;
const TEXT = 'text/plain; charset=utf-8';

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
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

      const path = req.url.split('?')[0];
      if (req.method === 'GET' && STATIC[path]) {
        const [file, type] = STATIC[path];
        return send(200, await readFile(join(import.meta.dirname, file)), type);
      }
      if (path === '/api/keymap') {
        if (req.method === 'GET') return send(200, await readFile(keymapFile));
        if (req.method === 'PUT') return await save(keymapFile);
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
      if (err.code === 'ENOENT') send(404, 'not found');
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

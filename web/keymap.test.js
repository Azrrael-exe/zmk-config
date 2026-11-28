import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse, serialize, keymapSpan, addLayer, renameLayer, deleteLayer, withHeader, readHeader } from './keymap.js';

const text = readFileSync(new URL('../config/lily58.keymap', import.meta.url), 'utf8');
const layers = parse(text);

// Everything except the layer #define lines and the keymap node.
const outside = (t) => {
  const [s, e] = keymapSpan(t);
  return (t.slice(0, s) + t.slice(e)).replace(/^#define[ \t]+\w+[ \t]+\d+[ \t]*\n/gm, '');
};

test('parses the real keymap', () => {
  assert.deepEqual(layers.map((l) => l.name), ['QWERTY', 'LOWER', 'RAISE', 'ADJUST']);
  assert.deepEqual(layers.map((l) => l.display), ['QWRTY', 'LOWER', 'RAISE', 'ADJST']);
  for (const l of layers) assert.equal(l.bindings.length, 58);
  assert.equal(layers[0].bindings[0], '&kp ESC');
  assert.equal(layers[0].bindings[52], '&mo LOWER');
  assert.equal(layers[3].bindings[1], '&bt BT_SEL 0');
  assert.equal(layers[3].bindings[11], '&studio_unlock');
});

test('AC-10: round trip keeps every layer', () => {
  assert.deepEqual(parse(serialize(text, layers)), layers);
});

test('AC-9: text outside defines and keymap node is untouched', () => {
  const edited = structuredClone(layers);
  edited[0].bindings[0] = '&kp Q';
  assert.equal(outside(serialize(text, edited)), outside(text));
});

test('AC-5: add layer', () => {
  const out = serialize(text, addLayer(layers, 'NAV'));
  assert.match(out, /^#define NAV +4$/m);
  assert.match(out, /display-name = "NAV";/);
  const nav = parse(out)[4];
  assert.equal(nav.name, 'NAV');
  assert.deepEqual(nav.bindings, Array(58).fill('&trans'));
});

test('AC-6: rename layer updates define, display and references', () => {
  const r = renameLayer(text, layers, 'LOWER', 'SYM');
  const out = serialize(r.text, r.layers);
  const code = out.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''); // comments are prose
  assert.doesNotMatch(code, /\bLOWER\b/);
  assert.match(out, /^#define SYM +1$/m);
  assert.match(out, /if-layers = <SYM RAISE>;/);
  const back = parse(out);
  assert.equal(back[1].name, 'SYM');
  assert.equal(back[1].display, 'SYM');
  assert.equal(back[0].bindings[52], '&mo SYM');
});

test('AC-7: delete refuses a referenced layer and lists references', () => {
  assert.throws(() => deleteLayer(text, layers, 'LOWER'), (err) => {
    assert.match(err.message, /QWERTY key 52/);
    assert.match(err.message, /line \d+: if-layers = <LOWER RAISE>;/);
    return true;
  });
  assert.throws(() => deleteLayer(text, layers, 'ADJUST'), /then-layer = <ADJUST>;/);
});

test('AC-7: delete an unreferenced layer renumbers the rest', () => {
  const withTwo = addLayer(addLayer(layers, 'NAV'), 'FN');
  const out = serialize(text, deleteLayer(text, withTwo, 'NAV'));
  assert.match(out, /^#define FN +4$/m);
  assert.doesNotMatch(out, /\bNAV\b/);
  assert.deepEqual(parse(out).map((l) => l.name), ['QWERTY', 'LOWER', 'RAISE', 'ADJUST', 'FN']);
});

test('rejects invalid input', () => {
  assert.throws(() => addLayer(layers, 'LOWER'), /already exists/);
  assert.throws(() => addLayer(layers, '1abc'), /invalid layer name/);
  assert.throws(() => renameLayer(text, layers, 'LOWER', 'bad name'), /invalid layer name/);
  assert.throws(() => parse(text.replace('&kp ESC', '')), /57 bindings, expected 58/);
  const short = structuredClone(layers);
  short[0].bindings.pop();
  assert.throws(() => serialize(text, short), /57 bindings/);
});

test('AC-17: version header is added once, replaced, single line', () => {
  const v1 = withHeader(text, { name: 'gaming', version: 1, date: '2026-11-27' });
  assert.equal(v1, `// layout: gaming v1 (2026-11-27)\n${text}`);
  assert.deepEqual(readHeader(v1), { date: '2026-11-27', note: '' });
  const v2 = withHeader(v1, { name: 'gaming', version: 2, date: '2026-11-28', note: 'no\n#define X 1' });
  assert.equal(v2.split('\n')[0], '// layout: gaming v2 (2026-11-28): no #define X 1');
  assert.equal(v2.slice(v2.indexOf('\n') + 1), text);
  assert.deepEqual(readHeader(v2), { date: '2026-11-28', note: 'no #define X 1' });
  assert.deepEqual(parse(v2), layers);
  assert.equal(readHeader(text), null);
});

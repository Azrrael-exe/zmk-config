// Parse, edit and write the layers of a ZMK keymap for the Lily58 (58 keys).
// Runs unchanged in the browser and under Node. Only the layer `#define`s and the
// `keymap { }` node are rewritten; the rest of the file is kept byte for byte.

const KEYS = 58;
const DEFINE = /^#define[ \t]+(\w+)[ \t]+(\d+)[ \t]*\n/gm;
const LAYER_REF = /^&(mo|lt|tog|to|sl)\s+(\w+)/;
const CELL = /(?<!#include\s*)<[^<>]*>/g; // devicetree cell arrays, not include paths
const NAME = /^[A-Za-z_]\w*$/;

// Physical layout: each row is 14 columns; numbers are key positions, null is a gap.
const R = (from, n) => Array.from({ length: n }, (_, i) => from + i);
const _ = null;
export const GRID = [
  [...R(0, 6), _, _, ...R(6, 6)],
  [...R(12, 6), _, _, ...R(18, 6)],
  [...R(24, 6), _, _, ...R(30, 6)],
  R(36, 14),
  [_, _, _, ...R(50, 8)],
];

// [start, end) of `keymap { ... };`
// ponytail: braces inside comments in the node would confuse this; none exist today.
export function keymapSpan(text) {
  const m = /\bkeymap\s*\{/.exec(text);
  if (!m) throw new Error('no keymap node found');
  let depth = 0;
  for (let i = m.index + m[0].length - 1; i < text.length; i++) {
    if (text[i] === '{') depth++;
    else if (text[i] === '}' && --depth === 0) return [m.index, text.indexOf(';', i) + 1];
  }
  throw new Error('keymap node is not closed');
}

export function parse(text) {
  const [s, e] = keymapSpan(text);
  const body = text.slice(s, e).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  // ponytail: any numeric #define whose value is a layer index counts as that layer's name;
  // a keymap with other small numeric defines would need an explicit naming rule.
  const defines = [...text.matchAll(DEFINE)];
  const layers = [];
  for (const [, node, inner] of body.matchAll(/(\w+)\s*\{([^{}]*)\}/g)) {
    const cells = /bindings\s*=\s*<([^>]*)>/.exec(inner);
    if (!cells) continue;
    const index = layers.length;
    const define = defines.find((d) => Number(d[2]) === index);
    if (!define) throw new Error(`layer ${node} (index ${index}) has no #define`);
    const bindings = [];
    for (const token of cells[1].trim().split(/\s+/)) {
      if (token.startsWith('&')) bindings.push(token);
      else if (bindings.length) bindings[bindings.length - 1] += ` ${token}`;
      else throw new Error(`layer ${node}: bindings must start with &`);
    }
    if (bindings.length !== KEYS) throw new Error(`layer ${node} has ${bindings.length} bindings, expected ${KEYS}`);
    const display = /display-name\s*=\s*"([^"]*)"/.exec(inner);
    layers.push({ name: define[1], display: display ? display[1] : define[1], bindings });
  }
  return layers;
}

function rows(bindings) {
  const width = GRID[0].map((_, c) => Math.max(...GRID.map((row) => (row[c] == null ? 0 : bindings[row[c]].length))));
  return GRID.map((row) => row.map((p, c) => (p == null ? '' : bindings[p]).padEnd(width[c])).join('  ').trimEnd());
}

function layerNode(layer) {
  if (layer.bindings.length !== KEYS) throw new Error(`layer ${layer.name} has ${layer.bindings.length} bindings`);
  return [
    `        ${layer.name.toLowerCase()}_layer {`,
    `            display-name = "${layer.display}";`,
    '            bindings = <',
    ...rows(layer.bindings),
    '            >;',
    '        };',
  ].join('\n');
}

export function serialize(text, layers) {
  const [s, e] = keymapSpan(text);
  const node = `keymap {\n        compatible = "zmk,keymap";\n\n${layers.map(layerNode).join('\n\n')}\n    };`;
  const old = new Set(parse(text).map((l) => l.name));
  const width = Math.max(...layers.map((l) => l.name.length));
  const block = layers.map((l, i) => `#define ${l.name.padEnd(width)} ${i}\n`).join('');
  let placed = false;
  return (text.slice(0, s) + node + text.slice(e)).replace(DEFINE, (line, name) => {
    if (!old.has(name)) return line;
    if (placed) return '';
    placed = true;
    return block;
  });
}

function checkName(layers, name) {
  if (!NAME.test(name)) throw new Error(`invalid layer name "${name}": use letters, digits and _`);
  if (layers.some((l) => l.name === name)) throw new Error(`layer ${name} already exists`);
}

export function addLayer(layers, name) {
  checkName(layers, name);
  return [...layers, { name, display: name, bindings: Array(KEYS).fill('&trans') }];
}

// Where `name` is used: layer behaviors in other layers, and cell arrays outside the
// keymap node (conditional_layers, combo `layers`, ...).
// ponytail: numeric references (`&mo 3`) are not tracked; they break when layers move.
export function layerRefs(text, layers, name) {
  const refs = [];
  for (const layer of layers) {
    if (layer.name === name) continue;
    layer.bindings.forEach((b, i) => {
      if (LAYER_REF.exec(b)?.[2] === name) refs.push(`${layer.name} key ${i}`);
    });
  }
  const [s, e] = keymapSpan(text);
  const outside = text.slice(0, s) + text.slice(s, e).replace(/[^\n]/g, ' ') + text.slice(e);
  const word = new RegExp(`\\b${name}\\b`);
  for (const m of outside.matchAll(CELL)) {
    if (!word.test(m[0])) continue;
    const line = outside.slice(0, m.index).split('\n').length;
    refs.push(`line ${line}: ${text.split('\n')[line - 1].trim()}`);
  }
  return refs;
}

// ponytail: a layer named like a keycode (e.g. `A`) would also be renamed inside macro
// cell arrays outside the keymap node.
export function renameLayer(text, layers, old, name) {
  checkName(layers, name);
  const word = new RegExp(`\\b${old}\\b`, 'g');
  const fix = (part) => part.replace(CELL, (cell) => cell.replace(word, name));
  const [s, e] = keymapSpan(text);
  return {
    text: fix(text.slice(0, s)) + text.slice(s, e) + fix(text.slice(e)),
    layers: layers.map((l) => ({
      name: l.name === old ? name : l.name,
      display: l.name === old ? name : l.display,
      bindings: l.bindings.map((b) => b.replace(LAYER_REF, (m, behavior, arg) => (arg === old ? `&${behavior} ${name}` : m))),
    })),
  };
}

export function deleteLayer(text, layers, name) {
  if (layers.length === 1) throw new Error('cannot delete the only layer');
  const refs = layerRefs(text, layers, name);
  if (refs.length) throw new Error(`${name} is still used by: ${refs.join('; ')}`);
  return layers.filter((l) => l.name !== name);
}

// Version header: the first line of a saved layout version (see layouts/<name>/vNNN.keymap).
const HEADER = /^\/\/ layout: \S+ v\d+ \(([^)]*)\)(?:: (.*))?\n/;

export function withHeader(text, { name, version, date, note = '' }) {
  const clean = String(note).replace(/\s+/g, ' ').trim(); // one line: a newline would inject keymap code
  return `// layout: ${name} v${version} (${date})${clean ? `: ${clean}` : ''}\n${text.replace(HEADER, '')}`;
}

export function readHeader(text) {
  const m = HEADER.exec(text);
  return m && { date: m[1], note: m[2] ?? '' };
}

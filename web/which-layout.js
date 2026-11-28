// Prints which saved layout version a keymap is: `<layout>-v<N>`, or `unversioned`.
// Usage: git show <commit>:config/lily58.keymap | node web/which-layout.js
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { findVersion } from './server.js';

const found = await findVersion(join(import.meta.dirname, '..'), readFileSync(0, 'utf8'));
console.log(found ? `${found.name}-v${found.version}` : 'unversioned');

// Builds the two single-file bundles, with no dependencies:
//   dist/shabbat-guard.js         classic <script> for the browser (IIFE)
//   dist/shabbat-guard-server.js  ES module with core + server, to copy into an
//                                 edge function or import from Node
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (f) => readFileSync(root + f, 'utf8');
const { version, license } = JSON.parse(read('package.json'));
const banner = `/*! shabbat-guard v${version} | ${license} License */\n`;

const dropImports = (src) => src.replace(/^import [^;]+ from '\.\/core\.js';\n/m, '');
const dropExports = (src) => src.replace(/^export (?=(const|function|async function) )/gm, '');

const core = read('src/core.js');
mkdirSync(root + 'dist', { recursive: true });

writeFileSync(
  root + 'dist/shabbat-guard.js',
  banner + '(function () {\n"use strict";\n' + dropExports(core) + '\n' + dropExports(dropImports(read('src/browser.js'))) + '\n})();\n',
);

writeFileSync(root + 'dist/shabbat-guard-server.js', banner + core + '\n' + dropImports(read('src/server.js')));

console.log('built dist/shabbat-guard.js and dist/shabbat-guard-server.js');

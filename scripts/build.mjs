// Builds the two single-file bundles, with no dependencies:
//   dist/bein-hashmashot.js         classic <script> for the browser (IIFE)
//   dist/bein-hashmashot-server.js  ES module with core + server, to copy into an
//                                 edge function or import from Node
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (f) => readFileSync(root + f, 'utf8');
const { version, license } = JSON.parse(read('package.json'));
const banner = `/*! bein-hashmashot v${version} | ${license} License */\n`;

const dropImports = (src) => src.replace(/^import [^;]+ from '\.\/core\.js';\n/m, '');
const dropExports = (src) => src.replace(/^export (?=(const|function|async function) )/gm, '');

const core = read('src/core.js');
mkdirSync(root + 'dist', { recursive: true });

writeFileSync(
  root + 'dist/bein-hashmashot.js',
  banner + '(function () {\n"use strict";\n' + dropExports(core) + '\n' + dropExports(dropImports(read('src/browser.js'))) + '\n})();\n',
);

writeFileSync(root + 'dist/bein-hashmashot-server.js', banner + core + '\n' + dropImports(read('src/server.js')));

// The WordPress plugin ships its own copy of the browser script.
mkdirSync(root + 'wordpress/bein-hashmashot/assets', { recursive: true });
writeFileSync(root + 'wordpress/bein-hashmashot/assets/bein-hashmashot.js', readFileSync(root + 'dist/bein-hashmashot.js'));

// The demo site (GitHub Pages, docs/) uses it too.
writeFileSync(root + 'docs/bein-hashmashot.js', readFileSync(root + 'dist/bein-hashmashot.js'));

console.log('built dist/bein-hashmashot.js, dist/bein-hashmashot-server.js and the WordPress plugin copy');

// Builds assets/model-core.js (WzSolids bundle of @jscad/modeling 2.12.6 + WzModel) and inlines the same code in _worker.js.
// Usage: node scripts/build-model-core.mjs            (reuses the WzSolids bundle already in assets/model-core.js)
//        node scripts/build-model-core.mjs --bundle   (re-bundles WzSolids; needs `npm i @jscad/modeling@2.12.6 esbuild` in a scratch dir given by JSCAD_DIR)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const out = path.join(root, 'assets/model-core.js'), worker = path.join(root, '_worker.js');
const old = fs.readFileSync(out, 'utf8');
const header = old.slice(0, old.indexOf('*/') + 3);
let solids = old.slice(old.indexOf('var WzSolids='), old.indexOf('\nconst WzModel=')).trim();
if (process.argv.includes('--bundle')) {
  const dir = process.env.JSCAD_DIR || '/tmp/jb';
  fs.copyFileSync(path.join(root, 'scripts/model-core/solids-entry.js'), path.join(dir, 'entry.js'));
  execFileSync(path.join(dir, 'node_modules/.bin/esbuild'), ['entry.js', '--bundle', '--minify', '--format=iife', '--global-name=WzSolids', '--platform=neutral', '--main-fields=main', '--outfile=solids.js'], { cwd: dir, stdio: 'inherit' });
  solids = fs.readFileSync(path.join(dir, 'solids.js'), 'utf8').trim();
}
const model = fs.readFileSync(path.join(root, 'scripts/model-core/wzmodel.js'), 'utf8').trim();
const code = header + solids + '\n' + model;
fs.writeFileSync(out, code + '\n');
const w = fs.readFileSync(worker, 'utf8');
const start = w.indexOf('/* @jscad/modeling 2.12.6'), endMark = '\n})();', end = w.indexOf(endMark, w.indexOf('const WzModel=(()=>{', start)) + endMark.length;
if (start < 0 || end < endMark.length) throw Error('WzModel block not found in _worker.js');
fs.writeFileSync(worker, w.slice(0, start) + code + w.slice(end));
console.log('model-core.js', code.length, 'bytes; _worker.js updated');

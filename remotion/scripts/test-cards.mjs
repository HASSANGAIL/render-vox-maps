#!/usr/bin/env node
// Tests that need the map data: Node cannot import plain JSON modules, so they are bundled first, then run.
import {build} from 'esbuild';
import {spawnSync} from 'node:child_process';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const src = resolve(dirname(fileURLToPath(import.meta.url)), '../src/vox/__tests__');
const dir = mkdtempSync(join(tmpdir(), 'vtest-'));
const outs = ['cards', 'motion'].map((n) => ({n, out: join(dir, n + '.test.mjs')}));
for (const {n, out} of outs) await build({entryPoints: [join(src, n + '.bundled.ts')], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error', jsx: 'automatic', banner: {js: "import {createRequire as __cr} from 'node:module'; const require = __cr(import.meta.url);"}, define: {'import.meta.dirname': JSON.stringify(src)}});
process.exitCode = spawnSync(process.execPath, ['--test', ...outs.map((o) => o.out)], {stdio: 'inherit'}).status ?? 1;

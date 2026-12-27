#!/usr/bin/env node
// Tests that need the map data: Node cannot import plain JSON modules, so they are bundled first, then run.
import {build} from 'esbuild';
import {spawnSync} from 'node:child_process';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const src = resolve(dirname(fileURLToPath(import.meta.url)), '../src/vox/__tests__');
const out = join(mkdtempSync(join(tmpdir(), 'vtest-')), 'cards.test.mjs');
await build({entryPoints: [join(src, 'cards.bundled.ts')], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error', define: {'import.meta.dirname': JSON.stringify(src)}});
process.exitCode = spawnSync(process.execPath, ['--test', out], {stdio: 'inherit'}).status ?? 1;

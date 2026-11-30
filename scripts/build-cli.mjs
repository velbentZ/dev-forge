import { chmodSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { build } from 'esbuild';

const outDir = resolve(process.cwd(), 'dist-cli');
const outFile = resolve(outDir, 'devforge.mjs');

mkdirSync(outDir, { recursive: true });

await build({
  entryPoints: [resolve(process.cwd(), 'src/cli/index.ts')],
  outfile: outFile,
  bundle: true,
  platform: 'node',
  target: 'node18',
  format: 'esm',
  sourcemap: false,
  minify: false,
  banner: {
    js: '#!/usr/bin/env node',
  },
});

chmodSync(outFile, 0o755);
console.log(`Built DevForge CLI -> ${outFile}`);

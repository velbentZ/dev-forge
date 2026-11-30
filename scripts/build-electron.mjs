import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { build } from 'esbuild';

const outDir = resolve(process.cwd(), 'dist-electron');
mkdirSync(outDir, { recursive: true });

const shared = {
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'cjs',
  external: ['electron'],
  sourcemap: false,
  minify: false,
};

await Promise.all([
  build({
    ...shared,
    entryPoints: [resolve(process.cwd(), 'electron/main.ts')],
    outfile: resolve(outDir, 'main.cjs'),
  }),
  build({
    ...shared,
    entryPoints: [resolve(process.cwd(), 'electron/preload.ts')],
    outfile: resolve(outDir, 'preload.cjs'),
  }),
]);

console.log(`Built Electron main & preload -> ${outDir}`);

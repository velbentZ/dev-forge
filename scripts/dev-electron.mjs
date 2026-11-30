import { spawn } from 'node:child_process';
import { createServer } from 'vite';

// Build Electron main & preload first
await import('./build-electron.mjs');

const server = await createServer({
  server: { port: 5173, strictPort: false },
});
await server.listen();

const address = server.httpServer?.address();
const port = typeof address === 'object' && address ? address.port : 5173;
const devUrl = `http://localhost:${port}`;

console.log(`DevForge Vite dev server listening at ${devUrl}`);

const electronBin = (await import('electron')).default;
const child = spawn(String(electronBin), ['.'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    DEVFORGE_DEV_URL: devUrl,
  },
});

const shutdown = async () => {
  await server.close();
  process.exit(0);
};

child.on('exit', () => {
  void shutdown();
});
process.on('SIGINT', () => {
  child.kill('SIGINT');
});
process.on('SIGTERM', () => {
  child.kill('SIGTERM');
});

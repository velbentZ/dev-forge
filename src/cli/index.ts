import { webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { startMcpStdioServer } from './mcp/server';
import { runCli } from './runner';

// Ensure Web Crypto API is available on Node 18 where globalThis.crypto may be absent
if (!globalThis.crypto) {
  Object.defineProperty(globalThis, 'crypto', {
    value: webcrypto,
    configurable: true,
  });
}

async function readPipedStdin(): Promise<string | null> {
  if (process.stdin.isTTY) {
    return null;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk);
  }
  if (chunks.length === 0) return null;
  return Buffer.concat(chunks).toString('utf8');
}

const executablePath = fileURLToPath(import.meta.url);

const exitCode = await runCli(process.argv.slice(2), {
  stdout: (chunk) => process.stdout.write(chunk),
  stderr: (chunk) => process.stderr.write(chunk),
  readFile: (filePath) => readFileSync(filePath, 'utf8'),
  readStdin: readPipedStdin,
  startMcpServer: () => startMcpStdioServer(process.stdin, process.stdout),
  executablePath,
});

process.exitCode = exitCode;

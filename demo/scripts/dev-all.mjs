import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = path.resolve(__dirname, '..');
const children = [];

function startChild(label, command, args) {
  const child = spawn(command, args, {
    cwd: PROJECT_DIR,
    stdio: 'inherit',
    env: process.env,
  });
  child.on('exit', (code) => {
    if (code && code !== 0) {
      console.error(`[${label}] exited with code ${code}`);
    }
  });
  children.push(child);
  return child;
}

async function isPortAlive(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(1000) });
    return res.ok;
  } catch {
    return false;
  }
}

function shutdown() {
  for (const child of children) {
    try {
      child.kill('SIGTERM');
    } catch {
      // Ignore already exited child.
    }
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

const mcpUp = await isPortAlive('http://127.0.0.1:4747/health');
if (!mcpUp) {
  startChild('agentation-mcp', 'npx', ['-y', 'agentation-mcp', 'server']);
}

startChild('bridge', 'node', ['scripts/agentation-bridge.mjs']);
startChild('vite', 'npm', ['run', 'dev']);

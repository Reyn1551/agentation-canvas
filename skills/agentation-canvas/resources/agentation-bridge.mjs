import http from 'node:http';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = path.resolve(__dirname, '..');
const BRIDGE_PORT = Number(process.env.AGENTATION_BRIDGE_PORT || 4748);
const AGENTATION_URL = process.env.AGENTATION_URL || 'http://127.0.0.1:4747';
const DEBOUNCE_MS = Number(process.env.AGENTATION_DEBOUNCE_MS || 2000);
const AGY_TIMEOUT_MS = Number(process.env.AGENTATION_AGY_TIMEOUT_MS || 180000);
const LOG_FILE = path.join(PROJECT_DIR, '.agentation-bridge.log');

const LOOPBACK_ORIGIN_RE = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const IGNORED_WATCH_SEGMENTS = new Set(['node_modules', '.git', '.next', 'dist', 'build', '.turbo']);

const state = {
  status: 'idle',
  phase: 'idle',
  phaseDetail: 'Ready for Agentation comments',
  pendingCount: 0,
  activeTargets: [],
  activeFile: null,
  modifiedFiles: [],
  startedAt: null,
  elapsedMs: null,
  lastRunAt: null,
  lastSummary: null,
  lastPromptPreview: null,
  lastError: null,
};

const sseClients = new Set();
const bufferedAnnotations = new Map();
let explicitOutput = null;
let debounceTimer = null;
let running = false;
let rerunRequested = false;

function broadcastState() {
  if (sseClients.size === 0) return;
  const payload = `event: state\ndata: ${JSON.stringify(state)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch {
      sseClients.delete(res);
    }
  }
}

function updateState(patch) {
  Object.assign(state, patch);
  broadcastState();
}

function logLine(message) {
  const line = `[${new Date().toISOString()}] ${message}\n`;
  process.stdout.write(line);
  try {
    fs.appendFileSync(LOG_FILE, line, 'utf8');
  } catch {
    // Non-fatal if log file cannot be written.
  }
}

function setCorsHeaders(req, res) {
  const origin = req.headers.origin;
  if (origin && LOOPBACK_ORIGIN_RE.test(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  } else {
    res.setHeader('Access-Control-Allow-Origin', 'http://localhost:5173');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function sendJson(req, res, statusCode, payload) {
  setCorsHeaders(req, res);
  res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

async function fetchJson(url, options) {
  const res = await fetch(url, options);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${url}`);
  }
  return res.json();
}

function summarizeTarget(ann) {
  const filePart = ann.sourceFile ? ann.sourceFile.split(':')[0] : null;
  const reactPart = ann.reactComponents
    ? ann.reactComponents.split('>').slice(-2).map((s) => s.trim()).join(' > ')
    : null;
  const targetLabel = filePart || reactPart || ann.element || 'UI Component';
  return {
    id: ann.id,
    element: ann.element || 'element',
    targetLabel,
    sourceFile: ann.sourceFile || null,
    comment: ann.comment || '',
  };
}

function sanitizeSummary(raw) {
  if (!raw) return 'UI updates applied and verified with build.';
  return raw
    .replace(/\[([^\]]+)\]\(file:\/\/[^)]+\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim();
}

function formatAnnotationBlock(ann, index) {
  const lines = [
    `### Annotation ${index + 1} (id: ${ann.id})`,
    `- Comment: ${ann.comment || '(empty)'}`,
    `- Element: ${ann.element || 'unknown'}`,
    `- Path: ${ann.elementPath || ann.fullPath || 'unknown'}`,
  ];
  if (ann.sourceFile) lines.push(`- Source file: ${ann.sourceFile}`);
  if (ann.reactComponents) lines.push(`- React components: ${ann.reactComponents}`);
  if (ann.selectedText) lines.push(`- Selected text: ${JSON.stringify(ann.selectedText)}`);
  if (ann.nearbyText) lines.push(`- Nearby text: ${ann.nearbyText}`);
  if (ann.cssClasses) lines.push(`- CSS classes: ${ann.cssClasses}`);
  return lines.join('\n');
}

function buildPrompt(annotations, markdownOutput) {
  const items = annotations.map(formatAnnotationBlock).join('\n\n');
  const sections = [
    `You are updating the web application at ${PROJECT_DIR} in response to live UI feedback from Agentation.`,
    `Apply the requested UI/code changes directly to the relevant source files.`,
    `Preserve existing TypeScript types, component exports, and existing styling or design tokens unless an annotation explicitly asks to change them.`,
    `Do not start background servers or edit files outside ${PROJECT_DIR}.`,
    `After editing, reply with a concise 1-2 sentence plain-text summary in English of what was changed (without markdown links).`,
    '',
    items,
  ];
  if (markdownOutput) {
    sections.push('', 'Additional formatted feedback context:', markdownOutput);
  }
  return sections.join('\n');
}

function runCommandAsync(cmd, args, cwd, timeoutMs) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: process.env,
    });

    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill('SIGTERM');
      reject(new Error(`${cmd} timed out after ${Math.round(timeoutMs / 1000)}s`));
    }, timeoutMs);

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) {
        resolve({ stdout: stdout.trim(), stderr: stderr.trim() });
      } else {
        reject(new Error(`${cmd} exited with code ${code}: ${(stderr || stdout).trim()}`));
      }
    });
  });
}

function resolveWatchTargets() {
  const candidates = ['src', 'app', 'pages', 'components']
    .map((dir) => path.join(PROJECT_DIR, dir))
    .filter((full) => fs.existsSync(full));
  return candidates.length > 0 ? candidates : [PROJECT_DIR];
}

function watchProjectEdits() {
  const touched = new Set();
  const watchers = [];
  for (const dir of resolveWatchTargets()) {
    try {
      const watcher = fs.watch(dir, { recursive: true }, (_eventType, filename) => {
        if (!filename) return;
        const normalized = filename.replace(/\\/g, '/');
        if (normalized.split('/').some((seg) => IGNORED_WATCH_SEGMENTS.has(seg))) return;
        if (normalized.endsWith('~') || normalized.endsWith('.tmp') || normalized.endsWith('.log')) return;
        const rel = path.relative(PROJECT_DIR, path.join(dir, normalized)).replace(/\\/g, '/');
        touched.add(rel);
        updateState({
          activeFile: rel,
          modifiedFiles: Array.from(touched),
          phaseDetail: `Editing ${rel}...`,
        });
      });
      watchers.push(watcher);
    } catch {
      // Fallback gracefully if directory watching is unavailable.
    }
  }
  return () => {
    for (const watcher of watchers) {
      try {
        watcher.close();
      } catch {
        // Ignore close error.
      }
    }
  };
}

function detectVerifyCommand() {
  try {
    const pkgPath = path.join(PROJECT_DIR, 'package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    if (pkg.scripts?.build) return ['npm', ['run', 'build']];
    if (pkg.scripts?.typecheck) return ['npm', ['run', 'typecheck']];
  } catch {
    // Ignore missing package.json.
  }
  return null;
}

async function resolveOnAgentation(annotations, summary) {
  for (const ann of annotations) {
    if (!ann.id) continue;
    try {
      await fetchJson(`${AGENTATION_URL}/annotations/${encodeURIComponent(ann.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'resolved', resolvedBy: 'agent' }),
      });
      await fetchJson(`${AGENTATION_URL}/annotations/${encodeURIComponent(ann.id)}/thread`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'agent', content: summary }),
      });
    } catch (err) {
      logLine(`Warning: failed to resolve annotation ${ann.id}: ${err.message}`);
    }
  }
}

async function drainPendingAnnotations() {
  await new Promise((r) => setTimeout(r, 300));
  try {
    const data = await fetchJson(`${AGENTATION_URL}/pending`);
    if (Array.isArray(data.annotations) && data.annotations.length > 0) {
      return { annotations: data.annotations, fromServer: true };
    }
  } catch (err) {
    logLine(`Warning: could not fetch ${AGENTATION_URL}/pending: ${err.message}`);
  }
  return { annotations: Array.from(bufferedAnnotations.values()), fromServer: false };
}

async function processQueue() {
  if (running) {
    rerunRequested = true;
    return;
  }

  running = true;
  rerunRequested = false;

  const stopWatching = watchProjectEdits();
  const startedMs = Date.now();

  try {
    updateState({
      status: 'running',
      phase: 'reading',
      phaseDetail: 'Reading target elements and comments...',
      startedAt: startedMs,
      elapsedMs: null,
      activeFile: null,
      modifiedFiles: [],
      lastError: null,
    });

    const { annotations, fromServer } = await drainPendingAnnotations();
    const markdown = explicitOutput;
    explicitOutput = null;
    bufferedAnnotations.clear();

    if (annotations.length === 0) {
      updateState({
        status: 'idle',
        phase: 'idle',
        phaseDetail: 'Ready for Agentation comments',
        pendingCount: 0,
        activeTargets: [],
        startedAt: null,
      });
      return;
    }

    const targets = annotations.map(summarizeTarget);
    const preview = annotations.map((a) => a.comment).filter(Boolean).join(' | ');
    updateState({
      pendingCount: annotations.length,
      activeTargets: targets,
      lastPromptPreview: preview,
      phase: 'editing',
      phaseDetail: `Analyzing ${targets[0].targetLabel}...`,
    });

    logLine(`Running agy for ${annotations.length} annotation(s): ${preview}`);

    const prompt = buildPrompt(annotations, markdown);
    const { stdout } = await runCommandAsync(
      'agy',
      ['-p', prompt, '--mode', 'accept-edits', '--output-format', 'text'],
      PROJECT_DIR,
      AGY_TIMEOUT_MS
    );

    stopWatching();

    const verifyCmd = detectVerifyCommand();
    if (verifyCmd) {
      updateState({
        phase: 'building',
        phaseDetail: 'Verifying project build...',
      });
      await runCommandAsync(verifyCmd[0], verifyCmd[1], PROJECT_DIR, 120000);
    }

    const summary = sanitizeSummary(stdout);
    if (fromServer) {
      updateState({
        phase: 'resolving',
        phaseDetail: 'Resolving comments in Agentation...',
      });
      await resolveOnAgentation(annotations, summary);
    }

    const elapsedMs = Date.now() - startedMs;
    updateState({
      status: 'done',
      phase: 'done',
      elapsedMs,
      phaseDetail: state.modifiedFiles.length > 0
        ? `Updated ${state.modifiedFiles.join(', ')}`
        : 'Changes applied cleanly',
      pendingCount: 0,
      lastRunAt: new Date().toISOString(),
      lastSummary: summary,
    });
    logLine(`Completed (${Math.round(elapsedMs / 1000)}s): ${summary}`);
  } catch (err) {
    stopWatching();
    updateState({
      status: 'error',
      phase: 'error',
      elapsedMs: Date.now() - startedMs,
      phaseDetail: 'Failed to process comments',
      lastError: err.message,
      lastRunAt: new Date().toISOString(),
    });
    logLine(`Error processing annotations: ${err.message}`);
  } finally {
    stopWatching();
    running = false;
    if (rerunRequested) {
      scheduleRun(300);
    }
  }
}

function scheduleRun(delayMs) {
  if (debounceTimer) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  if (!running) {
    updateState({
      status: 'queued',
      phase: 'queued',
      phaseDetail: delayMs > 0
        ? 'Waiting for additional comments...'
        : 'Sending queue to Antigravity...',
    });
  }
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    void processQueue();
  }, delayMs);
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    setCorsHeaders(req, res);
    res.writeHead(204);
    res.end();
    return;
  }

  const reqUrl = new URL(req.url || '/', `http://127.0.0.1:${BRIDGE_PORT}`);

  if (req.method === 'GET' && reqUrl.pathname === '/health') {
    return sendJson(req, res, 200, { ok: true, port: BRIDGE_PORT });
  }

  if (req.method === 'GET' && reqUrl.pathname === '/status') {
    return sendJson(req, res, 200, state);
  }

  if (req.method === 'GET' && reqUrl.pathname === '/events') {
    setCorsHeaders(req, res);
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    });
    sseClients.add(res);
    res.write(`event: state\ndata: ${JSON.stringify(state)}\n\n`);
    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(heartbeat);
        sseClients.delete(res);
      }
    }, 25000);
    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(res);
    });
    return;
  }

  if (req.method === 'POST' && reqUrl.pathname === '/webhook') {
    try {
      const body = await readJsonBody(req);
      const event = body.event || 'unknown';

      if (event === 'annotation.delete' || event === 'annotations.clear') {
        return sendJson(req, res, 200, { ok: true, ignored: true, event });
      }

      if (event === 'annotation.add' || event === 'annotation.update') {
        if (body.annotation?.id) {
          bufferedAnnotations.set(body.annotation.id, body.annotation);
        }
        const targets = Array.from(bufferedAnnotations.values()).map(summarizeTarget);
        updateState({
          ...(running || targets.length === 0 ? {} : { activeTargets: targets }),
          pendingCount: Math.max(state.pendingCount, bufferedAnnotations.size),
        });
        logLine(`Received ${event}: "${body.annotation?.comment || ''}"`);
        scheduleRun(DEBOUNCE_MS);
        return sendJson(req, res, 202, { ok: true, queued: true, event });
      }

      if (event === 'submit') {
        if (Array.isArray(body.annotations)) {
          for (const ann of body.annotations) {
            if (ann?.id) bufferedAnnotations.set(ann.id, ann);
          }
        }
        if (typeof body.output === 'string' && body.output.trim()) {
          explicitOutput = body.output;
        }
        const targets = Array.from(bufferedAnnotations.values()).map(summarizeTarget);
        if (!running && targets.length > 0) {
          updateState({ activeTargets: targets });
        }
        logLine(`Received manual submit for ${body.annotations?.length ?? 0} annotation(s)`);
        scheduleRun(0);
        return sendJson(req, res, 202, { ok: true, queued: true, immediate: true, event });
      }

      return sendJson(req, res, 200, { ok: true, ignored: true, event });
    } catch (err) {
      return sendJson(req, res, 400, { ok: false, error: err.message });
    }
  }

  return sendJson(req, res, 404, { error: 'Not found' });
});

server.listen(BRIDGE_PORT, '127.0.0.1', () => {
  logLine(`Agentation-to-Antigravity bridge listening on http://127.0.0.1:${BRIDGE_PORT}`);
});

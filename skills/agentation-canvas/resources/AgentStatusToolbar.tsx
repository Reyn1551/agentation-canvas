'use client';

import { useEffect, useState } from 'react';

export interface ActiveTarget {
  id: string;
  element: string;
  targetLabel: string;
  sourceFile: string | null;
  comment: string;
}

export interface BridgeState {
  status: 'offline' | 'idle' | 'queued' | 'running' | 'done' | 'error';
  phase: 'offline' | 'idle' | 'queued' | 'reading' | 'editing' | 'building' | 'resolving' | 'done' | 'error';
  phaseDetail: string;
  pendingCount: number;
  activeTargets: ActiveTarget[];
  activeFile: string | null;
  modifiedFiles: string[];
  startedAt: number | null;
  elapsedMs: number | null;
  lastSummary: string | null;
  lastError: string | null;
}

interface AgentStatusToolbarProps {
  bridge: BridgeState;
  mcpConnected: boolean;
}

const STAGE_STEPS = [
  { key: 'edit', label: 'Edit Code' },
  { key: 'build', label: 'Verify Build' },
  { key: 'done', label: 'Done' },
] as const;

function getActiveStepIndex(phase: BridgeState['phase']): number {
  if (phase === 'reading' || phase === 'editing') return 0;
  if (phase === 'building' || phase === 'resolving') return 1;
  if (phase === 'done') return 2;
  return -1;
}

function getCompactHeading(bridge: BridgeState, elapsedSec: number): string {
  switch (bridge.status) {
    case 'offline':
      return 'Bridge Offline';
    case 'idle':
      return 'Antigravity Ready';
    case 'queued':
      return `Queued (${bridge.pendingCount || 1})`;
    case 'running':
      return `Fixing (${elapsedSec}s)`;
    case 'done':
      return bridge.elapsedMs ? `Done (${Math.max(1, Math.round(bridge.elapsedMs / 1000))}s)` : 'Done';
    case 'error':
      return 'Fix Failed';
  }
}

/** Floating bottom-left neutral status dock synced with the Agentation bridge. */
export function AgentStatusToolbar({ bridge, mcpConnected }: AgentStatusToolbarProps) {
  const [expanded, setExpanded] = useState(false);
  const [userPinned, setUserPinned] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const isRunning = bridge.status === 'running' || bridge.status === 'queued';

  useEffect(() => {
    if (!isRunning || !bridge.startedAt) return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [isRunning, bridge.startedAt]);

  useEffect(() => {
    if ((bridge.status === 'running' || bridge.status === 'error') && !userPinned) {
      setExpanded(true);
    }
    if (bridge.status === 'idle') {
      setUserPinned(false);
    }
  }, [bridge.status, userPinned]);

  const elapsedSec = bridge.startedAt
    ? Math.max(0, Math.floor((nowMs - bridge.startedAt) / 1000))
    : 0;

  const heading = getCompactHeading(bridge, elapsedSec);
  const activeStep = getActiveStepIndex(bridge.phase);
  const detailLine = bridge.activeFile
    ? `Editing ${bridge.activeFile}`
    : bridge.phaseDetail || 'Ready for comments';

  const handleToggle = () => {
    setUserPinned(true);
    setExpanded((prev) => !prev);
  };

  return (
    <div
      data-feedback-toolbar="true"
      className="fixed bottom-20 left-4 right-4 z-[99990] flex flex-col items-start gap-2 sm:bottom-5 sm:left-5 sm:right-auto sm:max-w-[calc(100vw-390px)]"
    >
      {expanded && (
        <div className="w-full max-w-[380px] rounded-2xl border border-white/10 bg-[#1c1c1c] p-3.5 text-xs text-neutral-200 shadow-[0_8px_28px_rgba(0,0,0,0.35)]">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-2.5">
            <div className="flex items-center gap-2">
              <svg viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5 text-neutral-400" aria-hidden="true">
                <path d="M2.5 4.5L6 8l-3.5 3.5M7.5 11.5h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span className="font-semibold text-white">Antigravity Agent</span>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-2 py-0.5 text-[10px] font-medium text-neutral-300">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  mcpConnected ? 'bg-[#22c55e]' : 'bg-amber-400'
                }`}
              />
              {mcpConnected ? 'MCP :4747 Active' : 'MCP Disconnected'}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-1.5">
            {STAGE_STEPS.map((step, index) => {
              const isCurrent = activeStep === index && bridge.status === 'running';
              const isDone = activeStep > index || (bridge.status === 'done' && index <= 2);
              return (
                <div
                  key={step.key}
                  className={`rounded-lg border px-2 py-1.5 text-center text-[11px] font-medium transition-colors ${
                    isCurrent
                      ? 'border-white/30 bg-white/[0.14] text-white'
                      : isDone
                        ? 'border-white/15 bg-white/[0.07] text-neutral-200'
                        : 'border-white/[0.07] bg-white/[0.02] text-neutral-500'
                  }`}
                >
                  {index + 1}. {step.label}
                </div>
              );
            })}
          </div>

          <div className="mt-3 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2">
            <div className="text-[10px] uppercase tracking-wider text-neutral-500">
              Current Activity
            </div>
            <div className="mt-0.5 font-medium text-neutral-100">{bridge.phaseDetail}</div>
          </div>

          {bridge.activeTargets.length > 0 && (
            <div className="mt-2.5 space-y-1.5">
              <div className="text-[10px] uppercase tracking-wider text-neutral-500">
                Active Targets ({bridge.activeTargets.length})
              </div>
              <div className="max-h-28 space-y-1.5 overflow-y-auto pr-1">
                {bridge.activeTargets.map((target) => (
                  <div
                    key={target.id}
                    className="rounded-lg border border-white/[0.08] bg-white/[0.04] px-2.5 py-1.5"
                  >
                    <div className="font-mono text-[11px] text-neutral-200">
                      {target.targetLabel}
                    </div>
                    {target.comment && (
                      <div className="mt-0.5 line-clamp-2 text-[11px] text-neutral-400">
                        "{target.comment}"
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {bridge.modifiedFiles.length > 0 && (
            <div className="mt-2.5">
              <div className="mb-1 text-[10px] uppercase tracking-wider text-neutral-500">
                Modified Files
              </div>
              <div className="flex flex-wrap gap-1.5">
                {bridge.modifiedFiles.map((file) => {
                  const isActive = bridge.status === 'running' && bridge.activeFile === file;
                  return (
                    <span
                      key={file}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] ${
                        isActive
                          ? 'border-white/25 bg-white/[0.12] text-white'
                          : 'border-white/10 bg-white/[0.05] text-neutral-300'
                      }`}
                    >
                      {file}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {bridge.status === 'done' && bridge.lastSummary && (
            <div className="mt-2.5 rounded-lg border border-white/10 bg-white/[0.05] px-2.5 py-2 text-[11px] text-neutral-200">
              {bridge.lastSummary}
            </div>
          )}

          {bridge.status === 'error' && bridge.lastError && (
            <div className="mt-2.5 rounded-lg border border-red-500/30 bg-red-950/40 px-2.5 py-2 text-[11px] text-red-200">
              {bridge.lastError}
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={handleToggle}
        className="flex h-11 max-w-full items-center gap-2.5 rounded-full border border-white/10 bg-[#1a1a1a] px-3.5 text-xs text-white shadow-[0_2px_8px_rgba(0,0,0,0.2),0_4px_16px_rgba(0,0,0,0.1)] transition-colors hover:border-white/20"
      >
        {bridge.status === 'running' ? (
          <svg viewBox="0 0 16 16" fill="none" className="h-4 w-4 shrink-0 animate-spin text-[#3c82f7]" aria-hidden="true">
            <circle cx="8" cy="8" r="6" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" />
            <path d="M14 8a6 6 0 0 0-6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        ) : bridge.status === 'error' ? (
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-red-400" />
        ) : (
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              bridge.status === 'queued'
                ? 'animate-pulse bg-amber-400'
                : bridge.status === 'offline'
                  ? 'bg-red-400'
                  : 'bg-[#22c55e]'
            }`}
          />
        )}

        <span className="shrink-0 font-semibold text-white">{heading}</span>
        <span className="h-3.5 w-px shrink-0 bg-white/10" />
        <span className="truncate text-neutral-400">{detailLine}</span>

        <svg
          viewBox="0 0 16 16"
          fill="none"
          className={`ml-0.5 h-3.5 w-3.5 shrink-0 text-neutral-400 transition-transform ${expanded ? 'rotate-180' : ''}`}
          aria-hidden="true"
        >
          <path d="M4 10l4-4 4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );
}

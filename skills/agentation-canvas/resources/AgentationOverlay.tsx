'use client';

import { useEffect, useState } from 'react';
import { Agentation } from 'agentation';
import { AgentStatusToolbar, type BridgeState } from './AgentStatusToolbar';

const AGENTATION_ENDPOINT = 'http://localhost:4747';
const BRIDGE_URL = 'http://localhost:4748';

const INITIAL_BRIDGE_STATE: BridgeState = {
  status: 'offline',
  phase: 'offline',
  phaseDetail: 'Waiting for bridge on :4748',
  pendingCount: 0,
  activeTargets: [],
  activeFile: null,
  modifiedFiles: [],
  startedAt: null,
  elapsedMs: null,
  lastSummary: null,
  lastError: null,
};

interface AgentationOverlayProps {
  appName?: string;
}

/** Dev-only overlay connecting Agentation, MCP health, and real-time SSE bridge updates. */
export function AgentationOverlay({ appName }: AgentationOverlayProps) {
  const [mcpSessionId, setMcpSessionId] = useState<string | null>(null);
  const [mcpHealthy, setMcpHealthy] = useState(false);
  const [bridge, setBridge] = useState<BridgeState>(INITIAL_BRIDGE_STATE);

  useEffect(() => {
    let active = true;

    const checkMcpHealth = async () => {
      if (document.visibilityState === 'hidden') return;
      try {
        const res = await fetch(`${AGENTATION_ENDPOINT}/health`);
        if (active) setMcpHealthy(res.ok);
      } catch {
        if (active) setMcpHealthy(false);
      }
    };

    void checkMcpHealth();
    const healthTimer = window.setInterval(() => void checkMcpHealth(), 15000);

    const source = new EventSource(`${BRIDGE_URL}/events`);
    source.addEventListener('state', (event) => {
      if (!active) return;
      try {
        setBridge(JSON.parse((event as MessageEvent).data) as BridgeState);
      } catch {
        // Ignore malformed event frame.
      }
    });
    source.onerror = () => {
      if (!active) return;
      setBridge((prev) => ({
        ...prev,
        status: 'offline',
        phase: 'offline',
        phaseDetail: 'Waiting for bridge on :4748',
      }));
    };

    return () => {
      active = false;
      window.clearInterval(healthTimer);
      source.close();
    };
  }, []);

  const handleManualSubmit = async (output: string) => {
    setBridge((prev) => ({
      ...prev,
      status: 'queued',
      phase: 'queued',
      phaseDetail: 'Sending queue to Antigravity...',
    }));
    try {
      await navigator.clipboard?.writeText(output);
    } catch {
      // Clipboard access is optional; webhook submission still runs.
    }
  };

  return (
    <>
      <AgentStatusToolbar bridge={bridge} mcpConnected={mcpHealthy || mcpSessionId !== null} />
      <Agentation
        endpoint={AGENTATION_ENDPOINT}
        webhookUrl={`${BRIDGE_URL}/webhook`}
        appName={appName}
        onSessionCreated={(id) => {
          setMcpSessionId(id);
          setMcpHealthy(true);
        }}
        onSubmit={handleManualSubmit}
      />
    </>
  );
}

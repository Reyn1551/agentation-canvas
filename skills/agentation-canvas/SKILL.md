---
name: agentation-canvas
description: "Use when user asks to enable Agentation, set up visual feedback canvas, add highlighted comments with auto-fix, or integrate agentation-mcp and the bottom status toolbar into a React, Vite, or Next.js project."
metadata:
  category: technique
  triggers: agentation, visual feedback, canvas comment, highlighted comment, auto-fix UI
---

# Agentation Canvas Setup

Set up visual feedback annotations in a React, Vite, or Next.js application with an automatic `agy` CLI bridge and a floating bottom-left status toolbar.

## When to Use

- The user asks to enable Agentation in a new or existing project.
- The user wants point-and-click UI comments in the browser that Antigravity fixes automatically.

## Setup Steps

1. **Inspect Project Structure**
   - Read `package.json` to detect the package manager (`npm`, `pnpm`, `bun`, or `yarn`) and framework (Vite/React vs Next.js App Router/Pages Router).
   - Check whether source files live in `src/`, `app/`, or `pages/`, and confirm React `>= 18.0.0`.

2. **Install `agentation`**
   - Install `agentation` as a dev dependency (`npm install -D agentation` or matching lockfile tool).

3. **Add the Local Auto-Fix Bridge**
   - Copy [agentation-bridge.mjs](resources/agentation-bridge.mjs) to `scripts/agentation-bridge.mjs`.
   - Add `"bridge": "node scripts/agentation-bridge.mjs"` to `package.json`.
   - Add `.agentation-bridge.log` to `.gitignore` if not already ignored.

4. **Add the Bottom Status Toolbar & Overlay**
   - Copy [AgentStatusToolbar.tsx](resources/AgentStatusToolbar.tsx) and [AgentationOverlay.tsx](resources/AgentationOverlay.tsx) into `src/components/` (or `components/` when `src/` is absent).
   - Verify Tailwind CSS is configured, or adapt utility classes if the project uses CSS modules or plain CSS.

5. **Mount in Root Component / Layout (Dev Only)**
   - **Vite / React (`src/App.tsx`)**: Render `{import.meta.env.DEV && <AgentationOverlay appName="..." />}`.
   - **Next.js App Router (`app/layout.tsx`)**: Render `{process.env.NODE_ENV === 'development' && <AgentationOverlay appName="..." />}` inside `<body>`.

6. **Verify Build & Start Services**
   - Confirm `"agentation"` (`npx -y agentation-mcp server`) is registered in `mcp_config.json`.
   - Run the project build/typecheck (`npm run build` or `npx tsc --noEmit`) to confirm zero errors.
   - Start all three development services:
     1. `npx -y agentation-mcp server` (port `4747`)
     2. `npm run bridge` (port `4748`, SSE + webhook)
     3. App dev server (e.g. `npm run dev`)

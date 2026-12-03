# agentation-canvas

Visual UI feedback setup for Antigravity, combining [Agentation](https://agentation.com) point-and-click browser annotations with a local auto-fix bridge (`agy` CLI) and a floating bottom status toolbar.

## What Is Included

- `skills/agentation-canvas/`: Reusable Antigravity skill and templates (`agentation-bridge.mjs`, `AgentStatusToolbar.tsx`, and `AgentationOverlay.tsx`) for React, Vite, and Next.js projects.
- `demo/`: PulseBoard demo app built with React 19, Vite, Tailwind CSS v4, and Agentation.

## Install the Skill

Install directly into Antigravity with the `skills` CLI:

```bash
npx skills add Reyn1551/agentation-canvas --skill agentation-canvas -a antigravity
```

Make sure `agentation` is also registered in your Antigravity `mcp_config.json`:

```json
{
  "mcpServers": {
    "agentation": {
      "command": "npx",
      "args": ["-y", "agentation-mcp", "server"]
    }
  }
}
```

Once installed, open any React, Vite, or Next.js project in Antigravity and prompt: `"Enable agentation canvas in this project"`.

## Run the Demo App

Requires Node.js 20+ and the `agy` CLI authenticated on your machine.

```bash
cd demo
npm ci
npm run dev:all
```

`npm run dev:all` starts three local processes:

1. `agentation-mcp server` on `http://localhost:4747` (annotation storage and MCP sync)
2. `scripts/agentation-bridge.mjs` on `http://localhost:4748` (webhook receiver, SSE status stream, and `agy` runner)
3. Vite dev server on `http://localhost:5173`

## How the Auto-Fix Loop Works

1. Open `http://localhost:5173/` and click the floating Agentation button in the bottom-right corner.
2. Click any element or drag across an area, write your change request, and click **Add**.
3. Agentation posts the event to `http://localhost:4748/webhook`. After a 2-second batch window (or immediately when clicking **Send**), the bridge runs `agy -p ... --mode accept-edits` against the project.
4. While `agy` edits source files, the bridge watches file changes and pushes live stage updates (`Edit Code`, `Verify Build`, `Done`) over Server-Sent Events (`/events`) to the bottom-left status toolbar.
5. After `npm run build` passes, the bridge marks the annotations resolved on `:4747` and Vite HMR updates the page.

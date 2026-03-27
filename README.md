# Graph Map

A collaborative knowledge graph tool for building and exploring concept maps during AI conversations.

Claude Code and you co-edit a force-directed graph through chat and browser, with JSON files as the source of truth.

## Setup

```bash
npm install
npm run build
```

## Usage

### As an MCP server (for Claude Code)

```bash
claude mcp add graph-map node /path/to/graph-map/dist/src/server.js -- --graphs-dir ~/graphs/
```

Then in Claude Code:

> "Create a new graph called 'my research'"
> "Add a node 'Hypothesis A' as a thesis"
> "Connect 'hypothesis-a' to 'experiment-1' as supports"

### Standalone (browser only)

```bash
node dist/src/server.js --graphs-dir ~/graphs/ --port 4800
```

Open `http://localhost:4800` in your browser.

### Options

- `--graphs-dir <path>` — where graph JSON files live (default: `~/graphs/`)
- `--port <number>` — HTTP port (default: `4800`)

## Browser Controls

- **Drag** nodes to rearrange
- **Hover** for descriptions
- **Double-click** canvas to add a node
- **Click** node → click node to connect
- **Right-click** node/edge to edit or delete
- **Physics panel** (top-right) to tune force simulation
- **Scroll** to zoom, drag canvas to pan

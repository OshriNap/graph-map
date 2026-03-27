# Graph Map — Design Spec

A collaborative knowledge graph tool for building and exploring concept maps during AI conversations. Claude Code and the user co-edit a force-directed graph through chat and browser, with JSON files as the source of truth.

## Architecture

Four components connected linearly:

1. **Claude Code** — chat interface where the user and Claude discuss ideas. Claude proposes graph edits in plain text; the user approves; Claude calls MCP tools.
2. **MCP Server** (Node.js) — a single process that communicates with Claude Code via MCP over stdio, AND runs an Express HTTP server on a configurable port (default 4800) for the browser API and static UI.
3. **JSON Files** (`--graphs-dir`, defaults to `~/graphs/`) — one `.json` file per graph. Single source of truth. Intended to live in a private git repo for cross-machine access.
4. **Browser UI** — D3 force-directed graph visualization with full editing. Polls `GET /api/graph` every ~1 second. Edits POST back to the server. Registered on Caddy at a configurable path (e.g., `/graphmap`).

## Data Model

Each graph is a single JSON file:

```json
{
  "name": "Graph Name",
  "description": "What this graph is about",
  "nodeCategories": {
    "key": { "label": "Display Name", "color": "#hex" }
  },
  "edgeCategories": {
    "key": { "label": "Display Name", "color": "#hex" }
  },
  "nodes": [
    {
      "id": "slug-id",
      "label": "Human-readable label",
      "category": "key-from-nodeCategories",
      "description": "Longer explanation shown on hover",
      "size": 24
    }
  ],
  "edges": [
    {
      "id": "e-source-target",
      "source": "node-id",
      "target": "node-id",
      "category": "key-from-edgeCategories",
      "label": "specific relationship description"
    }
  ]
}
```

- Node IDs are auto-generated slugs from the label (e.g., "Two-currency tradeoff" → "two-currency-tradeoff"). Collisions get a numeric suffix.
- Edge IDs are auto-generated as `e-{source}-{target}`. Collisions get a numeric suffix.
- `size` is optional, defaults to 24.
- `nodeCategories` and `edgeCategories` are defined per-graph. New graphs get a set of defaults (general, question, insight, example, formalism + related, supports, builds-on, contradicts, inspires, alternative).

## MCP Tools

### Graph Management

- **`load_graph(name: string)`** — Load a graph file by name (without .json extension). Returns the full graph object. Sets it as the active graph for subsequent tool calls.
- **`create_graph(name: string, description?: string)`** — Create a new graph with default categories. Returns the new graph object.
- **`list_graphs()`** — List all available graph files (name + description for each).

### Node Operations

- **`add_node(label: string, category: string, description?: string, size?: number)`** — Add a node. Auto-generates ID from label. Returns the created node.
- **`update_node(id: string, label?: string, category?: string, description?: string, size?: number)`** — Update any fields on an existing node.
- **`remove_node(id: string)`** — Remove a node and all edges connected to it.

### Edge Operations

- **`connect(source: string, target: string, category: string, label?: string)`** — Create an edge between two nodes. Returns the created edge.
- **`disconnect(source: string, target: string)`** — Remove the edge between two specific nodes.
- **`remove_edge(id: string)`** — Remove an edge by its ID.

### Category Operations

- **`add_node_category(key: string, label: string, color: string)`** — Add a new node category to the active graph.
- **`add_edge_category(key: string, label: string, color: string)`** — Add a new edge category to the active graph.

### Context

- **`get_graph()`** — Returns the full active graph (all nodes, edges, categories). Used by Claude to reason about the graph's current state.

All mutating tools write the updated graph to the JSON file immediately after the operation.

## HTTP API

Served by the MCP server on its port. Used by the browser UI.

- **`GET /api/graph`** — Returns the active graph JSON. Browser polls this.
- **`POST /api/graph/nodes`** — Add a node. Body: `{ label, category, description?, size? }`.
- **`PUT /api/graph/nodes/:id`** — Update a node.
- **`DELETE /api/graph/nodes/:id`** — Remove a node and its edges.
- **`POST /api/graph/edges`** — Add an edge. Body: `{ source, target, category, label? }`.
- **`DELETE /api/graph/edges/:id`** — Remove an edge.
- **`POST /api/graph/categories/nodes`** — Add a node category.
- **`POST /api/graph/categories/edges`** — Add an edge category.
- **`GET /api/graphs`** — List all graphs.
- **`POST /api/graphs/load`** — Load a graph by name. Body: `{ name }`.
- **`POST /api/graphs`** — Create a new graph. Body: `{ name, description? }`.

All mutations write to the JSON file immediately.

## Browser UI

Single HTML page with D3.js (loaded from CDN), no build step.

### Viewing

- D3 force-directed layout with zoom and pan.
- Nodes: circles colored by category, sized by the `size` field, label text inside/beside.
- Edges: lines between nodes, color from edge category.
- Hover a node: tooltip with description, connected edges highlighted.
- Legend: node categories shown with colored dots.
- Dark mode by default (matching the user's example aesthetic).

### Editing

- **Add node:** Double-click empty canvas. A small inline form appears: label, category dropdown, description textarea.
- **Connect nodes:** Click a node to select it (visual highlight), click another node to open a connection form: edge category dropdown, optional label.
- **Edit node/edge:** Right-click → context menu with "Edit" and "Delete". Edit opens an inline form.
- **Delete:** Right-click → "Delete", or select + Delete key.
- **Add categories:** A small "+" button in the legend opens a form for new node categories. Edge categories managed through an edge's edit form or a settings panel.

### Physics Controls

Collapsible panel (top-right or bottom-right) with sliders:

- **Charge strength** — range: -1000 to 0, default: -400. How strongly nodes repel.
- **Link distance** — range: 30 to 300, default: 100. Preferred edge length.
- **Link strength** — range: 0 to 1, default: 0.3. How rigid edges are.
- **Center gravity** — range: 0 to 0.2, default: 0.04. Pull toward center.
- **Collision radius padding** — range: 0 to 30, default: 8. Extra space around nodes.

Changes apply immediately to the live simulation. A "Reset" button restores defaults.

### Sync

- Browser polls `GET /api/graph` every ~1 second.
- On receiving updated data, the UI merges changes: new nodes appear, removed nodes disappear, updated fields reflect. Positions of existing nodes are preserved (not reset by incoming data).
- Browser edits go through the HTTP API, which writes to the JSON file, which the next poll picks up.

## Project Structure

```
graph-map/
├── src/
│   ├── server.ts          # MCP server + HTTP API + static file serving
│   ├── graph.ts            # Graph data operations (load, save, mutate)
│   └── tools.ts            # MCP tool definitions
├── ui/
│   └── index.html          # Browser UI (D3, vanilla JS, self-contained)
├── examples/
│   └── observer-dependent-resource-extraction.json
├── package.json
├── tsconfig.json
└── README.md
```

## Tech Stack

- **Runtime:** Node.js
- **MCP:** @modelcontextprotocol/sdk
- **HTTP:** Express (for the browser API, served alongside MCP)
- **Browser:** Vanilla HTML + JS + D3.js (from CDN)
- **Build:** TypeScript compiled with tsc, no bundler needed

## Configuration

The MCP server accepts:

- `--graphs-dir <path>` — where graph JSON files live. Default: `~/graphs/`.
- `--port <number>` — HTTP port for browser UI and API. Default: 4800.

Claude Code registration:

```bash
claude mcp add graph-map node /path/to/graph-map/dist/server.js -- --graphs-dir ~/graphs/
```

## Default Categories

New graphs are created with these defaults (users can add more):

**Node categories:**
- `general` — General (color: #888780)
- `thesis` — Core thesis (color: #7F77DD)
- `insight` — Insight (color: #BA7517)
- `question` — Open question (color: #378ADD)
- `example` — Example (color: #1D9E75)
- `formalism` — Formalism (color: #D85A30)
- `prior` — Prior work (color: #D4537E)

**Edge categories:**
- `related` — Related (color: #888780)
- `supports` — Supports (color: #4CAF50)
- `builds-on` — Builds on (color: #2196F3)
- `contradicts` — Contradicts (color: #F44336)
- `inspires` — Inspires (color: #FF9800)
- `alternative` — Alternative (color: #9C27B0)

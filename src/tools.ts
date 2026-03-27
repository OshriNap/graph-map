import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  Graph, createGraph, addNode, updateNode, removeNode,
  addEdge, removeEdge, removeEdgeBetween,
  saveGraph, loadGraph, listGraphs,
} from './graph.js';

export function registerTools(server: McpServer, getState: () => { graphsDir: string; active: Graph | null }, setState: (g: Graph | null) => void) {

  function requireActive(): Graph {
    const g = getState().active;
    if (!g) throw new Error('No graph loaded. Use load_graph or create_graph first.');
    return g;
  }

  function saveActive(): void {
    const { graphsDir, active } = getState();
    if (active) saveGraph(graphsDir, active);
  }

  // --- Graph Management ---

  server.tool('list_graphs', 'List all available graph files', {}, async () => {
    const list = listGraphs(getState().graphsDir);
    return { content: [{ type: 'text', text: JSON.stringify(list, null, 2) }] };
  });

  server.tool('create_graph', 'Create a new graph with default categories',
    { name: z.string(), description: z.string().optional() },
    async ({ name, description }) => {
      const graph = createGraph(name, description);
      saveGraph(getState().graphsDir, graph);
      setState(graph);
      return { content: [{ type: 'text', text: JSON.stringify(graph, null, 2) }] };
    }
  );

  server.tool('load_graph', 'Load a graph by name. Sets it as active.',
    { name: z.string() },
    async ({ name }) => {
      const graph = loadGraph(getState().graphsDir, name);
      setState(graph);
      return { content: [{ type: 'text', text: JSON.stringify(graph, null, 2) }] };
    }
  );

  server.tool('get_graph', 'Return the full active graph', {}, async () => {
    const graph = requireActive();
    return { content: [{ type: 'text', text: JSON.stringify(graph, null, 2) }] };
  });

  // --- Node Operations ---

  server.tool('add_node', 'Add a node to the active graph',
    { label: z.string(), category: z.string(), description: z.string().optional(), size: z.number().optional() },
    async ({ label, category, description, size }) => {
      const graph = requireActive();
      const node = addNode(graph, label, category, description, size);
      saveActive();
      return { content: [{ type: 'text', text: JSON.stringify(node, null, 2) }] };
    }
  );

  server.tool('update_node', 'Update a node in the active graph',
    { id: z.string(), label: z.string().optional(), category: z.string().optional(), description: z.string().optional(), size: z.number().optional() },
    async ({ id, label, category, description, size }) => {
      const graph = requireActive();
      const node = updateNode(graph, id, { label, category, description, size });
      saveActive();
      return { content: [{ type: 'text', text: JSON.stringify(node, null, 2) }] };
    }
  );

  server.tool('remove_node', 'Remove a node and all its edges',
    { id: z.string() },
    async ({ id }) => {
      const graph = requireActive();
      removeNode(graph, id);
      saveActive();
      return { content: [{ type: 'text', text: `Removed node "${id}" and its edges.` }] };
    }
  );

  // --- Edge Operations ---

  server.tool('connect', 'Create an edge between two nodes',
    { source: z.string(), target: z.string(), category: z.string(), label: z.string().optional() },
    async ({ source, target, category, label }) => {
      const graph = requireActive();
      const edge = addEdge(graph, source, target, category, label);
      saveActive();
      return { content: [{ type: 'text', text: JSON.stringify(edge, null, 2) }] };
    }
  );

  server.tool('disconnect', 'Remove the edge between two nodes',
    { source: z.string(), target: z.string() },
    async ({ source, target }) => {
      const graph = requireActive();
      removeEdgeBetween(graph, source, target);
      saveActive();
      return { content: [{ type: 'text', text: `Removed edge from "${source}" to "${target}".` }] };
    }
  );

  server.tool('remove_edge', 'Remove an edge by ID',
    { id: z.string() },
    async ({ id }) => {
      const graph = requireActive();
      removeEdge(graph, id);
      saveActive();
      return { content: [{ type: 'text', text: `Removed edge "${id}".` }] };
    }
  );

  // --- Category Operations ---

  server.tool('add_node_category', 'Add a node category to the active graph',
    { key: z.string(), label: z.string(), color: z.string() },
    async ({ key, label, color }) => {
      const graph = requireActive();
      graph.nodeCategories[key] = { label, color };
      saveActive();
      return { content: [{ type: 'text', text: `Added node category "${key}".` }] };
    }
  );

  server.tool('add_edge_category', 'Add an edge category to the active graph',
    { key: z.string(), label: z.string(), color: z.string() },
    async ({ key, label, color }) => {
      const graph = requireActive();
      graph.edgeCategories[key] = { label, color };
      saveActive();
      return { content: [{ type: 'text', text: `Added edge category "${key}".` }] };
    }
  );
}

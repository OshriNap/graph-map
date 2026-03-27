import { Router, json } from 'express';
import {
  Graph, createGraph, addNode, updateNode, removeNode,
  addEdge, removeEdge, removeEdgeBetween,
  saveGraph, loadGraph, listGraphs,
} from './graph.js';

export function createApiRouter(getState: () => { graphsDir: string; active: Graph | null }, setState: (g: Graph | null) => void): Router {
  const router = Router();
  router.use(json());

  function requireActive(): Graph {
    const g = getState().active;
    if (!g) throw new Error('No graph loaded');
    return g;
  }

  function saveActive(): void {
    const { graphsDir, active } = getState();
    if (active) saveGraph(graphsDir, active);
  }

  // --- Graph-level ---
  router.get('/api/graph', (req, res) => {
    const g = getState().active;
    if (!g) return res.status(404).json({ error: 'No graph loaded' });
    res.json(g);
  });

  router.get('/api/graphs', (req, res) => {
    res.json(listGraphs(getState().graphsDir));
  });

  router.post('/api/graphs', (req, res) => {
    const { name, description } = req.body;
    const graph = createGraph(name, description);
    saveGraph(getState().graphsDir, graph);
    setState(graph);
    res.status(201).json(graph);
  });

  router.post('/api/graphs/load', (req, res) => {
    const { name } = req.body;
    const graph = loadGraph(getState().graphsDir, name);
    setState(graph);
    res.json(graph);
  });

  // --- Nodes ---
  router.post('/api/graph/nodes', (req, res) => {
    const graph = requireActive();
    const { label, category, description, size } = req.body;
    const node = addNode(graph, label, category, description, size);
    saveActive();
    res.status(201).json(node);
  });

  router.put('/api/graph/nodes/:id', (req, res) => {
    const graph = requireActive();
    const { label, category, description, size } = req.body;
    const node = updateNode(graph, req.params.id, { label, category, description, size });
    saveActive();
    res.json(node);
  });

  router.delete('/api/graph/nodes/:id', (req, res) => {
    const graph = requireActive();
    removeNode(graph, req.params.id);
    saveActive();
    res.status(204).end();
  });

  // --- Edges ---
  router.post('/api/graph/edges', (req, res) => {
    const graph = requireActive();
    const { source, target, category, label } = req.body;
    const edge = addEdge(graph, source, target, category, label);
    saveActive();
    res.status(201).json(edge);
  });

  router.delete('/api/graph/edges/:id', (req, res) => {
    const graph = requireActive();
    removeEdge(graph, req.params.id);
    saveActive();
    res.status(204).end();
  });

  // --- Categories ---
  router.post('/api/graph/categories/nodes', (req, res) => {
    const graph = requireActive();
    const { key, label, color } = req.body;
    graph.nodeCategories[key] = { label, color };
    saveActive();
    res.status(201).json({ key, label, color });
  });

  router.post('/api/graph/categories/edges', (req, res) => {
    const graph = requireActive();
    const { key, label, color } = req.body;
    graph.edgeCategories[key] = { label, color };
    saveActive();
    res.status(201).json({ key, label, color });
  });

  // Error handler
  router.use(((err: Error, req: any, res: any, next: any) => {
    res.status(400).json({ error: err.message });
  }) as any);

  return router;
}

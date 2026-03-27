import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface NodeCategory {
  label: string;
  color: string;
}

export interface EdgeCategory {
  label: string;
  color: string;
}

export interface GraphNode {
  id: string;
  label: string;
  category: string;
  description: string;
  size: number;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  category: string;
  label: string;
}

export interface Graph {
  name: string;
  description: string;
  nodeCategories: Record<string, NodeCategory>;
  edgeCategories: Record<string, EdgeCategory>;
  nodes: GraphNode[];
  edges: GraphEdge[];
}

// ─── Part 1: slugify ──────────────────────────────────────────────────────────

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// ─── Part 2: uniqueNodeId + uniqueEdgeId ─────────────────────────────────────

export function uniqueNodeId(label: string, existingNodes: GraphNode[]): string {
  const base = slugify(label);
  const ids = new Set(existingNodes.map(n => n.id));
  if (!ids.has(base)) return base;
  let i = 2;
  while (ids.has(`${base}-${i}`)) i++;
  return `${base}-${i}`;
}

export function uniqueEdgeId(source: string, target: string, existingEdges: GraphEdge[]): string {
  const base = `e-${source}-${target}`;
  const ids = new Set(existingEdges.map(e => e.id));
  if (!ids.has(base)) return base;
  let i = 2;
  while (ids.has(`${base}-${i}`)) i++;
  return `${base}-${i}`;
}

// ─── Part 3: Default categories + createGraph ────────────────────────────────

export const DEFAULT_NODE_CATEGORIES: Record<string, NodeCategory> = {
  general: { label: 'General', color: '#888780' },
  thesis: { label: 'Core thesis', color: '#7F77DD' },
  insight: { label: 'Insight', color: '#BA7517' },
  question: { label: 'Open question', color: '#378ADD' },
  example: { label: 'Example', color: '#1D9E75' },
  formalism: { label: 'Formalism', color: '#D85A30' },
  prior: { label: 'Prior work', color: '#D4537E' },
};

export const DEFAULT_EDGE_CATEGORIES: Record<string, EdgeCategory> = {
  related: { label: 'Related', color: '#888780' },
  supports: { label: 'Supports', color: '#4CAF50' },
  'builds-on': { label: 'Builds on', color: '#2196F3' },
  contradicts: { label: 'Contradicts', color: '#F44336' },
  inspires: { label: 'Inspires', color: '#FF9800' },
  alternative: { label: 'Alternative', color: '#9C27B0' },
};

export function createGraph(name: string, description?: string): Graph {
  return {
    name,
    description: description ?? '',
    nodeCategories: { ...DEFAULT_NODE_CATEGORIES },
    edgeCategories: { ...DEFAULT_EDGE_CATEGORIES },
    nodes: [],
    edges: [],
  };
}

// ─── Part 4: Mutation functions ───────────────────────────────────────────────

export function addNode(
  graph: Graph,
  label: string,
  category: string,
  description = '',
  size = 24,
): GraphNode {
  const id = uniqueNodeId(label, graph.nodes);
  const node: GraphNode = { id, label, category, description, size };
  graph.nodes.push(node);
  return node;
}

export function updateNode(
  graph: Graph,
  id: string,
  updates: Partial<Pick<GraphNode, 'label' | 'category' | 'description' | 'size'>>,
): void {
  const node = graph.nodes.find(n => n.id === id);
  if (!node) throw new Error(`Node "${id}" not found`);
  if (updates.label !== undefined) node.label = updates.label;
  if (updates.category !== undefined) node.category = updates.category;
  if (updates.description !== undefined) node.description = updates.description;
  if (updates.size !== undefined) node.size = updates.size;
}

export function removeNode(graph: Graph, id: string): void {
  const idx = graph.nodes.findIndex(n => n.id === id);
  if (idx === -1) throw new Error(`Node "${id}" not found`);
  graph.nodes.splice(idx, 1);
  graph.edges = graph.edges.filter(e => e.source !== id && e.target !== id);
}

export function addEdge(
  graph: Graph,
  source: string,
  target: string,
  category: string,
  label = '',
): GraphEdge {
  if (!graph.nodes.find(n => n.id === source)) {
    throw new Error(`Node "${source}" not found`);
  }
  if (!graph.nodes.find(n => n.id === target)) {
    throw new Error(`Node "${target}" not found`);
  }
  const id = uniqueEdgeId(source, target, graph.edges);
  const edge: GraphEdge = { id, source, target, category, label };
  graph.edges.push(edge);
  return edge;
}

export function removeEdge(graph: Graph, id: string): void {
  const idx = graph.edges.findIndex(e => e.id === id);
  if (idx === -1) throw new Error(`Edge "${id}" not found`);
  graph.edges.splice(idx, 1);
}

export function removeEdgeBetween(graph: Graph, source: string, target: string): void {
  const idx = graph.edges.findIndex(e => e.source === source && e.target === target);
  if (idx === -1) throw new Error(`Edge between "${source}" and "${target}" not found`);
  graph.edges.splice(idx, 1);
}

// ─── Part 5: File I/O ─────────────────────────────────────────────────────────

function graphFileName(name: string): string {
  return slugify(name) + '.json';
}

export function saveGraph(graphsDir: string, graph: Graph): void {
  if (!existsSync(graphsDir)) mkdirSync(graphsDir, { recursive: true });
  writeFileSync(join(graphsDir, graphFileName(graph.name)), JSON.stringify(graph, null, 2), 'utf-8');
}

export function loadGraph(graphsDir: string, name: string): Graph {
  const filePath = join(graphsDir, graphFileName(name));
  if (!existsSync(filePath)) throw new Error(`Graph "${name}" not found at ${filePath}`);
  return JSON.parse(readFileSync(filePath, 'utf-8')) as Graph;
}

export function listGraphs(graphsDir: string): Array<{ name: string; description: string }> {
  if (!existsSync(graphsDir)) return [];
  return readdirSync(graphsDir)
    .filter(f => f.endsWith('.json'))
    .map(f => {
      const data = JSON.parse(readFileSync(join(graphsDir, f), 'utf-8')) as Graph;
      return { name: data.name, description: data.description };
    });
}

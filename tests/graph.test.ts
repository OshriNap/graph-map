import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  slugify,
  uniqueNodeId,
  uniqueEdgeId,
  createGraph,
  addNode,
  updateNode,
  removeNode,
  addEdge,
  removeEdge,
  removeEdgeBetween,
  saveGraph,
  loadGraph,
  listGraphs,
  DEFAULT_NODE_CATEGORIES,
  DEFAULT_EDGE_CATEGORIES,
} from '../src/graph.js';

// ─── Part 1: slugify ───────────────────────────────────────────────────────────

describe('slugify', () => {
  it("converts 'Two-currency tradeoff'", () => {
    assert.equal(slugify('Two-currency tradeoff'), 'two-currency-tradeoff');
  });

  it("converts 'Hello World'", () => {
    assert.equal(slugify('Hello World'), 'hello-world');
  });

  it("converts 'U = U(T, O)'", () => {
    assert.equal(slugify('U = U(T, O)'), 'u-u-t-o');
  });

  it("converts 'X -> T -> A'", () => {
    assert.equal(slugify('X -> T -> A'), 'x-t-a');
  });

  it("trims surrounding spaces '  hello  '", () => {
    assert.equal(slugify('  hello  '), 'hello');
  });
});

// ─── Part 2: uniqueNodeId + uniqueEdgeId ──────────────────────────────────────

describe('uniqueNodeId', () => {
  it('returns base slug when no collision', () => {
    assert.equal(uniqueNodeId('Hello World', []), 'hello-world');
  });

  it('appends -2 on first collision', () => {
    const existing = [{ id: 'hello-world', label: 'Hello World', category: 'general', description: '', size: 24 }];
    assert.equal(uniqueNodeId('Hello World', existing), 'hello-world-2');
  });

  it('increments past -2 when multiple collisions', () => {
    const existing = [
      { id: 'hello-world', label: 'Hello World', category: 'general', description: '', size: 24 },
      { id: 'hello-world-2', label: 'Hello World', category: 'general', description: '', size: 24 },
    ];
    assert.equal(uniqueNodeId('Hello World', existing), 'hello-world-3');
  });
});

describe('uniqueEdgeId', () => {
  it('returns base when no collision', () => {
    assert.equal(uniqueEdgeId('a', 'b', []), 'e-a-b');
  });

  it('appends -2 on first collision', () => {
    const existing = [{ id: 'e-a-b', source: 'a', target: 'b', category: 'related', label: '' }];
    assert.equal(uniqueEdgeId('a', 'b', existing), 'e-a-b-2');
  });

  it('increments past -2 when multiple collisions', () => {
    const existing = [
      { id: 'e-a-b', source: 'a', target: 'b', category: 'related', label: '' },
      { id: 'e-a-b-2', source: 'a', target: 'b', category: 'related', label: '' },
    ];
    assert.equal(uniqueEdgeId('a', 'b', existing), 'e-a-b-3');
  });
});

// ─── Part 3: Default categories + createGraph ─────────────────────────────────

describe('DEFAULT_NODE_CATEGORIES', () => {
  it('has 7 entries', () => {
    assert.equal(Object.keys(DEFAULT_NODE_CATEGORIES).length, 7);
  });

  it('has thesis category with correct color', () => {
    assert.equal(DEFAULT_NODE_CATEGORIES.thesis.color, '#7F77DD');
  });
});

describe('DEFAULT_EDGE_CATEGORIES', () => {
  it('has 6 entries', () => {
    assert.equal(Object.keys(DEFAULT_EDGE_CATEGORIES).length, 6);
  });

  it('has supports category with correct color', () => {
    assert.equal(DEFAULT_EDGE_CATEGORIES.supports.color, '#4CAF50');
  });
});

describe('createGraph', () => {
  it('creates a graph with name and empty nodes/edges', () => {
    const g = createGraph('My Graph');
    assert.equal(g.name, 'My Graph');
    assert.equal(g.description, '');
    assert.deepEqual(g.nodes, []);
    assert.deepEqual(g.edges, []);
  });

  it('uses provided description', () => {
    const g = createGraph('Test', 'A description');
    assert.equal(g.description, 'A description');
  });

  it('includes default node categories', () => {
    const g = createGraph('Test');
    assert.ok(g.nodeCategories.general);
    assert.ok(g.nodeCategories.thesis);
  });

  it('includes default edge categories', () => {
    const g = createGraph('Test');
    assert.ok(g.edgeCategories.related);
    assert.ok(g.edgeCategories.supports);
  });

  it('does not share categories object with defaults', () => {
    const g = createGraph('Test');
    g.nodeCategories.custom = { label: 'Custom', color: '#000' };
    assert.equal(DEFAULT_NODE_CATEGORIES['custom' as keyof typeof DEFAULT_NODE_CATEGORIES], undefined);
  });
});

// ─── Part 4: Mutation functions ───────────────────────────────────────────────

describe('addNode', () => {
  it('adds a node with auto-generated id', () => {
    const g = createGraph('Test');
    addNode(g, 'Hello World', 'general');
    assert.equal(g.nodes.length, 1);
    assert.equal(g.nodes[0].id, 'hello-world');
    assert.equal(g.nodes[0].label, 'Hello World');
  });

  it('defaults size to 24 and description to empty string', () => {
    const g = createGraph('Test');
    addNode(g, 'Node', 'general');
    assert.equal(g.nodes[0].size, 24);
    assert.equal(g.nodes[0].description, '');
  });

  it('uses provided description and size', () => {
    const g = createGraph('Test');
    addNode(g, 'Node', 'general', 'A desc', 48);
    assert.equal(g.nodes[0].description, 'A desc');
    assert.equal(g.nodes[0].size, 48);
  });

  it('handles id collision with a second node of same label', () => {
    const g = createGraph('Test');
    addNode(g, 'Hello', 'general');
    addNode(g, 'Hello', 'general');
    assert.equal(g.nodes[0].id, 'hello');
    assert.equal(g.nodes[1].id, 'hello-2');
  });

  it('returns the new node', () => {
    const g = createGraph('Test');
    const node = addNode(g, 'Test Node', 'general');
    assert.equal(node.id, 'test-node');
  });
});

describe('updateNode', () => {
  it('updates label', () => {
    const g = createGraph('Test');
    addNode(g, 'Old', 'general');
    updateNode(g, 'old', { label: 'New' });
    assert.equal(g.nodes[0].label, 'New');
  });

  it('updates category', () => {
    const g = createGraph('Test');
    addNode(g, 'Node', 'general');
    updateNode(g, 'node', { category: 'thesis' });
    assert.equal(g.nodes[0].category, 'thesis');
  });

  it('updates description and size', () => {
    const g = createGraph('Test');
    addNode(g, 'Node', 'general');
    updateNode(g, 'node', { description: 'desc', size: 64 });
    assert.equal(g.nodes[0].description, 'desc');
    assert.equal(g.nodes[0].size, 64);
  });

  it('throws if node not found', () => {
    const g = createGraph('Test');
    assert.throws(() => updateNode(g, 'nonexistent', { label: 'X' }), /not found/i);
  });
});

describe('removeNode', () => {
  it('removes a node by id', () => {
    const g = createGraph('Test');
    addNode(g, 'A', 'general');
    removeNode(g, 'a');
    assert.equal(g.nodes.length, 0);
  });

  it('removes all edges involving the node', () => {
    const g = createGraph('Test');
    addNode(g, 'A', 'general');
    addNode(g, 'B', 'general');
    addNode(g, 'C', 'general');
    addEdge(g, 'a', 'b', 'related');
    addEdge(g, 'c', 'a', 'related');
    removeNode(g, 'a');
    assert.equal(g.edges.length, 0);
  });

  it('leaves unrelated edges intact', () => {
    const g = createGraph('Test');
    addNode(g, 'A', 'general');
    addNode(g, 'B', 'general');
    addNode(g, 'C', 'general');
    addEdge(g, 'a', 'b', 'related');
    addEdge(g, 'b', 'c', 'related');
    removeNode(g, 'a');
    assert.equal(g.edges.length, 1);
    assert.equal(g.edges[0].source, 'b');
  });

  it('throws if node not found', () => {
    const g = createGraph('Test');
    assert.throws(() => removeNode(g, 'nonexistent'), /not found/i);
  });
});

describe('addEdge', () => {
  it('adds an edge between two nodes', () => {
    const g = createGraph('Test');
    addNode(g, 'A', 'general');
    addNode(g, 'B', 'general');
    addEdge(g, 'a', 'b', 'related');
    assert.equal(g.edges.length, 1);
    assert.equal(g.edges[0].source, 'a');
    assert.equal(g.edges[0].target, 'b');
    assert.equal(g.edges[0].category, 'related');
  });

  it('defaults label to empty string', () => {
    const g = createGraph('Test');
    addNode(g, 'A', 'general');
    addNode(g, 'B', 'general');
    addEdge(g, 'a', 'b', 'related');
    assert.equal(g.edges[0].label, '');
  });

  it('uses provided label', () => {
    const g = createGraph('Test');
    addNode(g, 'A', 'general');
    addNode(g, 'B', 'general');
    addEdge(g, 'a', 'b', 'related', 'connects');
    assert.equal(g.edges[0].label, 'connects');
  });

  it('throws if source not found', () => {
    const g = createGraph('Test');
    addNode(g, 'B', 'general');
    assert.throws(() => addEdge(g, 'nonexistent', 'b', 'related'), /not found/i);
  });

  it('throws if target not found', () => {
    const g = createGraph('Test');
    addNode(g, 'A', 'general');
    assert.throws(() => addEdge(g, 'a', 'nonexistent', 'related'), /not found/i);
  });

  it('returns the new edge', () => {
    const g = createGraph('Test');
    addNode(g, 'A', 'general');
    addNode(g, 'B', 'general');
    const edge = addEdge(g, 'a', 'b', 'related');
    assert.equal(edge.id, 'e-a-b');
  });
});

describe('removeEdge', () => {
  it('removes an edge by id', () => {
    const g = createGraph('Test');
    addNode(g, 'A', 'general');
    addNode(g, 'B', 'general');
    addEdge(g, 'a', 'b', 'related');
    removeEdge(g, 'e-a-b');
    assert.equal(g.edges.length, 0);
  });

  it('throws if edge not found', () => {
    const g = createGraph('Test');
    assert.throws(() => removeEdge(g, 'nonexistent'), /not found/i);
  });
});

describe('removeEdgeBetween', () => {
  it('removes edge between two nodes', () => {
    const g = createGraph('Test');
    addNode(g, 'A', 'general');
    addNode(g, 'B', 'general');
    addEdge(g, 'a', 'b', 'related');
    removeEdgeBetween(g, 'a', 'b');
    assert.equal(g.edges.length, 0);
  });

  it('throws if no edge between nodes', () => {
    const g = createGraph('Test');
    addNode(g, 'A', 'general');
    addNode(g, 'B', 'general');
    assert.throws(() => removeEdgeBetween(g, 'a', 'b'), /not found/i);
  });
});

// ─── Part 5: File I/O ─────────────────────────────────────────────────────────

describe('saveGraph / loadGraph', () => {
  let tmpDir: string;

  it('round-trip save and load', () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'graph-test-'));
    try {
      const g = createGraph('My Graph', 'A test graph');
      addNode(g, 'Node A', 'general');
      addNode(g, 'Node B', 'thesis');
      addEdge(g, 'node-a', 'node-b', 'supports');
      saveGraph(tmpDir, g);

      const loaded = loadGraph(tmpDir, 'My Graph');
      assert.equal(loaded.name, 'My Graph');
      assert.equal(loaded.description, 'A test graph');
      assert.equal(loaded.nodes.length, 2);
      assert.equal(loaded.edges.length, 1);
      assert.equal(loaded.nodes[0].label, 'Node A');
      assert.equal(loaded.edges[0].category, 'supports');
    } finally {
      rmSync(tmpDir, { recursive: true });
    }
  });

  it('creates directory if it does not exist', () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'graph-test-'));
    const nestedDir = join(tmpDir, 'nested', 'graphs');
    try {
      const g = createGraph('Test');
      saveGraph(nestedDir, g);
      const loaded = loadGraph(nestedDir, 'Test');
      assert.equal(loaded.name, 'Test');
    } finally {
      rmSync(tmpDir, { recursive: true });
    }
  });

  it('throws for missing graph', () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'graph-test-'));
    try {
      assert.throws(() => loadGraph(tmpDir, 'Missing'), /not found/i);
    } finally {
      rmSync(tmpDir, { recursive: true });
    }
  });
});

describe('listGraphs', () => {
  it('returns empty array when directory does not exist', () => {
    const result = listGraphs('/tmp/nonexistent-graph-dir-xyz-987');
    assert.deepEqual(result, []);
  });

  it('lists all saved graphs with name and description', () => {
    const tmpDir = mkdtempSync(join(tmpdir(), 'graph-test-'));
    try {
      saveGraph(tmpDir, createGraph('Alpha', 'First'));
      saveGraph(tmpDir, createGraph('Beta', 'Second'));
      const list = listGraphs(tmpDir);
      assert.equal(list.length, 2);
      const names = list.map((g: { name: string; description: string }) => g.name).sort();
      assert.deepEqual(names, ['Alpha', 'Beta']);
    } finally {
      rmSync(tmpDir, { recursive: true });
    }
  });
});

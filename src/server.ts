import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import express from 'express';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { homedir } from 'node:os';
import { Graph } from './graph.js';
import { registerTools } from './tools.js';
import { createApiRouter } from './api.js';

function parseArgs(args: string[]): { graphsDir: string; port: number } {
  let graphsDir = join(homedir(), 'graphs');
  let port = 4800;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--graphs-dir' && args[i + 1]) { graphsDir = resolve(args[++i]); }
    else if (args[i] === '--port' && args[i + 1]) { port = parseInt(args[++i], 10); }
  }
  return { graphsDir, port };
}

async function main() {
  const { graphsDir, port } = parseArgs(process.argv.slice(2));

  let active: Graph | null = null;
  const getState = () => ({ graphsDir, active });
  const setState = (g: Graph | null) => { active = g; };

  // MCP Server
  const mcpServer = new McpServer({ name: 'graph-map', version: '1.0.0' });
  registerTools(mcpServer, getState, setState);

  // Express HTTP Server
  const app = express();
  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') return res.status(204).end();
    next();
  });
  app.use(createApiRouter(getState, setState));

  const __dirname = dirname(fileURLToPath(import.meta.url));
  const uiDir = join(__dirname, '..', 'ui');
  app.use(express.static(uiDir));

  app.listen(port, () => {
    console.error(`[graph-map] HTTP server on port ${port}, graphs dir: ${graphsDir}`);
  });

  // MCP over stdio
  const transport = new StdioServerTransport();
  await mcpServer.connect(transport);
}

main().catch(err => { console.error('Fatal:', err); process.exit(1); });

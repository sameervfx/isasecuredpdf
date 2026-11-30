import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';

function isaSignDevRelayPlugin(): Plugin {
  const relayDir = path.resolve(process.cwd(), '.isa-sign-relay');
  return {
    name: 'isa-sign-dev-relay',
    configureServer(server) {
      server.middlewares.use('/api/isa-sign/envelopes', (req, res) => {
        if (!fs.existsSync(relayDir)) {
          fs.mkdirSync(relayDir, { recursive: true });
        }
        if (req.method === 'POST') {
          const url = new URL(req.url || '/', 'http://localhost');
          const isCompleted = url.searchParams.get('completed') === '1';
          const chunks: Buffer[] = [];
          req.on('data', (c: Buffer) => chunks.push(c));
          req.on('end', () => {
            try {
              const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
              const id = String(body?.envelopeId || '').replace(/[^a-zA-Z0-9_-]/g, '');
              if (!id) {
                res.statusCode = 400;
                res.end(JSON.stringify({ error: 'Missing envelopeId' }));
                return;
              }
              const suffix = isCompleted ? '.completed.json' : '.json';
              fs.writeFileSync(path.join(relayDir, `${id}${suffix}`), JSON.stringify(body));
              res.setHeader('Content-Type', 'application/json');
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, envelopeId: id }));
            } catch (err) {
              res.statusCode = 500;
              res.end(JSON.stringify({ error: String(err) }));
            }
          });
          return;
        }
        if (req.method === 'GET') {
          const url = new URL(req.url || '/', 'http://localhost');
          const id = String(url.searchParams.get('id') || '').replace(/[^a-zA-Z0-9_-]/g, '');
          const isCompleted = url.searchParams.get('completed') === '1';
          const suffix = isCompleted ? '.completed.json' : '.json';
          const filePath = path.join(relayDir, `${id}${suffix}`);
          if (!id || !fs.existsSync(filePath)) {
            res.statusCode = 404;
            res.end(JSON.stringify({ error: 'Envelope not found' }));
            return;
          }
          res.setHeader('Content-Type', 'application/json');
          res.statusCode = 200;
          res.end(fs.readFileSync(filePath, 'utf8'));
          return;
        }
        res.statusCode = 405;
        res.end();
      });
    },
  };
}

export default defineConfig(({ command }) => ({
  plugins: [
    react(),
    isaSignDevRelayPlugin(),
    {
      name: 'mupdf-browser-stub',
      resolveId(id) {
        if (id === 'node:fs' || id === 'fs' || id === 'module') {
          return `\0virtual:${id}`;
        }
        return null;
      },
      load(id) {
        if (id.startsWith('\0virtual:')) {
          return 'export default {}; export const createRequire = () => () => ({});';
        }
        return null;
      },
    },
  ],
  base: '/',
  server: {
    port: 3005,
    host: '0.0.0.0',
    allowedHosts: true,
    open: false,
  },
  optimizeDeps: {
    include: ['pdf-lib', 'pdfjs-dist', 'mupdf'],
    esbuildOptions: {
      target: 'esnext',
      supported: { 'top-level-await': true },
    },
  },
  esbuild: {
    target: 'esnext',
    supported: { 'top-level-await': true },
  },
  build: {
    target: 'esnext',
    outDir: 'dist',
    commonjsOptions: {
      include: [/mupdf/, /node_modules/],
    },
    rollupOptions: {
      output: {
        chunkFileNames: (chunkInfo) => {
          if (chunkInfo.name === 'mupdf') {
            return 'assets/mupdf.js';
          }
          return 'assets/[name]-[hash].js';
        },
        // Chunk splitting for faster load and stable vendor URLs across deployments
        manualChunks: {
          'mupdf': ['mupdf'],
          'pdfjs': ['pdfjs-dist'],
          'pdflib': ['pdf-lib'],
          'react-core': ['react', 'react-dom'],
        },
      },
    },
  },
}));

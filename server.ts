// server.ts
import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureSeeded } from './src/db/seed.ts';
import { authRouter } from './src/server/authRoutes.ts';
import { marketplaceRouter } from './src/server/marketplaceRoutes.ts';
import { cpoCommunityRouter } from './src/server/cpoAndCommunityRoutes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  // Lazy one-time seed on first API call (no eager startup DB probe)
  app.use('/api', async (_req, res, next) => {
    try {
      await ensureSeeded();
      next();
    } catch (error) {
      console.error('Database initialization error:', error);
      res.status(500).json({ error: 'Database temporarily unavailable. Please try again.' });
    }
  });

  app.use('/api/auth', authRouter);
  app.use('/api', marketplaceRouter);
  app.use('/api', cpoCommunityRouter);

  if (process.env['NODE_ENV'] === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EV Hub server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();

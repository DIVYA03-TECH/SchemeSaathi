import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { createApiApp } from './server/apiApp.ts';
import { ensureOfficialCatalogSeeded } from './server/officialCatalog.ts';
import { ingestionScheduler } from './server/scheduler.ts';

async function startServer(): Promise<void> {
  const port = Number(process.env.PORT ?? 3000);
  const fastApiUrl = process.env.FASTAPI_URL?.trim();
  const seedSummary = ensureOfficialCatalogSeeded();
  if (seedSummary.seeded) {
    console.log(
      `Seeded curated official Indian schemes catalog (created: ${seedSummary.created}, updated: ${seedSummary.updated}, total verified: ${seedSummary.totalVerified}).`,
    );
  }
  const app = createApiApp({ fastApiUrl });

  ingestionScheduler.start(300);

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.use(async (req: Request, res: Response, next) => {
      if (req.originalUrl.startsWith('/api')) {
        next();
        return;
      }
      try {
        const template = fs.readFileSync(
          path.resolve(process.cwd(), 'index.html'),
          'utf8',
        );
        const html = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(
      `India Schemes & Internships Portal server listening on http://0.0.0.0:${port}`,
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

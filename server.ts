import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createServer as createViteServer} from 'vite';

const PORT = Number(process.env.PORT) || 3000;
const SYNC_DIR = path.resolve(process.cwd(), '.data', 'sync');

function sanitizeSyncId(raw: string): string | null {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (cleaned.length < 4 || cleaned.length > 64) return null;
  return cleaned;
}

async function ensureSyncDir(): Promise<void> {
  await fs.mkdir(SYNC_DIR, {recursive: true});
}

async function startServer() {
  await ensureSyncDir();

  const app = express();

  // CORS enabled on /api/* so standalone zamannegar.html (file:// or content://) can sync cleanly
  app.use('/api', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use(express.json({limit: '4mb'}));

  app.get('/api/health', (_req, res) => {
    res.json({ok: true, now: new Date().toISOString()});
  });

  app.get('/api/sync/:syncId', async (req, res) => {
    const syncId = sanitizeSyncId(req.params.syncId || '');
    if (!syncId) {
      res.status(400).json({error: 'کد همگام‌سازی نامعتبر است (حداقل ۴ کاراکتر انگلیسی یا عدد).'});
      return;
    }
    const filePath = path.join(SYNC_DIR, `${syncId}.json`);
    try {
      const raw = await fs.readFile(filePath, 'utf8');
      const parsed = JSON.parse(raw);
      res.json(parsed);
    } catch (err: unknown) {
      const code = (err as {code?: string})?.code;
      if (code === 'ENOENT') {
        res.status(404).json({error: 'هنوز داده‌ای با این کد در سرور ذخیره نشده است.'});
        return;
      }
      res.status(500).json({error: 'خطا در خواندن اطلاعات همگام‌سازی.'});
    }
  });

  app.post('/api/sync/:syncId', async (req, res) => {
    const syncId = sanitizeSyncId(req.params.syncId || '');
    if (!syncId) {
      res.status(400).json({error: 'کد همگام‌سازی نامعتبر است (حداقل ۴ کاراکتر انگلیسی یا عدد).'});
      return;
    }
    const body = req.body;
    if (!body || !Array.isArray(body.tasks) || !Array.isArray(body.categories)) {
      res.status(400).json({error: 'ساختار داده ارسالی معتبر نیست.'});
      return;
    }
    const payload = {
      syncId,
      updatedAt: new Date().toISOString(),
      tasks: body.tasks,
      categories: body.categories,
      settings: body.settings ?? null,
    };
    const filePath = path.join(SYNC_DIR, `${syncId}.json`);
    const tmpPath = `${filePath}.${Date.now()}.tmp`;
    try {
      await ensureSyncDir();
      await fs.writeFile(tmpPath, JSON.stringify(payload), 'utf8');
      await fs.rename(tmpPath, filePath);
      res.json({ok: true, updatedAt: payload.updatedAt, tasksCount: payload.tasks.length});
    } catch {
      res.status(500).json({error: 'خطا در ذخیره اطلاعات روی سرور.'});
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ZamanNegar server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error(err);
  process.exit(1);
});

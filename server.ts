import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const ALLOWED_DSSC_CODES = new Set(['118105', '118100', '118106']);
const CACHE_TTL_MS = 30_000;

interface CacheEntry {
  data: Record<string, unknown>;
  expiresAt: number;
}

const urgencyCache = new Map<string, CacheEntry>();

function buildOfficialPortalUrl(codigo: string): string {
  return `https://urgencias.dssc.cl/consulta/recinto/${codigo}`;
}

async function fetchDsscUrgencyStatus(codigo: string): Promise<Record<string, unknown>> {
  if (!ALLOWED_DSSC_CODES.has(codigo)) {
    throw new Error('Código de establecimiento no permitido');
  }

  const now = Date.now();
  const cached = urgencyCache.get(codigo);
  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  const targetUrl = `https://urgencias.dssc.cl/api/v1/publico/establecimientos/${codigo}/estado`;
  const response = await fetch(targetUrl, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Referer: buildOfficialPortalUrl(codigo),
    },
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) {
    throw new Error(`DSSC respondió con estado ${response.status}`);
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('Respuesta inesperada del portal de urgencias');
  }

  const json = (await response.json()) as Record<string, unknown>;
  const enriched: Record<string, unknown> = {
    ...json,
    officialUrl: buildOfficialPortalUrl(codigo),
  };

  urgencyCache.set(codigo, {
    data: enriched,
    expiresAt: now + CACHE_TTL_MS,
  });

  return enriched;
}

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/urgencias', async (_req, res) => {
    const codes = Array.from(ALLOWED_DSSC_CODES);
    const results = await Promise.allSettled(codes.map((c) => fetchDsscUrgencyStatus(c)));

    const hospitals: Record<string, Record<string, unknown> | null> = {};
    const errors: Record<string, string> = {};

    codes.forEach((code, idx) => {
      const outcome = results[idx];
      if (outcome.status === 'fulfilled') {
        hospitals[code] = outcome.value;
      } else {
        hospitals[code] = null;
        errors[code] =
          outcome.reason instanceof Error ? outcome.reason.message : 'No disponible';
      }
    });

    res.json({
      hospitals,
      errors,
      fetchedAt: new Date().toISOString(),
    });
  });

  app.get('/api/urgencias/:codigo', async (req, res) => {
    const rawCode = String(req.params.codigo ?? '').trim();
    if (!/^\d{6}$/.test(rawCode) || !ALLOWED_DSSC_CODES.has(rawCode)) {
      res.status(400).json({
        error: 'Código de hospital inválido. Recintos válidos: 118105, 118100, 118106.',
      });
      return;
    }

    try {
      const data = await fetchDsscUrgencyStatus(rawCode);
      res.json(data);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Error al consultar el portal de urgencias';
      res.status(502).json({
        error: message,
        officialUrl: buildOfficialPortalUrl(rawCode),
      });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Aplicación no compilada');
      }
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
    console.log(`RutaSalud Biobío servidor escuchando en puerto ${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Error iniciando el servidor:', err);
  process.exit(1);
});

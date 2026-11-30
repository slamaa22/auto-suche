import cors from 'cors';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PlatformId, SearchFilters } from '../shared/types.js';
import { searchAllPlatforms } from './aggregator.js';
import { getCatalog, getModelsForMake } from './catalog.js';

const app = express();
const PORT = Number.parseInt(
  process.env.PORT ?? (process.env.NODE_ENV === 'production' ? '3000' : '3001'),
  10
);

app.use(cors());
app.use(express.json());

function parseNum(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function sanitizeFilters(raw: Partial<SearchFilters>): SearchFilters {
  const validPlatforms: PlatformId[] = [
    'willhaben',
    'autoscout24',
    'gebrauchtwagen',
    'dasweltauto',
    'bazar',
    'pappas',
    'autopark',
  ];
  const requestedPlatforms = Array.isArray(raw.platforms)
    ? raw.platforms.filter((p): p is PlatformId => validPlatforms.includes(p))
    : validPlatforms;

  const rawModels = Array.isArray(raw.models) ? raw.models : [];
  const seenModels = new Set<string>();
  const models: string[] = [];
  for (const m of rawModels) {
    if (typeof m !== 'string') continue;
    const trimmed = m.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seenModels.has(key)) {
      seenModels.add(key);
      models.push(trimmed);
      if (models.length >= 6) break;
    }
  }
  const singleModel = typeof raw.model === 'string' ? raw.model.trim() : '';

  return {
    make: typeof raw.make === 'string' ? raw.make.trim() : '',
    model: singleModel,
    models,
    engineType: typeof raw.engineType === 'string' ? raw.engineType.trim() : '',
    fuel: raw.fuel ?? '',
    transmission: raw.transmission ?? '',
    drive: raw.drive ?? '',
    bodyType: raw.bodyType ?? '',
    priceFrom: parseNum(raw.priceFrom),
    priceTo: parseNum(raw.priceTo),
    yearFrom: parseNum(raw.yearFrom),
    yearTo: parseNum(raw.yearTo),
    mileageFrom: parseNum(raw.mileageFrom),
    mileageTo: parseNum(raw.mileageTo),
    powerFromPs: parseNum(raw.powerFromPs),
    powerToPs: parseNum(raw.powerToPs),
    region: typeof raw.region === 'string' ? raw.region.trim() : '',
    zip: typeof raw.zip === 'string' ? raw.zip.trim() : '',
    sellerType: raw.sellerType ?? 'all',
    onlyWithWarranty: Boolean(raw.onlyWithWarranty),
    onlyWithPickerl: Boolean(raw.onlyWithPickerl),
    excludeDamaged: raw.excludeDamaged !== false,
    deduplicate: raw.deduplicate !== false,
    sortBy: raw.sortBy ?? 'relevance',
    platforms: requestedPlatforms.length > 0 ? requestedPlatforms : validPlatforms,
    page: Math.max(1, parseNum(raw.page) ?? 1),
  };
}

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'auto-suche-at' });
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'auto-suche-at' });
});

app.get('/api/catalog', async (_req, res) => {
  try {
    const catalog = await getCatalog();
    res.json(catalog);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Katalog konnte nicht geladen werden',
    });
  }
});

app.get('/api/models', async (req, res) => {
  const make = typeof req.query.make === 'string' ? req.query.make.trim() : '';
  if (!make) {
    res.json({ make: '', models: [] });
    return;
  }
  try {
    const models = await getModelsForMake(make);
    res.json({ make, models });
  } catch (err) {
    res.status(500).json({
      make,
      models: [],
      error: err instanceof Error ? err.message : 'Modelle konnten nicht geladen werden',
    });
  }
});

app.post('/api/search', async (req, res) => {
  try {
    const filters = sanitizeFilters(req.body ?? {});
    const result = await searchAllPlatforms(filters);
    res.json(result);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Suche fehlgeschlagen',
    });
  }
});

if (process.env.NODE_ENV === 'production') {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const distDir = path.resolve(__dirname, '../../dist');
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`AutoSuche AT API listening on http://0.0.0.0:${PORT}`);
});

for (const sig of ['SIGTERM', 'SIGINT'] as const) {
  process.on(sig, () => {
    server.close(() => process.exit(0));
  });
}

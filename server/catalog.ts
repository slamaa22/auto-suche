import { CatalogResponse, MakeOption, ModelOption, RegionOption } from '../shared/types.js';
import { extractNextData, fetchJson, fetchText, normalizeText, slugify } from './http.js';

export const AUSTRIAN_REGIONS: RegionOption[] = [
  { id: 'wien', label: 'Wien', willhabenAreaId: '900', dwaSlug: 'wien' },
  { id: 'niederoesterreich', label: 'Niederösterreich', willhabenAreaId: '3', dwaSlug: 'niederoesterreich' },
  { id: 'oberoesterreich', label: 'Oberösterreich', willhabenAreaId: '4', dwaSlug: 'oberoesterreich' },
  { id: 'steiermark', label: 'Steiermark', willhabenAreaId: '6', dwaSlug: 'steiermark' },
  { id: 'tirol', label: 'Tirol', willhabenAreaId: '7', dwaSlug: 'tirol' },
  { id: 'kaernten', label: 'Kärnten', willhabenAreaId: '2', dwaSlug: 'kaernten' },
  { id: 'salzburg', label: 'Salzburg', willhabenAreaId: '5', dwaSlug: 'salzburg' },
  { id: 'vorarlberg', label: 'Vorarlberg', willhabenAreaId: '8', dwaSlug: 'vorarlberg' },
  { id: 'burgenland', label: 'Burgenland', willhabenAreaId: '1', dwaSlug: 'burgenland' },
];

export const POPULAR_MAKES: MakeOption[] = [
  { label: 'VW', slug: 'volkswagen', willhabenId: '1065', as24Slug: 'volkswagen', as24Id: 74, dwaSlug: 'vw', popular: true },
  { label: 'Audi', slug: 'audi', willhabenId: '1003', as24Slug: 'audi', as24Id: 9, dwaSlug: 'audi', popular: true },
  { label: 'BMW', slug: 'bmw', willhabenId: '1005', as24Slug: 'bmw', as24Id: 13, dwaSlug: 'bmw', popular: true },
  { label: 'Mercedes-Benz', slug: 'mercedes-benz', willhabenId: '1036', as24Slug: 'mercedes-benz', as24Id: 47, dwaSlug: 'mercedes-benz', popular: true },
  { label: 'Škoda', slug: 'skoda', willhabenId: '1057', as24Slug: 'skoda', as24Id: 65, dwaSlug: 'skoda', popular: true },
  { label: 'SEAT', slug: 'seat', willhabenId: '1056', as24Slug: 'seat', as24Id: 64, dwaSlug: 'seat', popular: true },
  { label: 'CUPRA', slug: 'cupra', willhabenId: '10203', as24Slug: 'cupra', as24Id: 51548, dwaSlug: 'cupra', popular: true },
  { label: 'Ford', slug: 'ford', willhabenId: '1017', as24Slug: 'ford', as24Id: 29, dwaSlug: 'ford', popular: true },
  { label: 'Opel', slug: 'opel', willhabenId: '1043', as24Slug: 'opel', as24Id: 54, dwaSlug: 'opel', popular: true },
  { label: 'Hyundai', slug: 'hyundai', willhabenId: '1020', as24Slug: 'hyundai', as24Id: 33, dwaSlug: 'hyundai', popular: true },
  { label: 'Toyota', slug: 'toyota', willhabenId: '1062', as24Slug: 'toyota', as24Id: 70, dwaSlug: 'toyota', popular: true },
  { label: 'Mazda', slug: 'mazda', willhabenId: '1035', as24Slug: 'mazda', as24Id: 46, dwaSlug: 'mazda', popular: true },
  { label: 'Renault', slug: 'renault', willhabenId: '1051', as24Slug: 'renault', as24Id: 60, dwaSlug: 'renault', popular: true },
  { label: 'Peugeot', slug: 'peugeot', willhabenId: '1045', as24Slug: 'peugeot', as24Id: 55, dwaSlug: 'peugeot', popular: true },
  { label: 'Kia', slug: 'kia', willhabenId: '1025', as24Slug: 'kia', as24Id: 39, dwaSlug: 'kia', popular: true },
  { label: 'Volvo', slug: 'volvo', willhabenId: '1064', as24Slug: 'volvo', as24Id: 73, dwaSlug: 'volvo', popular: true },
  { label: 'Porsche', slug: 'porsche', willhabenId: '1048', as24Slug: 'porsche', as24Id: 57, dwaSlug: 'porsche', popular: true },
  { label: 'Tesla', slug: 'tesla', willhabenId: '10186', as24Slug: 'tesla', as24Id: 51520, dwaSlug: 'tesla', popular: true },
  { label: 'Fiat', slug: 'fiat', willhabenId: '1016', as24Slug: 'fiat', as24Id: 28, dwaSlug: 'fiat', popular: false },
  { label: 'Citroën', slug: 'citroen', willhabenId: '1010', as24Slug: 'citroen', as24Id: 21, dwaSlug: 'citroen', popular: false },
  { label: 'Dacia', slug: 'dacia', willhabenId: '1012', as24Slug: 'dacia', as24Id: 16360, dwaSlug: 'dacia', popular: false },
  { label: 'Nissan', slug: 'nissan', willhabenId: '1041', as24Slug: 'nissan', as24Id: 52, dwaSlug: 'nissan', popular: false },
  { label: 'Suzuki', slug: 'suzuki', willhabenId: '1060', as24Slug: 'suzuki', as24Id: 69, dwaSlug: 'suzuki', popular: false },
  { label: 'Mini', slug: 'mini', willhabenId: '1038', as24Slug: 'mini', as24Id: 16338, dwaSlug: 'mini', popular: false },
  { label: 'Jeep', slug: 'jeep', willhabenId: '1023', as24Slug: 'jeep', as24Id: 38, dwaSlug: 'jeep', popular: false },
  { label: 'Land Rover', slug: 'land-rover', willhabenId: '1029', as24Slug: 'land-rover', as24Id: 15641, dwaSlug: 'land-rover', popular: false },
  { label: 'Mitsubishi', slug: 'mitsubishi', willhabenId: '1039', as24Slug: 'mitsubishi', as24Id: 50, dwaSlug: 'mitsubishi', popular: false },
  { label: 'Honda', slug: 'honda', willhabenId: '1019', as24Slug: 'honda', as24Id: 31, dwaSlug: 'honda', popular: false },
  { label: 'Alfa Romeo', slug: 'alfa-romeo', willhabenId: '1001', as24Slug: 'alfa-romeo', as24Id: 6, dwaSlug: 'alfa-romeo', popular: false },
  { label: 'BYD', slug: 'byd', willhabenId: '10239', as24Slug: 'byd', dwaSlug: 'byd', popular: false },
  { label: 'MG', slug: 'mg', willhabenId: '1037', as24Slug: 'mg', dwaSlug: 'mg', popular: false },
  { label: 'Lexus', slug: 'lexus', willhabenId: '1030', as24Slug: 'lexus', as24Id: 42, dwaSlug: 'lexus', popular: false },
  { label: 'Subaru', slug: 'subaru', willhabenId: '1059', as24Slug: 'subaru', as24Id: 67, dwaSlug: 'subaru', popular: false },
  { label: 'Jaguar', slug: 'jaguar', willhabenId: '1022', as24Slug: 'jaguar', as24Id: 37, dwaSlug: 'jaguar', popular: false },
];

const MAKE_ALIASES: Record<string, string> = {
  volkswagen: 'vw',
  vw: 'vw',
  skoda: 'skoda',
  mercedes: 'mercedes-benz',
  'mercedes benz': 'mercedes-benz',
  mb: 'mercedes-benz',
  citroen: 'citroen',
  kia: 'kia',
  landrover: 'land-rover',
  alfaromeo: 'alfa-romeo',
};

let cachedMakes: MakeOption[] | null = null;
let cachedMakesTimestamp = 0;
const modelCache = new Map<string, { timestamp: number; models: ModelOption[] }>();
const CACHE_TTL_MS = 60 * 60 * 1000;

interface WhNavigatorValue {
  label?: string;
  urlParamRepresentationForValue?: Array<{
    urlParameterName?: string;
    value?: string;
  }>;
}

interface WhNavigator {
  id?: string;
  possibleValues?: WhNavigatorValue[];
  groupedPossibleValues?: Array<{ possibleValues?: WhNavigatorValue[] }>;
}

interface WhNextData {
  props?: {
    pageProps?: {
      searchResult?: {
        navigatorGroups?: Array<{
          navigatorList?: WhNavigator[];
        }>;
      };
    };
  };
}

interface As24NextData {
  props?: {
    pageProps?: {
      taxonomy?: {
        makesSorted?: Array<{ label?: string; value?: number }>;
        models?: Record<string, Array<{ label?: string; value?: number }>>;
        modelLines?: Record<string, Array<{ label?: string; name?: string; id?: number }>>;
      };
    };
  };
}

interface DwaResponse {
  searchItems?: {
    brands?: Array<Array<{ label?: string; value?: string; count?: number }>>;
    models?: Array<Array<{ label?: string; value?: string; count?: number }>>;
  };
}

function extractWhNavigatorValues(nav: WhNavigator): Array<{ label: string; value: string }> {
  const out: Array<{ label: string; value: string }> = [];
  const collect = (list?: WhNavigatorValue[]) => {
    if (!list) return;
    for (const pv of list) {
      const val = pv.urlParamRepresentationForValue?.[0]?.value;
      if (pv.label && val) {
        out.push({ label: pv.label, value: val });
      }
    }
  };
  collect(nav.possibleValues);
  for (const gp of nav.groupedPossibleValues ?? []) {
    collect(gp.possibleValues);
  }
  return out;
}

export async function getAllMakes(): Promise<MakeOption[]> {
  if (cachedMakes && Date.now() - cachedMakesTimestamp < CACHE_TTL_MS) {
    return cachedMakes;
  }

  const byKey = new Map<string, MakeOption>();
  for (const m of POPULAR_MAKES) {
    byKey.set(normalizeText(m.label), { ...m });
  }

  try {
    const [whRes, dwaRes] = await Promise.allSettled([
      fetchText('https://www.willhaben.at/iad/gebrauchtwagen/auto/gebrauchtwagenboerse', 9000),
      fetchJson<DwaResponse>('https://www.dasweltauto.at/api/locales/de_at/vehicles/search', 9000),
    ]);

    if (whRes.status === 'fulfilled') {
      const next = extractNextData<WhNextData>(whRes.value);
      const groups = next?.props?.pageProps?.searchResult?.navigatorGroups ?? [];
      for (const g of groups) {
        for (const nav of g.navigatorList ?? []) {
          if (nav.id === 'make') {
            for (const item of extractWhNavigatorValues(nav)) {
              const key = normalizeText(item.label);
              const existing = byKey.get(key);
              if (existing) {
                existing.willhabenId = item.value;
              } else {
                const asSlug = key === 'vw' ? 'volkswagen' : slugify(item.label);
                byKey.set(key, {
                  label: item.label,
                  slug: asSlug,
                  willhabenId: item.value,
                  as24Slug: asSlug,
                  dwaSlug: slugify(item.label),
                  popular: false,
                });
              }
            }
          }
        }
      }
    }

    if (dwaRes.status === 'fulfilled') {
      const brandGroups = dwaRes.value?.searchItems?.brands ?? [];
      for (const grp of brandGroups) {
        for (const b of grp) {
          if (!b.label || !b.value || b.value === 'spacer') continue;
          const key = normalizeText(b.label);
          const existing = byKey.get(key);
          if (existing) {
            existing.dwaSlug = b.value;
          } else {
            byKey.set(key, {
              label: b.label,
              slug: b.value === 'vw' ? 'volkswagen' : slugify(b.label),
              dwaSlug: b.value,
              as24Slug: b.value === 'vw' ? 'volkswagen' : slugify(b.label),
              popular: false,
            });
          }
        }
      }
    }
  } catch {
    // Fallback to static POPULAR_MAKES
  }

  const list = Array.from(byKey.values()).sort((a, b) => {
    if (Boolean(a.popular) !== Boolean(b.popular)) return a.popular ? -1 : 1;
    return a.label.localeCompare(b.label, 'de-AT');
  });

  cachedMakes = list;
  cachedMakesTimestamp = Date.now();
  return list;
}

export async function resolveMake(input: string): Promise<MakeOption | null> {
  const clean = normalizeText(input);
  if (!clean) return null;
  const aliased = MAKE_ALIASES[clean] ?? clean;

  const makes = await getAllMakes();
  for (const m of makes) {
    if (
      normalizeText(m.label) === clean ||
      normalizeText(m.label) === aliased ||
      normalizeText(m.slug) === clean ||
      normalizeText(m.slug) === aliased ||
      (m.dwaSlug && normalizeText(m.dwaSlug) === clean) ||
      (m.as24Slug && normalizeText(m.as24Slug) === clean)
    ) {
      return m;
    }
  }

  // Fuzzy startsWith fallback
  const prefixMatch = makes.find(
    (m) =>
      normalizeText(m.label).startsWith(clean) ||
      normalizeText(m.slug).startsWith(clean)
  );
  return prefixMatch ?? null;
}

export async function getModelsForMake(makeInput: string): Promise<ModelOption[]> {
  const resolved = await resolveMake(makeInput);
  const cacheKey = resolved ? normalizeText(resolved.label) : normalizeText(makeInput);
  if (!cacheKey) return [];

  const cached = modelCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.models;
  }

  const byKey = new Map<string, ModelOption>();
  const whId = resolved?.willhabenId;
  const as24Slug = resolved?.as24Slug ?? (cacheKey === 'vw' ? 'volkswagen' : slugify(makeInput));
  const dwaSlug = resolved?.dwaSlug ?? (cacheKey === 'volkswagen' ? 'vw' : slugify(makeInput));

  const [whRes, asRes, dwaRes] = await Promise.allSettled([
    whId
      ? fetchText(
          `https://www.willhaben.at/iad/gebrauchtwagen/auto/gebrauchtwagenboerse?CAR_MODEL/MAKE=${encodeURIComponent(whId)}&rows=1`,
          9000
        )
      : Promise.reject('no whId'),
    fetchText(`https://www.autoscout24.at/lst/${encodeURIComponent(as24Slug)}`, 9000),
    fetchJson<DwaResponse>(
      `https://www.dasweltauto.at/api/locales/de_at/vehicles/search/${encodeURIComponent(dwaSlug)}?pageSize=1`,
      9000
    ),
  ]);

  if (whRes.status === 'fulfilled') {
    const next = extractNextData<WhNextData>(whRes.value);
    const groups = next?.props?.pageProps?.searchResult?.navigatorGroups ?? [];
    for (const g of groups) {
      for (const nav of g.navigatorList ?? []) {
        if (nav.id === 'model') {
          for (const item of extractWhNavigatorValues(nav)) {
            const key = normalizeText(item.label);
            const cleanModelSlug = slugify(item.label);
            const cur = byKey.get(key) ?? { label: item.label, slug: cleanModelSlug };
            cur.willhabenId = item.value;
            byKey.set(key, cur);
          }
        }
      }
    }
  }

  if (asRes.status === 'fulfilled') {
    const next = extractNextData<As24NextData>(asRes.value);
    const tax = next?.props?.pageProps?.taxonomy;

    // Exact models take priority over modelLines (e.g. Golf -> golf, not golf-alle)
    const modGroups = Object.values(tax?.models ?? {});
    for (const mods of modGroups) {
      for (const mod of mods) {
        if (!mod.label || mod.label === 'Sonstige') continue;
        const key = normalizeText(mod.label);
        const modSlug = mod.label
          .toLowerCase()
          .replace(/ä/g, 'ae')
          .replace(/ö/g, 'oe')
          .replace(/ü/g, 'ue')
          .replace(/ß/g, 'ss')
          .replace(/\//g, '-')
          .replace(/\s+/g, '-');
        const cur = byKey.get(key) ?? { label: mod.label, slug: modSlug };
        cur.as24Slug = modSlug;
        byKey.set(key, cur);
      }
    }

    // Model lines (e.g., "3er (alle)" -> "3er-alle", "C-Klasse (alle)" -> "c-klasse-alle")
    const lineGroups = Object.values(tax?.modelLines ?? {});
    for (const lines of lineGroups) {
      for (const line of lines) {
        if (!line.label) continue;
        const cleanLabel = line.label.replace(/\s*\(alle\)\s*$/i, '').trim();
        const lineSlug = line.label
          .toLowerCase()
          .replace(/[()]/g, '')
          .replace(/ä/g, 'ae')
          .replace(/ö/g, 'oe')
          .replace(/ü/g, 'ue')
          .replace(/ß/g, 'ss')
          .replace(/\s+/g, '-');
        const key = normalizeText(cleanLabel);
        const cur = byKey.get(key) ?? { label: cleanLabel, slug: slugify(cleanLabel) };
        if (!cur.as24Slug) {
          cur.as24Slug = lineSlug;
        }
        byKey.set(key, cur);
        if (/^\d+er$/i.test(cleanLabel)) {
          const reiheKey = normalizeText(`${cleanLabel} reihe`);
          const curReihe = byKey.get(reiheKey);
          if (curReihe && !curReihe.as24Slug) {
            curReihe.as24Slug = lineSlug;
          }
        }
      }
    }
  }

  if (dwaRes.status === 'fulfilled') {
    const modGroups = dwaRes.value?.searchItems?.models ?? [];
    for (const grp of modGroups) {
      for (const m of grp) {
        if (!m.label || !m.value) continue;
        const key = normalizeText(m.label);
        const cur = byKey.get(key) ?? { label: m.label, slug: slugify(m.label) };
        cur.dwaSlug = m.value;
        byKey.set(key, cur);
      }
    }
  }

  const models = Array.from(byKey.values()).sort((a, b) =>
    a.label.localeCompare(b.label, 'de-AT')
  );
  modelCache.set(cacheKey, { timestamp: Date.now(), models });
  return models;
}

export async function resolveModel(
  makeInput: string,
  modelInput: string
): Promise<ModelOption | null> {
  const clean = normalizeText(modelInput);
  if (!clean || !makeInput.trim()) return null;

  const models = await getModelsForMake(makeInput);
  const exact = models.find(
    (m) =>
      normalizeText(m.label) === clean ||
      normalizeText(m.slug) === clean ||
      normalizeText(m.label.replace(/-/g, ' ')) === clean
  );
  if (exact) return exact;

  // Handle "3er" <-> "3er Reihe", "C Klasse" <-> "C-Klasse"
  const compact = clean.replace(/\s+/g, '');
  const alt = models.find((m) => {
    const ml = normalizeText(m.label).replace(/\s+/g, '');
    return ml === compact || ml.startsWith(compact) || compact.startsWith(ml);
  });
  return alt ?? null;
}

export async function getCatalog(): Promise<CatalogResponse> {
  const makes = await getAllMakes();
  return {
    makes,
    regions: AUSTRIAN_REGIONS,
    platforms: [
      {
        id: 'willhaben',
        name: 'Willhaben.at',
        subtitle: 'Größter Automarkt Österreichs (inkl. Car4You)',
        domain: 'willhaben.at',
      },
      {
        id: 'autoscout24',
        name: 'AutoScout24.at',
        subtitle: 'Österreichweiter Händler- & Privatmarkt',
        domain: 'autoscout24.at',
      },
      {
        id: 'gebrauchtwagen',
        name: 'Gebrauchtwagen.at',
        subtitle: 'Österreichisches Traditionsportal',
        domain: 'gebrauchtwagen.at',
      },
      {
        id: 'dasweltauto',
        name: 'Das WeltAuto',
        subtitle: 'Geprüfte Händlerfahrzeuge in ganz Österreich',
        domain: 'dasweltauto.at',
      },
      {
        id: 'bazar',
        name: 'Bazar.at',
        subtitle: 'Österreichweiter Kleinanzeigen- & Automarkt',
        domain: 'bazar.at',
      },
      {
        id: 'pappas',
        name: 'Pappas.at',
        subtitle: 'Offizielle Händlerangebote in ganz Österreich',
        domain: 'pappas.at',
      },
      {
        id: 'autopark',
        name: 'Autopark.at',
        subtitle: 'Geprüfte Neu-, Vorführ- & Gebrauchtwagen',
        domain: 'autopark.at',
      },
    ],
    engineSuggestions: [
      '2.0 TDI',
      '1.6 TDI',
      '1.5 TSI',
      '2.0 TSI',
      'GTI',
      'GTD',
      'R-Line',
      'Quattro',
      'xDrive',
      '4MATIC',
      'AMG Line',
      'S-Line',
      'Hybrid',
      'Plug-in Hybrid',
      'Elektro',
    ],
  };
}

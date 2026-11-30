import {
  CarListing,
  FuelType,
  PlatformResultMeta,
  SearchFilters,
  TransmissionType,
} from '../../shared/types.js';
import { resolveMake } from '../catalog.js';
import { fetchJson, normalizeText } from '../http.js';

const AUTOPARK_API_BASE = 'https://api.pixel-base.de/marketplace/v3-11365';
const AUTOPARK_API_KEY = 'a03937b7-3178-417a-bb5d-017ec57ff0ef';

interface AutoparkCriteriaItem {
  value: string;
  label: string;
}

interface AutoparkCriteriaResponse {
  manufacturers?: AutoparkCriteriaItem[];
}

interface AutoparkVehicle {
  id: number;
  manufacturer?: { id?: number; name?: string };
  model?: { id?: number; name?: string };
  modelExtension?: string;
  variante?: string;
  subTitle?: string;
  kw?: number | null;
  hp?: number | null;
  mileage?: number | null;
  cubicCapacity?: number | null;
  doorsCount?: number | null;
  seatCount?: number | null;
  paintColor?: string | null;
  fuel?: { groups?: string[]; name?: string };
  gearbox?: { groups?: string[]; name?: string };
  body?: { name?: string };
  driveMechanism?: string;
  dateOfFirstRegistration?: { date?: string; dateString?: string };
  consumerPrice?: { totalPrice?: number; priceOnRequest?: boolean };
  contact?: { name?: string; zip?: string; town?: string };
  mediaItems?: Array<{ downloadUrl?: string }>;
  isAccidentFree?: boolean;
  isUnrepaired?: boolean;
  hasGuarantee?: boolean;
  hasNewTechnicialInspection?: boolean;
}

interface AutoparkSearchResponse {
  total?: number;
  items?: AutoparkVehicle[];
}

const AP_FUEL_MAP: Partial<Record<FuelType, string>> = {
  benzin: 'gasoline',
  diesel: 'diesel',
  elektro: 'elektro',
  'hybrid-benzin': 'hybrid',
  'hybrid-diesel': 'hybrid',
  gas: 'gas',
  wasserstoff: 'hydrogen',
};

const AP_TRANS_MAP: Record<TransmissionType, string> = {
  automatik: 'automatic',
  schaltgetriebe: 'manual',
};

const AP_DRIVE_MAP: Record<string, string> = {
  allrad: '5',
  front: '6',
  heck: '4',
};

const AP_BODY_MAP: Record<string, string> = {
  limousine: 'sedan',
  suv: 'offroad',
  kleinwagen: 'compact',
  cabrio: 'roadster',
  kombi: 'station',
  coupe: 'coupe',
  van: 'van',
};

const AP_SORT_MAP: Record<string, string> = {
  price_asc: 'Price-asc',
  price_desc: 'Price-desc',
  mileage_asc: 'Mileage-asc',
  year_desc: 'Registration-desc',
  power_desc: 'Power-desc',
  relevance: 'Price-asc',
  newest: 'Registration-desc',
};

let apMakesCache: Map<string, string> | null = null;
let apMakesTimestamp = 0;

async function getAutoparkMakeId(makeInput: string): Promise<string | null> {
  if (!makeInput.trim()) return null;
  if (!apMakesCache || Date.now() - apMakesTimestamp > 60 * 60 * 1000) {
    try {
      const crit = await fetchJson<AutoparkCriteriaResponse>(
        `${AUTOPARK_API_BASE}/criteria/all?culture=de-AT&apikey=${AUTOPARK_API_KEY}`,
        8000
      );
      const map = new Map<string, string>();
      for (const m of crit.manufacturers ?? []) {
        if (m.value && m.label) {
          map.set(normalizeText(m.label), m.value);
        }
      }
      apMakesCache = map;
      apMakesTimestamp = Date.now();
    } catch {
      return null;
    }
  }

  const resolved = await resolveMake(makeInput);
  const candidates = [
    normalizeText(makeInput),
    resolved ? normalizeText(resolved.label) : '',
    resolved ? normalizeText(resolved.slug) : '',
  ].filter(Boolean);

  for (const c of candidates) {
    if (apMakesCache.has(c)) return apMakesCache.get(c)!;
    if (c === 'volkswagen' && apMakesCache.has('vw')) return apMakesCache.get('vw')!;
  }
  return null;
}

function normalizeApFuel(label: string): FuelType | 'other' {
  const l = label.toLowerCase();
  if (l.includes('hybrid') && l.includes('diesel')) return 'hybrid-diesel';
  if (l.includes('hybrid')) return 'hybrid-benzin';
  if (l.includes('elektro')) return 'elektro';
  if (l.includes('diesel')) return 'diesel';
  if (l.includes('benzin')) return 'benzin';
  if (l.includes('gas')) return 'gas';
  if (l.includes('wasserstoff')) return 'wasserstoff';
  return 'other';
}

function normalizeApTrans(label: string): TransmissionType | 'other' {
  const l = label.toLowerCase();
  if (l.includes('automatik')) return 'automatik';
  if (l.includes('schalt')) return 'schaltgetriebe';
  return 'other';
}

function safeStr(val: unknown): string {
  return typeof val === 'string' ? val.trim() : '';
}

function parseApReg(
  reg?: AutoparkVehicle['dateOfFirstRegistration']
): { year: number | null; firstRegistration: string | null } {
  const raw = safeStr(reg?.dateString) || safeStr(reg?.date);
  if (!raw) return { year: null, firstRegistration: null };
  const ddmmyyyy = raw.match(/^(\d{2})\.(\d{2})\.(\d{4})/);
  if (ddmmyyyy) {
    return {
      year: Number.parseInt(ddmmyyyy[3], 10),
      firstRegistration: `${ddmmyyyy[2]}/${ddmmyyyy[3]}`,
    };
  }
  const iso = raw.match(/^(\d{4})-(\d{2})/);
  if (iso) {
    return {
      year: Number.parseInt(iso[1], 10),
      firstRegistration: `${iso[2]}/${iso[1]}`,
    };
  }
  return { year: null, firstRegistration: null };
}

export async function searchAutopark(
  filters: SearchFilters
): Promise<{ meta: PlatformResultMeta; listings: CarListing[] }> {
  const start = Date.now();
  const webBase = 'https://www.autopark.at/fahrzeugboerse/';

  if (filters.sellerType === 'private') {
    return {
      meta: {
        platform: 'autopark',
        platformName: 'Autopark.at',
        status: 'skipped',
        totalFound: 0,
        returnedCount: 0,
        durationMs: Date.now() - start,
        searchUrl: webBase,
        error: 'Nur Händlerfahrzeuge (Privat-Filter aktiv)',
      },
      listings: [],
    };
  }

  const params = new URLSearchParams();
  params.set('culture', 'de-AT');
  params.set('apikey', AUTOPARK_API_KEY);
  const take = 24;
  const page = Math.max(1, filters.page || 1);
  params.set('take', String(take));
  params.set('skip', String((page - 1) * take));
  params.set('order', AP_SORT_MAP[filters.sortBy] ?? 'Price-asc');

  let unknownMake = false;
  if (filters.make.trim()) {
    const makeId = await getAutoparkMakeId(filters.make);
    if (makeId) {
      params.set('manufacturers', makeId);
    } else {
      unknownMake = true;
    }
  }

  if (unknownMake) {
    return {
      meta: {
        platform: 'autopark',
        platformName: 'Autopark.at',
        status: 'ok',
        totalFound: 0,
        returnedCount: 0,
        durationMs: Date.now() - start,
        searchUrl: webBase,
      },
      listings: [],
    };
  }

  if (filters.fuel && AP_FUEL_MAP[filters.fuel]) {
    params.set('fuellings', AP_FUEL_MAP[filters.fuel]!);
  }
  if (filters.transmission && AP_TRANS_MAP[filters.transmission]) {
    params.set('transmission', AP_TRANS_MAP[filters.transmission]);
  }
  if (filters.drive && AP_DRIVE_MAP[filters.drive]) {
    params.set('drives', AP_DRIVE_MAP[filters.drive]);
  }
  if (filters.bodyType && AP_BODY_MAP[filters.bodyType]) {
    params.set('bodies', AP_BODY_MAP[filters.bodyType]);
  }
  if (filters.priceFrom !== null && filters.priceFrom > 0) {
    params.set('priceMin', String(filters.priceFrom));
  }
  if (filters.priceTo !== null && filters.priceTo > 0) {
    params.set('priceMax', String(filters.priceTo));
  }
  if (filters.yearFrom !== null && filters.yearFrom > 1900) {
    params.set('registerMin', String(filters.yearFrom));
  }
  if (filters.yearTo !== null && filters.yearTo > 1900) {
    params.set('registerMax', String(filters.yearTo));
  }
  if (filters.mileageFrom !== null && filters.mileageFrom >= 0) {
    params.set('mileageMin', String(filters.mileageFrom));
  }
  if (filters.mileageTo !== null && filters.mileageTo > 0) {
    params.set('mileageMax', String(filters.mileageTo));
  }
  if (filters.powerFromPs !== null && filters.powerFromPs > 0) {
    params.set('powerKwMin', String(Math.round(filters.powerFromPs / 1.35962)));
  }
  if (filters.powerToPs !== null && filters.powerToPs > 0) {
    params.set('powerKwMax', String(Math.round(filters.powerToPs / 1.35962)));
  }
  if (filters.excludeDamaged) {
    params.set('isAccidentFree', 'true');
  }

  // If user searches by model or engine text, fetch a larger page so post-filtering catches matches
  if (
    filters.model.trim() ||
    (filters.models && filters.models.length > 0) ||
    filters.engineType.trim()
  ) {
    params.set('take', '50');
  }

  const apiUrl = `${AUTOPARK_API_BASE}/vehicles?${params.toString()}`;
  const webUrl = `${webBase}#!/vehicles?order=${encodeURIComponent(
    AP_SORT_MAP[filters.sortBy] ?? 'Price-asc'
  )}`;

  try {
    const data = await fetchJson<AutoparkSearchResponse>(apiUrl, 12000);
    const items = data.items ?? [];
    const totalFound = data.total ?? items.length;

    const listings: CarListing[] = items.map((item) => {
      const make = safeStr(item.manufacturer?.name) || filters.make || '';
      const model = safeStr(item.model?.name) || filters.model || '';
      const ext = safeStr(item.modelExtension) || safeStr(item.variante);
      const subTitle = safeStr(item.subTitle);
      const title = [make, model, ext].filter(Boolean).join(' ').trim() || 'Fahrzeug';

      const rawPrice = item.consumerPrice?.totalPrice;
      const price =
        !item.consumerPrice?.priceOnRequest && typeof rawPrice === 'number' && rawPrice > 0
          ? Math.round(rawPrice)
          : null;
      const priceFormatted =
        price !== null ? `€ ${price.toLocaleString('de-AT')}` : 'Preis auf Anfrage';

      const { year, firstRegistration } = parseApReg(item.dateOfFirstRegistration);
      const kw = typeof item.kw === 'number' && item.kw > 0 ? Math.round(item.kw) : null;
      const ps =
        typeof item.hp === 'number' && item.hp > 0
          ? Math.round(item.hp)
          : kw !== null
            ? Math.round(kw * 1.35962)
            : null;

      const fuelLabel = safeStr(item.fuel?.name);
      const transLabel = safeStr(item.gearbox?.name);
      const vehicleUrl = `https://www.autopark.at/fahrzeugboerse/?view=vehicle-details&vehicle-id=${item.id}&index=0`;

      const images = (item.mediaItems ?? [])
        .slice(0, 8)
        .map((m) => safeStr(m.downloadUrl))
        .filter((u): u is string => u.length > 0)
        .map((u) => `${u}&w=720&h=540`);

      let isDamaged = false;
      let damageReason: string | null = null;
      if (item.isUnrepaired === true) {
        isDamaged = true;
        damageReason = 'Unreparierter Schaden';
      } else if (item.isAccidentFree === false) {
        isDamaged = true;
        damageReason = 'Nicht unfallfrei';
      }

      return {
        id: `autopark:${item.id}`,
        platform: 'autopark',
        platformName: 'Autopark.at',
        sources: [
          {
            platform: 'autopark',
            platformName: 'Autopark.at',
            externalId: String(item.id),
            url: vehicleUrl,
            price,
          },
        ],
        title,
        subtitle: subTitle || ext,
        make,
        model,
        variant: ext,
        price,
        priceFormatted,
        priceEvaluation: null,
        mileageKm: typeof item.mileage === 'number' ? item.mileage : null,
        year,
        firstRegistration,
        powerKw: kw,
        powerPs: ps,
        fuel: fuelLabel || 'k.A.',
        fuelNormalized: normalizeApFuel(fuelLabel),
        transmission: transLabel || 'k.A.',
        transmissionNormalized: normalizeApTrans(transLabel),
        drive: safeStr(item.driveMechanism),
        bodyType: safeStr(item.body?.name),
        color: safeStr(item.paintColor) || null,
        doors: typeof item.doorsCount === 'number' && item.doorsCount > 0 ? item.doorsCount : null,
        seats: typeof item.seatCount === 'number' && item.seatCount > 0 ? item.seatCount : null,
        engineDisplacementCcm:
          typeof item.cubicCapacity === 'number' && item.cubicCapacity > 0
            ? item.cubicCapacity
            : null,
        locationCity: safeStr(item.contact?.town),
        locationZip: safeStr(item.contact?.zip),
        locationState: '',
        sellerType: 'dealer',
        sellerName: safeStr(item.contact?.name) || 'Autopark Österreich',
        hasWarranty: Boolean(item.hasGuarantee),
        hasPickerl: Boolean(item.hasNewTechnicialInspection),
        isDamaged,
        damageReason,
        publishedAt: null,
        images,
        url: vehicleUrl,
        matchScore: 0,
      };
    });

    return {
      meta: {
        platform: 'autopark',
        platformName: 'Autopark.at',
        status: 'ok',
        totalFound,
        returnedCount: listings.length,
        durationMs: Date.now() - start,
        searchUrl: webUrl,
      },
      listings,
    };
  } catch (err) {
    return {
      meta: {
        platform: 'autopark',
        platformName: 'Autopark.at',
        status: 'error',
        totalFound: 0,
        returnedCount: 0,
        durationMs: Date.now() - start,
        searchUrl: webUrl,
        error: err instanceof Error ? err.message : String(err),
      },
      listings: [],
    };
  }
}

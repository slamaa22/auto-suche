import {
  CarListing,
  FuelType,
  PlatformResultMeta,
  SearchFilters,
  TransmissionType,
} from '../../shared/types.js';
import { resolveMake } from '../catalog.js';
import { fetchJson, normalizeText } from '../http.js';

interface BazarBrand {
  id: number;
  name: string;
}

interface BazarItem {
  id: number;
  path?: string;
  common?: {
    kind?: { id?: string; name?: string };
    title?: string;
    description?: string;
    location?: {
      zip?: string;
      municipality?: string;
      subCountry?: string;
    };
    price?: {
      price?: number | null;
    };
  };
  specific?: {
    section?: { id?: string; name?: string };
    brand?: { id?: number; name?: string };
    model?: { id?: number; name?: string };
    firstRegistration?: string;
    kmStand?: number | null;
    power?: number | null;
    fuel?: { id?: string; name?: string };
    transmission?: { id?: string; name?: string };
  };
  image?: {
    link?: string;
  } | null;
}

interface BazarResponse {
  totalElements?: number;
  content?: BazarItem[];
}

const BAZAR_FUEL_MAP: Partial<Record<FuelType, string>> = {
  benzin: 'GASOLINE',
  diesel: 'DIESEL',
  elektro: 'ELECTRO',
  'hybrid-benzin': 'HYBRID',
  'hybrid-diesel': 'HYBRID',
};

const BAZAR_TRANS_MAP: Record<TransmissionType, string> = {
  automatik: 'AUTOMATIC',
  schaltgetriebe: 'MANUAL',
};

const BAZAR_SECTION_MAP: Record<string, string> = {
  cabrio: 'CABRIOLET_ROADSTER',
  kleinwagen: 'SMALL_CAR',
  kombi: 'ESTATE_CAR',
  limousine: 'LIMOUSINE',
  suv: 'SUV',
  coupe: 'SPORT_CAR',
};

let bazarBrandsCache: Map<string, number> | null = null;
let bazarBrandsTimestamp = 0;

async function getBazarBrandId(makeInput: string): Promise<number | null> {
  if (!makeInput.trim()) return null;
  if (!bazarBrandsCache || Date.now() - bazarBrandsTimestamp > 60 * 60 * 1000) {
    try {
      const list = await fetchJson<BazarBrand[]>(
        'https://www.bazar.at/api/auto-moto/brands/AUTO',
        8000
      );
      const map = new Map<string, number>();
      for (const b of list) {
        if (b.name && b.id && b.id < 90000) {
          map.set(normalizeText(b.name), b.id);
        }
      }
      bazarBrandsCache = map;
      bazarBrandsTimestamp = Date.now();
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
    if (bazarBrandsCache.has(c)) return bazarBrandsCache.get(c)!;
    if (c === 'volkswagen' && bazarBrandsCache.has('vw')) return bazarBrandsCache.get('vw')!;
  }
  return null;
}

function normalizeBazarFuel(label: string): FuelType | 'other' {
  const l = label.toLowerCase();
  if (l.includes('hybrid')) return 'hybrid-benzin';
  if (l.includes('elektro')) return 'elektro';
  if (l.includes('diesel')) return 'diesel';
  if (l.includes('benzin')) return 'benzin';
  if (l.includes('gas')) return 'gas';
  return 'other';
}

function normalizeBazarTrans(label: string): TransmissionType | 'other' {
  const l = label.toLowerCase();
  if (l.includes('automatik')) return 'automatik';
  if (l.includes('schalt')) return 'schaltgetriebe';
  return 'other';
}

function parseFirstReg(raw?: string): { year: number | null; firstRegistration: string | null } {
  if (!raw) return { year: null, firstRegistration: null };
  const m = raw.match(/(\d{2})\.(\d{4})/);
  if (m) {
    return {
      year: Number.parseInt(m[2], 10),
      firstRegistration: `${m[1]}/${m[2]}`,
    };
  }
  const y = raw.match(/(\d{4})/);
  return {
    year: y ? Number.parseInt(y[1], 10) : null,
    firstRegistration: y ? y[1] : null,
  };
}

export async function searchBazar(
  filters: SearchFilters
): Promise<{ meta: PlatformResultMeta; listings: CarListing[] }> {
  const start = Date.now();
  const params = new URLSearchParams();
  params.set('size', '25');
  params.set('page', String(Math.max(0, (filters.page || 1) - 1)));

  const brandId = filters.make ? await getBazarBrandId(filters.make) : null;
  if (brandId !== null) {
    params.set('brandId', String(brandId));
  }

  const termParts: string[] = [];
  if (brandId === null && filters.make.trim()) termParts.push(filters.make.trim());
  if (filters.model.trim()) termParts.push(filters.model.trim());
  if (filters.engineType.trim()) termParts.push(filters.engineType.trim());
  if (termParts.length > 0) {
    params.set('term', termParts.join(' '));
  }

  if (filters.fuel && BAZAR_FUEL_MAP[filters.fuel]) {
    params.set('fuel', BAZAR_FUEL_MAP[filters.fuel]!);
  }
  if (filters.transmission && BAZAR_TRANS_MAP[filters.transmission]) {
    params.set('transmission', BAZAR_TRANS_MAP[filters.transmission]);
  }
  if (filters.bodyType && BAZAR_SECTION_MAP[filters.bodyType]) {
    params.set('section', BAZAR_SECTION_MAP[filters.bodyType]);
  }
  if (filters.priceFrom !== null && filters.priceFrom > 0) {
    params.set('price.from', String(filters.priceFrom));
  }
  if (filters.priceTo !== null && filters.priceTo > 0) {
    params.set('price.to', String(filters.priceTo));
  }
  if (filters.mileageFrom !== null && filters.mileageFrom >= 0) {
    params.set('kmStand.from', String(filters.mileageFrom));
  }
  if (filters.mileageTo !== null && filters.mileageTo > 0) {
    params.set('kmStand.to', String(filters.mileageTo));
  }
  if (filters.yearFrom !== null && filters.yearFrom > 1900) {
    params.set('firstRegistration.from', `01.${filters.yearFrom}`);
  }
  if (filters.yearTo !== null && filters.yearTo > 1900) {
    params.set('firstRegistration.to', `12.${filters.yearTo}`);
  }
  if (filters.powerFromPs !== null && filters.powerFromPs > 0) {
    params.set('power.from', String(Math.round(filters.powerFromPs / 1.35962)));
  }
  if (filters.powerToPs !== null && filters.powerToPs > 0) {
    params.set('power.to', String(Math.round(filters.powerToPs / 1.35962)));
  }
  if (filters.sellerType === 'private') {
    params.set('kind', 'PRIVATE');
  } else if (filters.sellerType === 'dealer') {
    params.set('kind', 'COMMERCIAL');
  }

  if (filters.sortBy === 'price_asc') {
    params.set('sort', 'sort.price,asc');
  } else if (filters.sortBy === 'price_desc') {
    params.set('sort', 'sort.price,desc');
  } else {
    params.set('sort', 'sort.date,desc');
  }

  const apiUrl = `https://www.bazar.at/api/article/l/01-auto/s?${params.toString()}`;
  const webUrl = `https://www.bazar.at/l/01-auto/s?${params.toString()}`;

  try {
    const data = await fetchJson<BazarResponse>(apiUrl, 12000);
    const items = data.content ?? [];
    const totalFound = data.totalElements ?? items.length;

    const listings: CarListing[] = items.map((item) => {
      const make = item.specific?.brand?.name || filters.make || '';
      const model = item.specific?.model?.name || filters.model || '';
      const rawTitle = item.common?.title?.trim() || 'Fahrzeug';
      const title =
        make && !normalizeText(rawTitle).includes(normalizeText(make))
          ? `${make} ${rawTitle}`
          : rawTitle;

      const rawPrice = item.common?.price?.price;
      const price = typeof rawPrice === 'number' && rawPrice > 0 ? Math.round(rawPrice) : null;
      const priceFormatted =
        price !== null ? `€ ${price.toLocaleString('de-AT')}` : 'Preis auf Anfrage';

      const { year, firstRegistration } = parseFirstReg(item.specific?.firstRegistration);
      const kw = typeof item.specific?.power === 'number' ? item.specific.power : null;
      const ps = kw !== null ? Math.round(kw * 1.35962) : null;

      const fuelLabel = item.specific?.fuel?.name || '';
      const transLabel = item.specific?.transmission?.name || '';
      const desc = item.common?.description || '';

      const url = item.path
        ? `https://www.bazar.at${item.path}`
        : `https://www.bazar.at/d/${item.id}`;

      const sellerKind = item.common?.kind?.id;
      const sellerType =
        sellerKind === 'PRIVATE'
          ? 'private'
          : sellerKind === 'COMMERCIAL'
            ? 'dealer'
            : 'unknown';

      const images = item.image?.link ? [item.image.link] : [];

      return {
        id: `bazar:${item.id}`,
        platform: 'bazar',
        platformName: 'Bazar.at',
        sources: [
          {
            platform: 'bazar',
            platformName: 'Bazar.at',
            externalId: String(item.id),
            url,
            price,
          },
        ],
        title,
        subtitle: desc,
        make,
        model,
        variant: rawTitle,
        price,
        priceFormatted,
        priceEvaluation: null,
        mileageKm: typeof item.specific?.kmStand === 'number' ? item.specific.kmStand : null,
        year,
        firstRegistration,
        powerKw: kw,
        powerPs: ps,
        fuel: fuelLabel || 'k.A.',
        fuelNormalized: normalizeBazarFuel(fuelLabel),
        transmission: transLabel || 'k.A.',
        transmissionNormalized: normalizeBazarTrans(transLabel),
        drive: '',
        bodyType: item.specific?.section?.name || '',
        color: null,
        doors: null,
        seats: null,
        engineDisplacementCcm: null,
        locationCity: item.common?.location?.municipality || '',
        locationZip: item.common?.location?.zip || '',
        locationState: item.common?.location?.subCountry || '',
        sellerType,
        sellerName: sellerType === 'private' ? 'Privatanbieter' : 'Gewerblicher Anbieter',
        hasWarranty: false,
        hasPickerl: /pickerl|§\s*57a/i.test(desc),
        isDamaged: false,
        damageReason: null,
        publishedAt: null,
        images,
        url,
        matchScore: 0,
      };
    });

    return {
      meta: {
        platform: 'bazar',
        platformName: 'Bazar.at',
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
        platform: 'bazar',
        platformName: 'Bazar.at',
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

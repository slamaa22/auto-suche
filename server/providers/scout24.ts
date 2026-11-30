import {
  CarListing,
  FuelType,
  PlatformId,
  PlatformResultMeta,
  PriceEvaluation,
  SearchFilters,
  TransmissionType,
} from '../../shared/types.js';
import { resolveMake, resolveModel } from '../catalog.js';
import { extractNextData, fetchText, slugify } from '../http.js';

const AS24_FUEL_MAP: Record<FuelType, string> = {
  benzin: 'B',
  diesel: 'D',
  elektro: 'E',
  'hybrid-benzin': '2',
  'hybrid-diesel': '3',
  gas: 'C',
  wasserstoff: 'H',
};

const AS24_GEAR_MAP: Record<TransmissionType, string> = {
  automatik: 'A',
  schaltgetriebe: 'M',
};

const AS24_DRIVE_MAP: Record<string, string> = {
  allrad: '4',
  front: 'F',
  heck: 'R',
};

const AS24_BODY_MAP: Record<string, string> = {
  kleinwagen: '1',
  cabrio: '2',
  coupe: '3',
  suv: '4',
  kombi: '5',
  limousine: '6',
  van: '12',
};

const AS24_SORT_MAP: Record<string, { sort: string; desc: string }> = {
  relevance: { sort: 'standard', desc: '0' },
  price_asc: { sort: 'price', desc: '0' },
  price_desc: { sort: 'price', desc: '1' },
  mileage_asc: { sort: 'mileage', desc: '0' },
  year_desc: { sort: 'year', desc: '1' },
  power_desc: { sort: 'power', desc: '1' },
  newest: { sort: 'age', desc: '1' },
};

interface As24Listing {
  id: string;
  url?: string;
  images?: string[];
  price?: {
    priceRaw?: number;
    priceFormatted?: string;
    priceEvaluation?: number;
  };
  vehicle?: {
    make?: string;
    model?: string;
    modelGroup?: string;
    variant?: string;
    motorTypeName?: string;
    modelVersionInput?: string;
    subtitle?: string;
    transmission?: string;
    fuel?: string;
    mileageInKm?: string;
    engineDisplacementInCCM?: string;
  };
  vehicleDetails?: Array<{
    data?: string;
    iconName?: string;
    ariaLabel?: string;
  }>;
  location?: {
    countryCode?: string;
    zip?: string;
    city?: string;
  };
  seller?: {
    type?: string;
    companyName?: string;
    contactName?: string;
  };
  tracking?: {
    firstRegistration?: string;
    mileage?: string;
    price?: string;
    priceLabel?: string;
  };
}

interface As24PageData {
  props?: {
    pageProps?: {
      numberOfResults?: number;
      listings?: As24Listing[];
    };
  };
}

export function inferAustrianStateFromZip(zip: string): string {
  const clean = zip.trim();
  if (!/^\d{4}$/.test(clean)) return '';
  const n = Number.parseInt(clean, 10);
  if (n >= 1000 && n <= 1999) return 'Wien';
  if (n >= 2000 && n <= 3999) return 'Niederösterreich';
  if (n >= 4000 && n <= 4999) return 'Oberösterreich';
  if (n >= 5000 && n <= 5999) return 'Salzburg';
  if (n >= 6700 && n <= 6999) return 'Vorarlberg';
  if (n >= 6000 && n <= 6699) return 'Tirol';
  if (n >= 7000 && n <= 7999) return 'Burgenland';
  if (n >= 8000 && n <= 8999) return 'Steiermark';
  if (n >= 9000 && n <= 9999) return 'Kärnten';
  return '';
}

function normalizeAs24Fuel(label: string): FuelType | 'other' {
  const l = label.toLowerCase();
  if (l.includes('elektro/benzin') || (l.includes('hybrid') && l.includes('benzin'))) {
    return 'hybrid-benzin';
  }
  if (l.includes('elektro/diesel') || (l.includes('hybrid') && l.includes('diesel'))) {
    return 'hybrid-diesel';
  }
  if (l.includes('hybrid')) return 'hybrid-benzin';
  if (l.includes('elektro')) return 'elektro';
  if (l.includes('diesel')) return 'diesel';
  if (l.includes('benzin')) return 'benzin';
  if (l.includes('gas') || l.includes('cng') || l.includes('lpg')) return 'gas';
  if (l.includes('wasserstoff')) return 'wasserstoff';
  return 'other';
}

function normalizeAs24Transmission(label: string): TransmissionType | 'other' {
  const l = label.toLowerCase();
  if (l.includes('automatik')) return 'automatik';
  if (l.includes('schalt')) return 'schaltgetriebe';
  return 'other';
}

function parseIntDigits(str?: string | null): number | null {
  if (!str) return null;
  const digits = str.replace(/[^\d]/g, '');
  if (!digits) return null;
  const n = Number.parseInt(digits, 10);
  return Number.isFinite(n) ? n : null;
}

function parsePower(details?: As24Listing['vehicleDetails']): { kw: number | null; ps: number | null } {
  const powerEntry = details?.find((d) => d.iconName === 'speedometer')?.data ?? '';
  const kwMatch = powerEntry.match(/(\d+)\s*kW/i);
  const psMatch = powerEntry.match(/(\d+)\s*PS/i);
  const kw = kwMatch ? Number.parseInt(kwMatch[1], 10) : null;
  const ps = psMatch
    ? Number.parseInt(psMatch[1], 10)
    : kw !== null
      ? Math.round(kw * 1.35962)
      : null;
  return { kw, ps };
}

function parseFirstReg(
  listing: As24Listing
): { year: number | null; firstRegistration: string | null } {
  const detailCal = listing.vehicleDetails?.find((d) => d.iconName === 'calendar')?.data ?? '';
  const trackReg = listing.tracking?.firstRegistration ?? '';
  const raw = detailCal || trackReg;
  const match = raw.match(/(\d{2})[/-](\d{4})/);
  if (match) {
    return {
      year: Number.parseInt(match[2], 10),
      firstRegistration: `${match[1]}/${match[2]}`,
    };
  }
  const yearMatch = raw.match(/(\d{4})/);
  if (yearMatch) {
    return {
      year: Number.parseInt(yearMatch[1], 10),
      firstRegistration: yearMatch[1],
    };
  }
  return { year: null, firstRegistration: null };
}

function mapPriceEvaluation(raw?: number): PriceEvaluation {
  if (raw === 1) return 'top';
  if (raw === 2) return 'good';
  if (raw === 3) return 'fair';
  return null;
}

export async function searchScout24(
  platform: Extract<PlatformId, 'autoscout24' | 'gebrauchtwagen'>,
  filters: SearchFilters
): Promise<{ meta: PlatformResultMeta; listings: CarListing[] }> {
  const start = Date.now();
  const isGw = platform === 'gebrauchtwagen';
  const baseDomain = isGw ? 'https://www.gebrauchtwagen.at' : 'https://www.autoscout24.at';
  const listPath = isGw ? '/angebote' : '/lst';
  const platformName = isGw ? 'Gebrauchtwagen.at' : 'AutoScout24.at';

  const resolvedMake = filters.make ? await resolveMake(filters.make) : null;
  const makeSlug = resolvedMake?.as24Slug ?? (filters.make ? slugify(filters.make) : '');
  const resolvedModel =
    filters.make && filters.model ? await resolveModel(filters.make, filters.model) : null;
  const modelSlug = resolvedModel?.as24Slug ?? (filters.model ? slugify(filters.model) : '');

  let pathSuffix = '';
  if (makeSlug) {
    pathSuffix += `/${encodeURIComponent(makeSlug)}`;
    if (modelSlug) {
      pathSuffix += `/${encodeURIComponent(modelSlug)}`;
    }
  }

  const params = new URLSearchParams();
  params.set('cy', 'A');
  params.set('atype', 'C');
  params.set('ustate', 'N,U');
  params.set('powertype', 'kw');
  params.set('page', String(Math.max(1, filters.page || 1)));

  const sortCfg = AS24_SORT_MAP[filters.sortBy] ?? AS24_SORT_MAP.relevance;
  params.set('sort', sortCfg.sort);
  params.set('desc', sortCfg.desc);

  if (filters.engineType.trim()) {
    params.set('version', filters.engineType.trim());
  }
  if (filters.fuel && AS24_FUEL_MAP[filters.fuel]) {
    params.set('fuel', AS24_FUEL_MAP[filters.fuel]);
  }
  if (filters.transmission && AS24_GEAR_MAP[filters.transmission]) {
    params.set('gear', AS24_GEAR_MAP[filters.transmission]);
  }
  if (filters.drive && AS24_DRIVE_MAP[filters.drive]) {
    params.set('drive', AS24_DRIVE_MAP[filters.drive]);
  }
  if (filters.bodyType && AS24_BODY_MAP[filters.bodyType]) {
    params.set('body', AS24_BODY_MAP[filters.bodyType]);
  }
  if (filters.priceFrom !== null && filters.priceFrom > 0) {
    params.set('pricefrom', String(filters.priceFrom));
  }
  if (filters.priceTo !== null && filters.priceTo > 0) {
    params.set('priceto', String(filters.priceTo));
  }
  if (filters.yearFrom !== null && filters.yearFrom > 1900) {
    params.set('fregfrom', String(filters.yearFrom));
  }
  if (filters.yearTo !== null && filters.yearTo > 1900) {
    params.set('fregto', String(filters.yearTo));
  }
  if (filters.mileageFrom !== null && filters.mileageFrom >= 0) {
    params.set('kmfrom', String(filters.mileageFrom));
  }
  if (filters.mileageTo !== null && filters.mileageTo > 0) {
    params.set('kmto', String(filters.mileageTo));
  }
  if (filters.powerFromPs !== null && filters.powerFromPs > 0) {
    params.set('powerfrom', String(Math.round(filters.powerFromPs / 1.35962)));
  }
  if (filters.powerToPs !== null && filters.powerToPs > 0) {
    params.set('powerto', String(Math.round(filters.powerToPs / 1.35962)));
  }
  if (filters.sellerType === 'dealer') {
    params.set('custtype', 'D');
  } else if (filters.sellerType === 'private') {
    params.set('custtype', 'P');
  }
  if (filters.zip.trim()) {
    params.set('zip', filters.zip.trim());
    params.set('zipr', '50');
  }

  const searchUrl = `${baseDomain}${listPath}${pathSuffix}?${params.toString()}`;

  try {
    const html = await fetchText(searchUrl, 12000);
    const data = extractNextData<As24PageData>(html);
    const pp = data?.props?.pageProps;
    const rawListings = pp?.listings ?? [];
    const totalFound = pp?.numberOfResults ?? rawListings.length;

    const listings: CarListing[] = rawListings.map((item) => {
      const v = item.vehicle ?? {};
      const make = v.make || resolvedMake?.label || filters.make || '';
      const model = v.model || v.modelGroup || resolvedModel?.label || filters.model || '';
      const version = v.modelVersionInput || v.variant || v.motorTypeName || '';
      const title = [make, model, version].filter(Boolean).join(' ').trim() || 'Fahrzeug';

      const price = typeof item.price?.priceRaw === 'number' ? item.price.priceRaw : null;
      const priceFormatted =
        item.price?.priceFormatted ||
        (price !== null ? `€ ${price.toLocaleString('de-AT')}` : 'Preis auf Anfrage');

      const mileageKm =
        parseIntDigits(item.tracking?.mileage) ?? parseIntDigits(v.mileageInKm);
      const { year, firstRegistration } = parseFirstReg(item);
      const { kw, ps } = parsePower(item.vehicleDetails);

      const fuelLabel = v.fuel || '';
      const transLabel = v.transmission || '';
      const ccm = parseIntDigits(v.engineDisplacementInCCM);

      const zip = item.location?.zip || '';
      const city = item.location?.city || '';
      const state = inferAustrianStateFromZip(zip);

      const isPrivate = item.seller?.type === 'Private';
      const isDealer = item.seller?.type === 'Dealer';
      const sellerType = isPrivate ? 'private' : isDealer ? 'dealer' : 'unknown';

      const fullUrl = item.url
        ? item.url.startsWith('http')
          ? item.url
          : `${baseDomain}${item.url}`
        : searchUrl;

      const images = (item.images ?? [])
        .slice(0, 8)
        .map((img) => img.replace(/\/\d+x\d+\.webp$/, '/720x540.webp'));

      return {
        id: `${platform}:${item.id}`,
        platform,
        platformName,
        sources: [
          {
            platform,
            platformName,
            externalId: item.id,
            url: fullUrl,
            price,
          },
        ],
        title,
        subtitle: v.subtitle || '',
        make,
        model,
        variant: version,
        price,
        priceFormatted,
        priceEvaluation: mapPriceEvaluation(item.price?.priceEvaluation),
        mileageKm,
        year,
        firstRegistration,
        powerKw: kw,
        powerPs: ps,
        fuel: fuelLabel || 'k.A.',
        fuelNormalized: normalizeAs24Fuel(fuelLabel),
        transmission: transLabel || 'k.A.',
        transmissionNormalized: normalizeAs24Transmission(transLabel),
        drive: '',
        bodyType: '',
        color: null,
        doors: null,
        seats: null,
        engineDisplacementCcm: ccm,
        locationCity: city,
        locationZip: zip,
        locationState: state,
        sellerType,
        sellerName: item.seller?.companyName || (isPrivate ? 'Privatanbieter' : null),
        hasWarranty: isDealer,
        hasPickerl: false,
        isDamaged: false,
        damageReason: null,
        publishedAt: null,
        images,
        url: fullUrl,
        matchScore: 0,
      };
    });

    return {
      meta: {
        platform,
        platformName,
        status: 'ok',
        totalFound,
        returnedCount: listings.length,
        durationMs: Date.now() - start,
        searchUrl,
      },
      listings,
    };
  } catch (err) {
    return {
      meta: {
        platform,
        platformName,
        status: 'error',
        totalFound: 0,
        returnedCount: 0,
        durationMs: Date.now() - start,
        searchUrl,
        error: err instanceof Error ? err.message : String(err),
      },
      listings: [],
    };
  }
}

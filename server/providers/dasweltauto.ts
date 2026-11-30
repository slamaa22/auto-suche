import {
  CarListing,
  FuelType,
  PlatformResultMeta,
  SearchFilters,
  TransmissionType,
} from '../../shared/types.js';
import { AUSTRIAN_REGIONS, resolveMake, resolveModel } from '../catalog.js';
import { fetchJson, slugify } from '../http.js';

const DWA_FUEL_MAP: Record<FuelType, string> = {
  benzin: 'benzin',
  diesel: 'diesel',
  elektro: 'elektro',
  gas: 'erdgas',
  'hybrid-benzin': 'plug-in-hyb-benzin',
  'hybrid-diesel': 'plug-in-hyb-diesel',
  wasserstoff: 'andere',
};

const DWA_TRANSMISSION_MAP: Record<TransmissionType, string> = {
  automatik: 'A',
  schaltgetriebe: 'S',
};

const DWA_DRIVE_MAP: Record<string, string> = {
  allrad: 'A',
  front: 'F',
  heck: 'H',
};

const DWA_BODY_MAP: Record<string, string> = {
  limousine: 'limousine',
  kombi: 'kombi',
  van: 'van',
  suv: 'suv',
  coupe: 'coupe',
  cabrio: 'cabrio',
  kleinwagen: 'limousine',
};

const DWA_SORT_MAP: Record<string, { sortBy: string; sortAscending: string } | null> = {
  price_asc: { sortBy: 'price', sortAscending: 'true' },
  price_desc: { sortBy: 'price', sortAscending: 'false' },
  mileage_asc: { sortBy: 'mileage', sortAscending: 'true' },
  year_desc: { sortBy: 'initialRegistration', sortAscending: 'false' },
  power_desc: { sortBy: 'powerPs', sortAscending: 'false' },
  newest: null,
  relevance: null,
};

interface DwaItem {
  id: {
    dealerIdNumber: number;
    fiveDigitsVehicleId: string;
  };
  imageUrls?: string[];
  price?: number;
  powerPs?: number;
  powerKw?: number;
  modelVariant?: string;
  mileage?: number;
  registration?: string;
  brand?: string;
  nameLabel?: string;
  variantLabel?: string;
  fuelText?: string;
  gearTypeText?: string;
  driveText?: string;
  bodyType?: string;
  numberOfDoors?: number;
  seatingCapacity?: number;
  warranty?: string | null;
  gwPlus?: boolean | null;
  dealer?: {
    name?: string;
    city?: string;
    postalCode?: string;
  };
}

interface DwaSearchResponse {
  count?: number;
  prettyUrl?: string;
  resultListPage?: {
    content?: DwaItem[];
  };
}

function normalizeDwaFuel(label: string): FuelType | 'other' {
  const l = label.toLowerCase();
  if (l.includes('hybrid') && l.includes('diesel')) return 'hybrid-diesel';
  if (l.includes('hybrid')) return 'hybrid-benzin';
  if (l.includes('elektro')) return 'elektro';
  if (l.includes('diesel')) return 'diesel';
  if (l.includes('benzin')) return 'benzin';
  if (l.includes('gas')) return 'gas';
  return 'other';
}

function normalizeDwaTransmission(label: string): TransmissionType | 'other' {
  const l = label.toLowerCase();
  if (l.includes('automatik') || l.includes('dsg') || l.includes('tiptronic')) return 'automatik';
  if (l.includes('schalt')) return 'schaltgetriebe';
  return 'other';
}

function formatReg(reg?: string): { year: number | null; firstRegistration: string | null } {
  if (!reg) return { year: null, firstRegistration: null };
  const iso = reg.match(/^(\d{4})-(\d{2})/);
  if (iso) {
    return {
      year: Number.parseInt(iso[1], 10),
      firstRegistration: `${iso[2]}/${iso[1]}`,
    };
  }
  const y = reg.match(/(\d{4})/);
  return {
    year: y ? Number.parseInt(y[1], 10) : null,
    firstRegistration: y ? y[1] : null,
  };
}

export async function searchDasWeltAuto(
  filters: SearchFilters
): Promise<{ meta: PlatformResultMeta; listings: CarListing[] }> {
  const start = Date.now();
  const publicSearchUrl = 'https://www.dasweltauto.at/s';

  if (filters.sellerType === 'private') {
    return {
      meta: {
        platform: 'dasweltauto',
        platformName: 'Das WeltAuto',
        status: 'skipped',
        totalFound: 0,
        returnedCount: 0,
        durationMs: Date.now() - start,
        searchUrl: publicSearchUrl,
        error: 'Nur Händlerfahrzeuge (Privat-Filter aktiv)',
      },
      listings: [],
    };
  }

  const resolvedMake = filters.make ? await resolveMake(filters.make) : null;
  const brandSlug =
    resolvedMake?.dwaSlug ?? (filters.make ? slugify(filters.make) : '');
  const resolvedModel =
    filters.make && filters.model ? await resolveModel(filters.make, filters.model) : null;

  const params = new URLSearchParams();
  params.set('page', String(Math.max(1, filters.page || 1)));
  params.set('pageSize', filters.engineType.trim() ? '36' : '24');

  if (resolvedModel?.dwaSlug) {
    params.set('models', resolvedModel.dwaSlug);
  }
  if (filters.fuel && DWA_FUEL_MAP[filters.fuel]) {
    params.set('fuelType', DWA_FUEL_MAP[filters.fuel]);
  }
  if (filters.transmission && DWA_TRANSMISSION_MAP[filters.transmission]) {
    params.set('transmission', DWA_TRANSMISSION_MAP[filters.transmission]);
  }
  if (filters.drive && DWA_DRIVE_MAP[filters.drive]) {
    params.set('drive', DWA_DRIVE_MAP[filters.drive]);
  }
  if (filters.bodyType && DWA_BODY_MAP[filters.bodyType]) {
    params.set('bodyTypes', DWA_BODY_MAP[filters.bodyType]);
  }
  if (filters.priceFrom !== null && filters.priceFrom > 0) {
    params.set('minPrice', String(filters.priceFrom));
  }
  if (filters.priceTo !== null && filters.priceTo > 0) {
    params.set('maxPrice', String(filters.priceTo));
  }
  if (filters.yearFrom !== null && filters.yearFrom > 1900) {
    params.set('fromInitialRegistrationYear', String(filters.yearFrom));
  }
  if (filters.yearTo !== null && filters.yearTo > 1900) {
    params.set('toInitialRegistrationYear', String(filters.yearTo));
  }
  if (filters.mileageFrom !== null && filters.mileageFrom >= 0) {
    params.set('minMileage', String(filters.mileageFrom));
  }
  if (filters.mileageTo !== null && filters.mileageTo > 0) {
    params.set('maxMileage', String(filters.mileageTo));
  }
  if (filters.powerFromPs !== null && filters.powerFromPs > 0) {
    params.set('minPowerPs', String(filters.powerFromPs));
  }
  if (filters.powerToPs !== null && filters.powerToPs > 0) {
    params.set('maxPowerPs', String(filters.powerToPs));
  }
  if (filters.region) {
    const reg = AUSTRIAN_REGIONS.find((r) => r.id === filters.region);
    if (reg) params.set('region', reg.dwaSlug);
  }

  const sortCfg = DWA_SORT_MAP[filters.sortBy];
  if (sortCfg) {
    params.set('sortBy', sortCfg.sortBy);
    params.set('sortAscending', sortCfg.sortAscending);
  }

  const pathPart = brandSlug ? `/${encodeURIComponent(brandSlug)}` : '';
  const apiUrl = `https://www.dasweltauto.at/api/locales/de_at/vehicles/search${pathPart}?${params.toString()}`;
  const webUrl = `https://www.dasweltauto.at/s${pathPart}?${params.toString()}`;

  try {
    const data = await fetchJson<DwaSearchResponse>(apiUrl, 12000);
    const items = data.resultListPage?.content ?? [];
    const totalFound = data.count ?? items.length;

    const listings: CarListing[] = items.map((item) => {
      const vid = `${item.id.dealerIdNumber}${item.id.fiveDigitsVehicleId}`;
      const vehicleUrl = `https://www.dasweltauto.at/vehicle/${vid}`;

      const brandLabel = item.brand || resolvedMake?.label || filters.make || '';
      const modelLabel = item.nameLabel || resolvedModel?.label || filters.model || '';
      const variantLabel = item.variantLabel || item.modelVariant || '';
      const title = [brandLabel, modelLabel, variantLabel].filter(Boolean).join(' ').trim();

      const price = typeof item.price === 'number' ? Math.round(item.price) : null;
      const priceFormatted =
        price !== null ? `€ ${price.toLocaleString('de-AT')}` : 'Preis auf Anfrage';
      const { year, firstRegistration } = formatReg(item.registration);

      const city = item.dealer?.city || '';
      const zip = item.dealer?.postalCode || '';
      const regionObj = filters.region
        ? AUSTRIAN_REGIONS.find((r) => r.id === filters.region)
        : undefined;

      return {
        id: `dasweltauto:${vid}`,
        platform: 'dasweltauto',
        platformName: 'Das WeltAuto',
        sources: [
          {
            platform: 'dasweltauto',
            platformName: 'Das WeltAuto',
            externalId: vid,
            url: vehicleUrl,
            price,
          },
        ],
        title: title || 'Fahrzeug',
        subtitle: item.modelVariant || '',
        make: brandLabel,
        model: modelLabel,
        variant: variantLabel,
        price,
        priceFormatted,
        priceEvaluation: null,
        mileageKm: typeof item.mileage === 'number' ? item.mileage : null,
        year,
        firstRegistration,
        powerKw: typeof item.powerKw === 'number' ? item.powerKw : null,
        powerPs: typeof item.powerPs === 'number' ? item.powerPs : null,
        fuel: item.fuelText || 'k.A.',
        fuelNormalized: normalizeDwaFuel(item.fuelText || ''),
        transmission: item.gearTypeText || 'k.A.',
        transmissionNormalized: normalizeDwaTransmission(item.gearTypeText || ''),
        drive: item.driveText || '',
        bodyType: item.bodyType || '',
        color: null,
        doors: typeof item.numberOfDoors === 'number' ? item.numberOfDoors : null,
        seats: typeof item.seatingCapacity === 'number' ? item.seatingCapacity : null,
        engineDisplacementCcm: null,
        locationCity: city,
        locationZip: zip,
        locationState: regionObj?.label ?? '',
        sellerType: 'dealer',
        sellerName: item.dealer?.name || 'Das WeltAuto Partner',
        hasWarranty: Boolean(item.warranty || item.gwPlus),
        hasPickerl: true,
        isDamaged: false,
        damageReason: null,
        publishedAt: null,
        images: (item.imageUrls ?? []).slice(0, 8),
        url: vehicleUrl,
        matchScore: 0,
      };
    });

    return {
      meta: {
        platform: 'dasweltauto',
        platformName: 'Das WeltAuto',
        status: 'ok',
        totalFound,
        returnedCount: listings.length,
        durationMs: Date.now() - start,
        searchUrl: data.prettyUrl
          ? `https://www.dasweltauto.at${data.prettyUrl}`
          : webUrl,
      },
      listings,
    };
  } catch (err) {
    return {
      meta: {
        platform: 'dasweltauto',
        platformName: 'Das WeltAuto',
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

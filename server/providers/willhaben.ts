import {
  CarListing,
  FuelType,
  PlatformResultMeta,
  PriceEvaluation,
  SearchFilters,
  TransmissionType,
} from '../../shared/types.js';
import { AUSTRIAN_REGIONS, resolveMake, resolveModel } from '../catalog.js';
import { extractNextData, fetchText } from '../http.js';

const WH_FUEL_MAP: Record<FuelType, string> = {
  benzin: '100001',
  diesel: '100003',
  elektro: '100004',
  gas: '100011',
  'hybrid-benzin': '100013',
  'hybrid-diesel': '100022',
  wasserstoff: '110000',
};

const WH_BODY_MAP: Record<string, string> = {
  cabrio: '2',
  kleinwagen: '4',
  kombi: '5',
  limousine: '6',
  coupe: '9',
  suv: '10',
  van: '12',
};

const WH_DRIVE_MAP: Record<string, string> = {
  heck: '1',
  allrad: '2',
  front: '3',
};

const WH_TRANSMISSION_MAP: Record<TransmissionType, string> = {
  schaltgetriebe: '180001',
  automatik: '180004',
};

const WH_SORT_MAP: Record<string, string> = {
  newest: '1',
  price_asc: '3',
  price_desc: '4',
  mileage_asc: '5',
  relevance: '7',
  year_desc: '8',
  power_desc: '7',
};

interface WhAd {
  id: string;
  description?: string;
  attributes?: {
    attribute?: Array<{ name?: string; values?: string[] }>;
  };
  advertImageList?: {
    advertImage?: Array<{ mainImageUrl?: string; referenceImageUrl?: string }>;
  };
  advertiserInfo?: {
    label?: string;
  };
}

interface WhSearchPageData {
  props?: {
    pageProps?: {
      searchResult?: {
        rowsFound?: number;
        advertSummaryList?: {
          advertSummary?: WhAd[];
        };
      };
    };
  };
}

function getAttr(attrs: Map<string, string[]>, key: string): string {
  return attrs.get(key)?.[0] ?? '';
}

function normalizeWhFuel(label: string): FuelType | 'other' {
  const l = label.toLowerCase();
  if (l.includes('elektro') && l.includes('benzin')) return 'hybrid-benzin';
  if (l.includes('elektro') && l.includes('diesel')) return 'hybrid-diesel';
  if (l.includes('hybrid')) return 'hybrid-benzin';
  if (l.includes('elektro')) return 'elektro';
  if (l.includes('diesel')) return 'diesel';
  if (l.includes('benzin')) return 'benzin';
  if (l.includes('gas') || l.includes('cng') || l.includes('lpg')) return 'gas';
  if (l.includes('wasserstoff')) return 'wasserstoff';
  return 'other';
}

function normalizeWhTransmission(label: string): TransmissionType | 'other' {
  const l = label.toLowerCase();
  if (l.includes('automatik')) return 'automatik';
  if (l.includes('schalt')) return 'schaltgetriebe';
  return 'other';
}

export async function searchWillhaben(
  filters: SearchFilters
): Promise<{ meta: PlatformResultMeta; listings: CarListing[] }> {
  const start = Date.now();
  const params = new URLSearchParams();
  params.set('rows', '30');
  params.set('page', String(Math.max(1, filters.page || 1)));
  params.set('sort', WH_SORT_MAP[filters.sortBy] ?? '7');

  const keywordParts: string[] = [];

  const resolvedMake = filters.make ? await resolveMake(filters.make) : null;
  if (resolvedMake?.willhabenId) {
    params.set('CAR_MODEL/MAKE', resolvedMake.willhabenId);
  } else if (filters.make.trim()) {
    keywordParts.push(filters.make.trim());
  }

  const resolvedModel =
    filters.make && filters.model ? await resolveModel(filters.make, filters.model) : null;
  if (resolvedModel?.willhabenId) {
    params.set('CAR_MODEL/MODEL', resolvedModel.willhabenId);
  } else if (filters.model.trim()) {
    keywordParts.push(filters.model.trim());
  }

  if (filters.engineType.trim()) {
    keywordParts.push(filters.engineType.trim());
  }

  if (keywordParts.length > 0) {
    params.set('keyword', keywordParts.join(' '));
  }

  if (filters.fuel && WH_FUEL_MAP[filters.fuel]) {
    params.set('ENGINE/FUEL', WH_FUEL_MAP[filters.fuel]);
  }
  if (filters.transmission && WH_TRANSMISSION_MAP[filters.transmission]) {
    params.set('TRANSMISSION', WH_TRANSMISSION_MAP[filters.transmission]);
  }
  if (filters.drive && WH_DRIVE_MAP[filters.drive]) {
    params.set('WHEEL_DRIVE', WH_DRIVE_MAP[filters.drive]);
  }
  if (filters.bodyType && WH_BODY_MAP[filters.bodyType]) {
    params.set('CAR_TYPE', WH_BODY_MAP[filters.bodyType]);
  }
  if (filters.priceFrom !== null && filters.priceFrom > 0) {
    params.set('PRICE_FROM', String(filters.priceFrom));
  }
  if (filters.priceTo !== null && filters.priceTo > 0) {
    params.set('PRICE_TO', String(filters.priceTo));
  }
  if (filters.yearFrom !== null && filters.yearFrom > 1900) {
    params.set('YEAR_MODEL_FROM', String(filters.yearFrom));
  }
  if (filters.yearTo !== null && filters.yearTo > 1900) {
    params.set('YEAR_MODEL_TO', String(filters.yearTo));
  }
  if (filters.mileageFrom !== null && filters.mileageFrom >= 0) {
    params.set('MILEAGE_FROM', String(filters.mileageFrom));
  }
  if (filters.mileageTo !== null && filters.mileageTo > 0) {
    params.set('MILEAGE_TO', String(filters.mileageTo));
  }
  if (filters.powerFromPs !== null && filters.powerFromPs > 0) {
    params.set('ENGINEEFFECT_FROM', String(Math.round(filters.powerFromPs / 1.35962)));
  }
  if (filters.powerToPs !== null && filters.powerToPs > 0) {
    params.set('ENGINEEFFECT_TO', String(Math.round(filters.powerToPs / 1.35962)));
  }
  if (filters.region) {
    const reg = AUSTRIAN_REGIONS.find((r) => r.id === filters.region);
    if (reg) params.set('areaId', reg.willhabenAreaId);
  }
  if (filters.sellerType === 'dealer') {
    params.set('DEALER', '0');
  } else if (filters.sellerType === 'private') {
    params.set('DEALER', '1');
  }
  if (filters.onlyWithPickerl) {
    params.set('CONDITION_REPORT', '1');
  }
  if (filters.excludeDamaged) {
    // Include all valid roadworthy conditions, excluding 30 (Unfallwagen)
    for (const cond of ['20', '50', '10', '91', '40', '93']) {
      params.append('MOTOR_CONDITION', cond);
    }
  }

  const searchUrl = `https://www.willhaben.at/iad/gebrauchtwagen/auto/gebrauchtwagenboerse?${params.toString()}`;

  try {
    const html = await fetchText(searchUrl, 12000);
    const data = extractNextData<WhSearchPageData>(html);
    const sr = data?.props?.pageProps?.searchResult;
    const rawAds = sr?.advertSummaryList?.advertSummary ?? [];
    const totalFound = sr?.rowsFound ?? rawAds.length;

    const listings: CarListing[] = rawAds.map((ad) => {
      const attrs = new Map<string, string[]>();
      for (const a of ad.attributes?.attribute ?? []) {
        if (a.name && a.values) attrs.set(a.name, a.values);
      }

      const heading = getAttr(attrs, 'HEADING') || ad.description || 'Fahrzeug';
      const priceNum = Number.parseFloat(getAttr(attrs, 'PRICE/AMOUNT') || getAttr(attrs, 'PRICE'));
      const price = Number.isFinite(priceNum) ? Math.round(priceNum) : null;
      const priceFormatted =
        getAttr(attrs, 'PRICE_FOR_DISPLAY') ||
        (price !== null ? `€ ${price.toLocaleString('de-AT')}` : 'Preis auf Anfrage');

      const mileageNum = Number.parseInt(getAttr(attrs, 'MILEAGE'), 10);
      const mileageKm = Number.isFinite(mileageNum) ? mileageNum : null;

      const yearNum = Number.parseInt(getAttr(attrs, 'YEAR_MODEL'), 10);
      const year = Number.isFinite(yearNum) ? yearNum : null;

      const kwNum = Number.parseInt(getAttr(attrs, 'ENGINE/EFFECT'), 10);
      const powerKw = Number.isFinite(kwNum) ? kwNum : null;
      const powerPs = powerKw !== null ? Math.round(powerKw * 1.35962) : null;

      const fuelLabel = getAttr(attrs, 'ENGINE/FUEL_RESOLVED') || '';
      const transLabel = getAttr(attrs, 'TRANSMISSION_RESOLVED') || '';
      const driveLabel = getAttr(attrs, 'WHEEL_DRIVE_RESOLVED') || '';
      const bodyLabel = getAttr(attrs, 'CAR_TYPE_RESOLVED') || '';

      const isPrivate = getAttr(attrs, 'ISPRIVATE') === '1';
      const orgName = getAttr(attrs, 'ORGNAME');
      const sellerType = getAttr(attrs, 'ISPRIVATE')
        ? isPrivate
          ? 'private'
          : 'dealer'
        : 'unknown';

      const seoUrl = getAttr(attrs, 'SEO_URL');
      const adId = getAttr(attrs, 'ADID') || ad.id;
      const url = seoUrl
        ? `https://www.willhaben.at/iad/${seoUrl.replace(/^\/+/, '')}`
        : `https://www.willhaben.at/iad/object?adId=${adId}`;

      const images: string[] = [];
      const allImgRaw = getAttr(attrs, 'ALL_IMAGE_URLS');
      if (allImgRaw) {
        for (const p of allImgRaw.split(';').slice(0, 8)) {
          if (p.trim()) {
            images.push(`https://cache.willhaben.at/mmo/${p.trim()}`);
          }
        }
      }
      if (images.length === 0) {
        for (const img of ad.advertImageList?.advertImage ?? []) {
          const u = img.mainImageUrl || img.referenceImageUrl;
          if (u) images.push(u);
        }
      }

      const publishedMs = Number.parseInt(getAttr(attrs, 'PUBLISHED'), 10);
      const publishedStr = getAttr(attrs, 'PUBLISHED_String');
      const publishedAt = Number.isFinite(publishedMs)
        ? new Date(publishedMs).toISOString()
        : publishedStr || null;

      const ccmNum = Number.parseInt(getAttr(attrs, 'ENGINEVOLUME'), 10);
      const doorsNum = Number.parseInt(getAttr(attrs, 'NO_OF_DOORS'), 10);
      const seatsNum = Number.parseInt(getAttr(attrs, 'NOOFSEATS'), 10);

      const hasWarranty =
        getAttr(attrs, 'WARRANTY_RESOLVED') === 'Ja' ||
        getAttr(attrs, 'WARRANTY') === '1' ||
        ad.advertiserInfo?.label === 'Gewährleistung';
      const hasPickerl = getAttr(attrs, 'CONDITION_REPORT') === '1';
      const conditionCode = getAttr(attrs, 'CONDITION');
      const conditionResolved = getAttr(attrs, 'CONDITION_RESOLVED');
      const isDamaged =
        conditionCode === '30' || conditionResolved.toLowerCase() === 'unfallwagen';
      const damageReason = isDamaged ? 'Unfallwagen (Willhaben)' : null;

      const priceEval: PriceEvaluation = null;

      return {
        id: `willhaben:${adId}`,
        platform: 'willhaben',
        platformName: 'Willhaben.at',
        sources: [
          {
            platform: 'willhaben',
            platformName: 'Willhaben.at',
            externalId: adId,
            url,
            price,
          },
        ],
        title: heading,
        subtitle: conditionResolved || '',
        make: resolvedMake?.label || filters.make || '',
        model: resolvedModel?.label || filters.model || '',
        variant: heading,
        price,
        priceFormatted,
        priceEvaluation: priceEval,
        mileageKm,
        year,
        firstRegistration: year ? String(year) : null,
        powerKw,
        powerPs,
        fuel: fuelLabel || 'k.A.',
        fuelNormalized: normalizeWhFuel(fuelLabel),
        transmission: transLabel || 'k.A.',
        transmissionNormalized: normalizeWhTransmission(transLabel),
        drive: driveLabel,
        bodyType: bodyLabel,
        color: getAttr(attrs, 'COLOR_RESOLVED') || null,
        doors: Number.isFinite(doorsNum) ? doorsNum : null,
        seats: Number.isFinite(seatsNum) ? seatsNum : null,
        engineDisplacementCcm: Number.isFinite(ccmNum) ? ccmNum : null,
        locationCity: getAttr(attrs, 'LOCATION') || '',
        locationZip: getAttr(attrs, 'POSTCODE') || '',
        locationState: getAttr(attrs, 'STATE') || '',
        sellerType,
        sellerName: orgName || (isPrivate ? 'Privatanbieter' : null),
        hasWarranty,
        hasPickerl,
        isDamaged,
        damageReason,
        publishedAt,
        images,
        url,
        matchScore: 0,
      };
    });

    return {
      meta: {
        platform: 'willhaben',
        platformName: 'Willhaben.at',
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
        platform: 'willhaben',
        platformName: 'Willhaben.at',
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

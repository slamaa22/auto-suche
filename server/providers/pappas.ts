import {
  BodyType,
  CarListing,
  FuelType,
  PlatformResultMeta,
  SearchFilters,
  TransmissionType,
} from '../../shared/types.js';
import { AUSTRIAN_REGIONS, resolveMake } from '../catalog.js';
import { fetchText, normalizeText } from '../http.js';

const PAPPAS_BASE_URL = 'https://www.pappas.at/gebrauchtwagen/pkw';

const PAPPAS_FUEL_MAP: Partial<Record<FuelType, string>> = {
  benzin: 'combustion-petrol',
  diesel: 'combustion-diesel',
  elektro: 'electric-electric',
  'hybrid-benzin': 'hybrid-petrol',
  'hybrid-diesel': 'hybrid-diesel',
};

const PAPPAS_CATEGORY_MAP: Partial<Record<BodyType, string>> = {
  kleinwagen: '38',
  cabrio: '37',
  limousine: '48',
  coupe: '1272',
  kombi: '39',
  suv: '49',
  van: '50',
};

const PAPPAS_REGION_MAP: Record<string, string> = {
  niederoesterreich: '182',
  oberoesterreich: '186',
  salzburg: '180',
  steiermark: '188',
  tirol: '189',
  wien: '192',
};

const PAPPAS_SORT_MAP: Record<string, string> = {
  price_asc: 'price-actual|asc',
  price_desc: 'price-actual|desc',
  mileage_asc: 'mileage-actual|asc',
  year_desc: 'first-registration|desc',
  power_desc: 'engine-power-actual|desc',
  newest: 'stock-entrance|desc',
  relevance: 'stock-entrance|desc',
};

const FALLBACK_PAPPAS_MAKES: Record<string, string> = {
  'mercedes benz': '25',
  amg: '1371',
  smart: '60',
  kia: '26',
  jeep: '203',
  'alfa romeo': '194',
  citroen: '21403',
  'aston martin': '200',
  bmw: '6622',
  ford: '183',
  mazda: '197',
  porsche: '193',
  dacia: '139356',
  renault: '11293',
  volkswagen: '36467',
  vw: '36467',
};

interface PappasTaxonomyCache {
  makes: Map<string, string>;
  series: Map<string, string>;
  timestamp: number;
}

let pappasCache: PappasTaxonomyCache | null = null;

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&uuml;/gi, 'ü')
    .replace(/&Uuml;/gi, 'Ü')
    .replace(/&ouml;/gi, 'ö')
    .replace(/&Ouml;/gi, 'Ö')
    .replace(/&auml;/gi, 'ä')
    .replace(/&Auml;/gi, 'Ä')
    .replace(/&szlig;/gi, 'ß')
    .replace(/&reg;/gi, '')
    .replace(/&#(\d+);/g, (_m, code) => String.fromCharCode(Number(code)));
}

function stripTags(input: string): string {
  return decodeHtmlEntities(input.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

async function getPappasTaxonomy(): Promise<PappasTaxonomyCache> {
  if (pappasCache && Date.now() - pappasCache.timestamp < 60 * 60 * 1000) {
    return pappasCache;
  }

  const makes = new Map<string, string>(Object.entries(FALLBACK_PAPPAS_MAKES));
  const series = new Map<string, string>();

  try {
    const html = await fetchText(PAPPAS_BASE_URL, 9000);
    const inputRegex =
      /name="(make|series)\[\]"[^>]*value="([^"]+)"[\s\S]{0,400}?<label[^>]*>([\s\S]*?)<\/label>/g;
    let m: RegExpExecArray | null;
    while ((m = inputRegex.exec(html)) !== null) {
      const kind = m[1];
      const val = m[2].trim();
      const label = normalizeText(stripTags(m[3]));
      if (!val || !label) continue;
      if (kind === 'make') {
        makes.set(label, val);
        if (label === 'volkswagen') makes.set('vw', val);
        if (label === 'mercedes benz') makes.set('mercedes', val);
      } else if (kind === 'series') {
        series.set(label, val);
      }
    }
  } catch {
    // Fallback map remains active
  }

  pappasCache = { makes, series, timestamp: Date.now() };
  return pappasCache;
}

function normalizePappasFuel(label: string): FuelType | 'other' {
  const l = label.toLowerCase();
  if (l.includes('hybrid') && l.includes('diesel')) return 'hybrid-diesel';
  if (l.includes('hybrid')) return 'hybrid-benzin';
  if (l.includes('elektro')) return 'elektro';
  if (l.includes('diesel')) return 'diesel';
  if (l.includes('benzin')) return 'benzin';
  return 'other';
}

function inferTransmissionFromText(text: string): {
  label: string;
  normalized: TransmissionType | 'other';
} {
  const l = text.toLowerCase();
  if (
    /\b(automatik|dsg|tiptronic|steptronic|7g-tronic|8g-dct|9g-tronic|7g-dct|e-cvt|cvt|s tronic|powershift|edt|dct)\b/.test(
      l
    )
  ) {
    return { label: 'Automatik', normalized: 'automatik' };
  }
  if (/\b(schaltgetriebe|6-gang|5-gang|manuell)\b/.test(l)) {
    return { label: 'Schaltgetriebe', normalized: 'schaltgetriebe' };
  }
  return { label: 'k.A.', normalized: 'other' };
}

function parsePappasCards(
  html: string,
  filters: SearchFilters,
  regionLabel: string
): { totalFound: number; listings: CarListing[] } {
  const totalMatch = html.match(/(\d[\d.]*)\s*Fahrzeuge anzeigen/);
  const totalFound = totalMatch
    ? Number.parseInt(totalMatch[1].replace(/\./g, ''), 10)
    : 0;

  const chunks = html.split('<li class="product-grid__content-item"').slice(1);
  const listings: CarListing[] = [];

  for (const chunk of chunks) {
    if (!chunk.includes('class="vehicle-teaser__content-title"')) continue;

    const hrefMatch = chunk.match(/<a[^>]+href="([^"]+)"[^>]*class="stretch-link__link"/);
    const titleMatch = chunk.match(
      /<h2[^>]*class="vehicle-teaser__content-title"[^>]*>([\s\S]*?)<\/h2>/
    );
    if (!hrefMatch || !titleMatch) continue;

    const relUrl = decodeHtmlEntities(hrefMatch[1]);
    const url = relUrl.startsWith('http') ? relUrl : `https://www.pappas.at${relUrl}`;
    const idMatch = relUrl.match(/\/(\d+)-/);
    const externalId = idMatch ? idMatch[1] : relUrl.split('/').pop() || String(listings.length);

    const title = stripTags(titleMatch[1]);
    const subtitleMatch = chunk.match(
      /<div[^>]*class="vehicle-teaser__name"[^>]*>([\s\S]*?)<\/div>/
    );
    const subtitle = subtitleMatch ? stripTags(subtitleMatch[1]) : '';

    // Extract highest-resolution JPEG image from <source data-srcset="... 1x, ... 2x" type="image/jpeg">
    const images: string[] = [];
    const srcsetMatch =
      chunk.match(/data-srcset="([^"]+)"[^>]*type="image\/jpeg"/) ||
      chunk.match(/data-srcset="([^"]+)"[^>]*type="image\/webp"/) ||
      chunk.match(/data-srcset="([^"]+)"/);
    if (srcsetMatch) {
      const candidates = srcsetMatch[1]
        .split(',')
        .map((s) => s.trim().split(/\s+/)[0])
        .filter(Boolean);
      const best = candidates[candidates.length - 1];
      if (best) {
        images.push(best.startsWith('http') ? best : `https://www.pappas.at${best}`);
      }
    }

    // Parse detail spans cleanly regardless of missing fields
    const detailBlock = chunk.match(
      /<div[^>]*class="vehicle-teaser__content-detail"[^>]*>([\s\S]*?)<\/div>/
    )?.[1];
    const spans = detailBlock
      ? [...detailBlock.matchAll(/<span>([\s\S]*?)<\/span>/g)].map((m) => stripTags(m[1]))
      : [];

    let firstRegistration: string | null = null;
    let year: number | null = null;
    let fuel = '';
    let mileageKm: number | null = null;
    let bodyType = '';
    let powerKw: number | null = null;
    let powerPs: number | null = null;
    let color: string | null = null;

    for (const s of spans) {
      if (!s) continue;
      const regMatch = s.match(/^(\d{2})\/(\d{4})$/);
      if (regMatch) {
        firstRegistration = s;
        year = Number.parseInt(regMatch[2], 10);
        continue;
      }
      if (/^\d{4}$/.test(s)) {
        firstRegistration = s;
        year = Number.parseInt(s, 10);
        continue;
      }
      if (/km$/i.test(s)) {
        const km = Number.parseInt(s.replace(/[^\d]/g, ''), 10);
        if (Number.isFinite(km)) mileageKm = km;
        continue;
      }
      if (/\d+\s*kW|\d+\s*PS/i.test(s)) {
        const kwM = s.match(/(\d+)\s*kW/i);
        const psM = s.match(/(\d+)\s*PS/i);
        if (kwM) powerKw = Number.parseInt(kwM[1], 10);
        if (psM) powerPs = Number.parseInt(psM[1], 10);
        if (powerKw !== null && powerPs === null) {
          powerPs = Math.round(powerKw * 1.35962);
        }
        continue;
      }
      if (/^(diesel|benzin|elektro|benzin-hybrid|diesel-hybrid|hybrid)/i.test(s)) {
        fuel = s;
        continue;
      }
      if (/^(van|suv|limousine|kombi|cabrio|coup[eé]|kompakte|sportwagen|kleinbus)/i.test(s)) {
        bodyType = s;
        continue;
      }
      if (!color) {
        color = s;
      }
    }

    const priceMatch = chunk.match(
      /<span[^>]*class="vehicle-teaser__price[^"]*"[^>]*>([\s\S]*?)<\/span>/
    );
    const rawPriceText = priceMatch ? stripTags(priceMatch[1]) : '';
    const priceDigits = rawPriceText.replace(/[^\d]/g, '');
    const price = priceDigits ? Number.parseInt(priceDigits, 10) : null;
    const priceFormatted =
      price !== null ? `€ ${price.toLocaleString('de-AT')}` : 'Preis auf Anfrage';

    const titleParts = title.split(/\s+/);
    const make = titleParts[0] === 'Mercedes-Benz' || titleParts[0] === 'Alfa' || titleParts[0] === 'Aston'
      ? titleParts.slice(0, titleParts[0] === 'Mercedes-Benz' ? 1 : 2).join(' ')
      : titleParts[0] || filters.make || '';
    const model = title.slice(make.length).trim() || filters.model || '';

    const fullTitle = subtitle && !normalizeText(title).includes(normalizeText(subtitle))
      ? `${make} ${subtitle}`
      : title;
    const trans = inferTransmissionFromText(`${title} ${subtitle}`);
    const isAllrad = /\b(4matic|4x4|awd|quattro|xdrive|4motion|allrad)\b/i.test(
      `${title} ${subtitle}`
    );

    listings.push({
      id: `pappas:${externalId}`,
      platform: 'pappas',
      platformName: 'Pappas.at',
      sources: [
        {
          platform: 'pappas',
          platformName: 'Pappas.at',
          externalId,
          url,
          price,
        },
      ],
      title: fullTitle,
      subtitle,
      make,
      model,
      variant: subtitle,
      price,
      priceFormatted,
      priceEvaluation: null,
      mileageKm,
      year,
      firstRegistration,
      powerKw,
      powerPs,
      fuel: fuel || 'k.A.',
      fuelNormalized: normalizePappasFuel(fuel),
      transmission: trans.label,
      transmissionNormalized: trans.normalized,
      drive: isAllrad ? 'Allrad' : '',
      bodyType,
      color,
      doors: null,
      seats: null,
      engineDisplacementCcm: null,
      locationCity: '',
      locationZip: '',
      locationState: regionLabel,
      sellerType: 'dealer',
      sellerName: 'Pappas Österreich',
      hasWarranty: true,
      hasPickerl: true,
      isDamaged: false,
      damageReason: null,
      publishedAt: null,
      images,
      url,
      matchScore: 0,
    });
  }

  return {
    totalFound: totalFound || listings.length,
    listings,
  };
}

export async function searchPappas(
  filters: SearchFilters
): Promise<{ meta: PlatformResultMeta; listings: CarListing[] }> {
  const start = Date.now();

  if (filters.sellerType === 'private') {
    return {
      meta: {
        platform: 'pappas',
        platformName: 'Pappas.at',
        status: 'skipped',
        totalFound: 0,
        returnedCount: 0,
        durationMs: Date.now() - start,
        searchUrl: PAPPAS_BASE_URL,
        error: 'Nur Händlerfahrzeuge (Privat-Filter aktiv)',
      },
      listings: [],
    };
  }

  // Unsupported fuel types at Pappas
  if (filters.fuel === 'gas' || filters.fuel === 'wasserstoff') {
    return {
      meta: {
        platform: 'pappas',
        platformName: 'Pappas.at',
        status: 'ok',
        totalFound: 0,
        returnedCount: 0,
        durationMs: Date.now() - start,
        searchUrl: PAPPAS_BASE_URL,
      },
      listings: [],
    };
  }

  const tax = await getPappasTaxonomy();
  const params = new URLSearchParams();

  if (filters.make.trim()) {
    const resolved = await resolveMake(filters.make);
    const candidates = [
      normalizeText(filters.make),
      resolved ? normalizeText(resolved.label) : '',
      resolved ? normalizeText(resolved.slug) : '',
    ].filter(Boolean);

    let makeId: string | undefined;
    for (const c of candidates) {
      if (tax.makes.has(c)) {
        makeId = tax.makes.get(c);
        break;
      }
    }

    if (!makeId) {
      return {
        meta: {
          platform: 'pappas',
          platformName: 'Pappas.at',
          status: 'ok',
          totalFound: 0,
          returnedCount: 0,
          durationMs: Date.now() - start,
          searchUrl: PAPPAS_BASE_URL,
        },
        listings: [],
      };
    }
    params.append('make[]', makeId);
  }

  const requestedModels =
    filters.models && filters.models.length > 0
      ? filters.models
      : filters.model.trim()
        ? [filters.model.trim()]
        : [];

  if (requestedModels.length > 0) {
    const allMatchedSeries = new Set<string>();
    let allModelsResolved = true;

    for (const modelName of requestedModels) {
      const modNorm = normalizeText(modelName);
      const matchedForThis: string[] = [];
      for (const [label, id] of tax.series.entries()) {
        if (label === modNorm || label.includes(modNorm) || modNorm.includes(label)) {
          matchedForThis.push(id);
        }
      }
      if (matchedForThis.length === 0) {
        allModelsResolved = false;
      } else {
        for (const sid of matchedForThis) allMatchedSeries.add(sid);
      }
    }

    if (allModelsResolved && allMatchedSeries.size > 0) {
      for (const sid of allMatchedSeries) {
        params.append('series[]', sid);
      }
    }
  }

  if (filters.fuel && PAPPAS_FUEL_MAP[filters.fuel]) {
    params.append('engineVariant[]', PAPPAS_FUEL_MAP[filters.fuel]!);
  }
  if (filters.bodyType && PAPPAS_CATEGORY_MAP[filters.bodyType]) {
    params.append('category[]', PAPPAS_CATEGORY_MAP[filters.bodyType]!);
  }
  if (filters.drive === 'allrad') {
    params.append('equipment[]', '8105');
  }
  if (filters.priceFrom !== null && filters.priceFrom > 0) {
    params.set('price[from]', String(filters.priceFrom));
  }
  if (filters.priceTo !== null && filters.priceTo > 0) {
    params.set('price[to]', String(filters.priceTo));
  }
  if (filters.yearFrom !== null && filters.yearFrom > 1900) {
    params.set('registrationYear[from]', String(filters.yearFrom));
  }
  if (filters.yearTo !== null && filters.yearTo > 1900) {
    params.set('registrationYear[to]', String(filters.yearTo));
  }
  if (filters.mileageFrom !== null && filters.mileageFrom >= 0) {
    params.set('mileage[from]', String(filters.mileageFrom));
  }
  if (filters.mileageTo !== null && filters.mileageTo > 0) {
    params.set('mileage[to]', String(filters.mileageTo));
  }
  if (filters.powerFromPs !== null && filters.powerFromPs > 0) {
    params.set('enginePower[from]', String(filters.powerFromPs));
  }
  if (filters.powerToPs !== null && filters.powerToPs > 0) {
    params.set('enginePower[to]', String(filters.powerToPs));
  }

  let regionLabel = '';
  if (filters.region) {
    regionLabel = AUSTRIAN_REGIONS.find((r) => r.id === filters.region)?.label ?? '';
    const regId = PAPPAS_REGION_MAP[filters.region];
    if (regId) {
      params.append('region[]', regId);
    } else {
      // Pappas has no dealer locations in Burgenland / Kärnten / Vorarlberg
      return {
        meta: {
          platform: 'pappas',
          platformName: 'Pappas.at',
          status: 'ok',
          totalFound: 0,
          returnedCount: 0,
          durationMs: Date.now() - start,
          searchUrl: PAPPAS_BASE_URL,
        },
        listings: [],
      };
    }
  }

  params.set('sort', PAPPAS_SORT_MAP[filters.sortBy] ?? 'stock-entrance|desc');
  if (filters.page > 1) {
    params.set('page', String(filters.page));
  }

  const searchUrl = `${PAPPAS_BASE_URL}?${params.toString()}`;

  try {
    const html = await fetchText(searchUrl, 12000);
    const { totalFound, listings } = parsePappasCards(html, filters, regionLabel);

    // Filter out transmission mismatch only if transmission was detected on the listing
    const filteredListings = filters.transmission
      ? listings.filter(
          (l) =>
            l.transmissionNormalized === 'other' ||
            l.transmissionNormalized === filters.transmission
        )
      : listings;

    return {
      meta: {
        platform: 'pappas',
        platformName: 'Pappas.at',
        status: 'ok',
        totalFound,
        returnedCount: filteredListings.length,
        durationMs: Date.now() - start,
        searchUrl,
      },
      listings: filteredListings,
    };
  } catch (err) {
    return {
      meta: {
        platform: 'pappas',
        platformName: 'Pappas.at',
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

import {
  CarListing,
  PlatformId,
  PlatformResultMeta,
  SearchFilters,
  SearchResponse,
} from '../shared/types.js';
import { AUSTRIAN_REGIONS } from './catalog.js';
import { normalizeText } from './http.js';
import { inferAustrianStateFromZip, searchScout24 } from './providers/scout24.js';
import { searchWillhaben } from './providers/willhaben.js';
import { searchDasWeltAuto } from './providers/dasweltauto.js';
import { searchBazar } from './providers/bazar.js';
import { searchPappas } from './providers/pappas.js';
import { searchAutopark } from './providers/autopark.js';

const ALL_PLATFORMS: PlatformId[] = [
  'willhaben',
  'autoscout24',
  'gebrauchtwagen',
  'dasweltauto',
  'bazar',
  'pappas',
  'autopark',
];

const NEGATED_DAMAGE_PHRASES =
  /\b(unfallfrei|unfall-frei|unfall frei|kein\s+unfall|keine\s+unf[aä]lle|keine\s+sch[aä]den|kein\s+schaden|ohne\s+schaden|ohne\s+sch[aä]den|schadenfrei|kein\s+motorschaden|kein\s+getriebeschaden|kein\s+hagelschaden|nicht\s+defekt|keine\s+m[aä]ngel|ohne\s+m[aä]ngel|kein\s+bastler|keine\s+bastler|nicht\s+kaputt)\b/gi;

const DAMAGE_PATTERNS: Array<{ regex: RegExp; reason: string }> = [
  {
    regex:
      /\b(motorschaden|motor\s*defekt|motor\s*kaputt|zylinderkopfdichtung\s*defekt|kopfdichtungsschaden|turboladerschaden|turbo\s*defekt|lagerschaden|kolbenfresser|steuerkette\s*gerissen)\b/i,
    reason: 'Motorschaden / Motordefekt',
  },
  {
    regex:
      /\b(getriebeschaden|getriebe\s*defekt|getriebe\s*kaputt|kupplungsschaden|kupplung\s*defekt|mechatronik\s*defekt|wandlerschaden)\b/i,
    reason: 'Getriebe- / Kupplungsschaden',
  },
  {
    regex:
      /\b(unfallwagen|unfallfahrzeug|unfallauto|unfallschaden|verunfallt|totalschaden|wirtschaftlicher\s*totalschaden|airbag\s*ausgel[öo]st|airbags?\s*offen)\b/i,
    reason: 'Unfallfahrzeug / Totalschaden',
  },
  {
    regex:
      /\b(nicht\s*fahrbereit|fahrunt[üu]chtig|springt\s*nicht\s*an|startet\s*nicht|nur\s*rollf[äa]hig)\b/i,
    reason: 'Nicht fahrbereit',
  },
  {
    regex:
      /\b(bastlerfahrzeug|bastlerauto|bastler|schlachtfahrzeug|schlachtfest|zum\s*ausschlachten|teiletr[äa]ger|ersatzteilspender)\b/i,
    reason: 'Bastler- / Schlachtfahrzeug',
  },
  {
    regex:
      /\b(hagelschaden|brandschaden|wasserschaden|hochwasserschaden|rostschaden|blechschaden|frontschaden|heckschaden|seitenschaden|wildschaden|karosserieschaden|rahmenschaden)\b/i,
    reason: 'Schaden / Unfallspuren',
  },
  {
    regex:
      /\b(defekt|kaputt|reparaturbed[üu]rftig|schwerer\s*mangel|schwere\s*m[aä]ngel|ohne\s*pickerl|kein\s*pickerl|nur\s*export|exportfahrzeug|bastlerpreis)\b/i,
    reason: 'Defekt / Reparaturbedürftig',
  },
];

function detectDamagedListing(item: CarListing): { isDamaged: boolean; reason: string | null } {
  if (item.isDamaged) {
    return { isDamaged: true, reason: item.damageReason || 'Unfall- / Schadfahrzeug' };
  }

  const rawText = `${item.title} ${item.variant} ${item.subtitle}`
    .toLowerCase()
    .replace(NEGATED_DAMAGE_PHRASES, ' ');

  for (const rule of DAMAGE_PATTERNS) {
    if (rule.regex.test(rawText)) {
      return { isDamaged: true, reason: rule.reason };
    }
  }

  return { isDamaged: false, reason: null };
}

function matchesTokens(haystack: string, query: string): boolean {
  const normHaystack = normalizeText(haystack);
  const tokens = normalizeText(query)
    .split(/\s+/)
    .filter((t) => t.length > 0);
  if (tokens.length === 0) return true;
  return tokens.every((tok) => normHaystack.includes(tok));
}

function safeText(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback;
}

function safeNullableText(v: unknown): string | null {
  return typeof v === 'string' && v.trim().length > 0 ? v : null;
}

function sanitizeListing(item: CarListing): CarListing {
  return {
    ...item,
    title: safeText(item.title, 'Fahrzeug'),
    subtitle: safeText(item.subtitle),
    make: safeText(item.make),
    model: safeText(item.model),
    variant: safeText(item.variant),
    priceFormatted: safeText(item.priceFormatted, 'Preis auf Anfrage'),
    firstRegistration: safeNullableText(item.firstRegistration),
    fuel: safeText(item.fuel, 'k.A.'),
    transmission: safeText(item.transmission, 'k.A.'),
    drive: safeText(item.drive),
    bodyType: safeText(item.bodyType),
    color: safeNullableText(item.color),
    locationCity: safeText(item.locationCity),
    locationZip: safeText(item.locationZip),
    locationState: safeText(item.locationState),
    sellerName: safeNullableText(item.sellerName),
    damageReason: safeNullableText(item.damageReason),
    publishedAt: safeNullableText(item.publishedAt),
    url: safeText(item.url),
    images: Array.isArray(item.images)
      ? item.images.filter((u): u is string => typeof u === 'string' && u.length > 0)
      : [],
  };
}

function getTargetModels(filters: SearchFilters): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const add = (m: string) => {
    const t = m.trim();
    if (!t) return;
    const k = t.toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      out.push(t);
    }
  };
  for (const m of filters.models ?? []) add(m);
  if (filters.model) add(filters.model);
  return out.slice(0, 6);
}

function applyPostFilters(
  listings: CarListing[],
  filters: SearchFilters
): { filtered: CarListing[]; damagedFilteredCount: number } {
  const targetRegion = filters.region
    ? AUSTRIAN_REGIONS.find((r) => r.id === filters.region)?.label ?? ''
    : '';
  const targetModels = getTargetModels(filters);

  let damagedFilteredCount = 0;

  const filtered = listings
    .map((raw) => {
      const item = sanitizeListing(raw);
      const dmg = detectDamagedListing(item);
      if (dmg.isDamaged !== item.isDamaged || dmg.reason !== item.damageReason) {
        return { ...item, isDamaged: dmg.isDamaged, damageReason: dmg.reason };
      }
      return item;
    })
    .filter((item) => {
      if (filters.engineType.trim()) {
        const hay = `${item.title} ${item.variant} ${item.subtitle} ${item.fuel}`;
        if (!matchesTokens(hay, filters.engineType)) {
          return false;
        }
      }

      if (targetModels.length > 0) {
        const hay = `${item.model} ${item.title} ${item.variant}`;
        if (!targetModels.some((m) => matchesTokens(hay, m))) {
          return false;
        }
      }

      if (targetRegion) {
        const state = item.locationState || inferAustrianStateFromZip(item.locationZip);
        if (state && normalizeText(state) !== normalizeText(targetRegion)) {
          return false;
        }
      }

      if (filters.priceFrom !== null && item.price !== null && item.price < filters.priceFrom) {
        return false;
      }
      if (filters.priceTo !== null && item.price !== null && item.price > filters.priceTo) {
        return false;
      }
      if (filters.mileageFrom !== null && item.mileageKm !== null && item.mileageKm < filters.mileageFrom) {
        return false;
      }
      if (filters.mileageTo !== null && item.mileageKm !== null && item.mileageKm > filters.mileageTo) {
        return false;
      }
      if (filters.yearFrom !== null && item.year !== null && item.year < filters.yearFrom) {
        return false;
      }
      if (filters.yearTo !== null && item.year !== null && item.year > filters.yearTo) {
        return false;
      }
      if (filters.powerFromPs !== null && item.powerPs !== null && item.powerPs < filters.powerFromPs) {
        return false;
      }
      if (filters.powerToPs !== null && item.powerPs !== null && item.powerPs > filters.powerToPs) {
        return false;
      }
      if (filters.onlyWithWarranty && !item.hasWarranty) {
        return false;
      }
      if (filters.onlyWithPickerl && !item.hasPickerl) {
        return false;
      }
      if (filters.excludeDamaged && item.isDamaged) {
        damagedFilteredCount += 1;
        return false;
      }

      return true;
    });

  return { filtered, damagedFilteredCount };
}

function deduplicateListings(listings: CarListing[]): {
  merged: CarListing[];
  removedCount: number;
} {
  const byKey = new Map<string, CarListing>();
  let removedCount = 0;

  for (const item of listings) {
    const extId = item.sources[0]?.externalId;
    const isScout =
      item.platform === 'autoscout24' || item.platform === 'gebrauchtwagen';

    // Exact Scout24 UUID match OR cross-platform exact spec fingerprint
    const keys: string[] = [];
    if (isScout && extId) {
      keys.push(`scout:${extId}`);
    }
    if (
      item.price !== null &&
      item.mileageKm !== null &&
      item.year !== null &&
      item.locationZip
    ) {
      let makeNorm = normalizeText(item.make || item.title.split(' ')[0] || '');
      if (makeNorm === 'vw') makeNorm = 'volkswagen';
      keys.push(
        `fp:${makeNorm}|${item.price}|${item.mileageKm}|${item.year}|${item.locationZip}`
      );
    }

    let existingKey: string | undefined;
    for (const k of keys) {
      if (byKey.has(k)) {
        existingKey = k;
        break;
      }
    }

    if (existingKey) {
      const target = byKey.get(existingKey)!;
      removedCount += 1;

      const alreadyHasPlatform = target.sources.some(
        (s) => s.platform === item.platform
      );
      if (!alreadyHasPlatform) {
        target.sources.push(...item.sources);
      }

      // Enrich missing fields from the duplicate
      if (target.images.length === 0 && item.images.length > 0) {
        target.images = item.images;
      }
      if (!target.priceEvaluation && item.priceEvaluation) {
        target.priceEvaluation = item.priceEvaluation;
      }
      if (!target.subtitle && item.subtitle) {
        target.subtitle = item.subtitle;
      }
      if (!target.drive && item.drive) {
        target.drive = item.drive;
      }
      if (!target.locationState && item.locationState) {
        target.locationState = item.locationState;
      }
      if (item.hasWarranty) target.hasWarranty = true;
      if (item.hasPickerl) target.hasPickerl = true;
    } else {
      const clone: CarListing = {
        ...item,
        sources: [...item.sources],
        images: [...item.images],
      };
      const primaryKey = keys[0] ?? `unique:${item.id}`;
      for (const k of keys) {
        byKey.set(k, clone);
      }
      if (keys.length === 0) {
        byKey.set(primaryKey, clone);
      }
    }
  }

  const uniqueSet = new Set<CarListing>(byKey.values());
  return { merged: Array.from(uniqueSet), removedCount };
}

function scoreListings(listings: CarListing[], filters: SearchFilters): CarListing[] {
  return listings.map((item) => {
    let score = 60;
    if (item.images.length > 0) score += 8;
    if (item.price !== null) score += 6;
    if (item.mileageKm !== null) score += 4;
    if (item.year !== null) score += 4;
    if (item.powerPs !== null) score += 4;
    if (item.priceEvaluation === 'top') score += 10;
    else if (item.priceEvaluation === 'good') score += 6;
    else if (item.priceEvaluation === 'fair') score += 3;
    if (item.hasWarranty) score += 3;
    if (item.hasPickerl) score += 2;
    if (item.sources.length > 1) score += 2;

    if (
      filters.engineType.trim() &&
      matchesTokens(`${item.title} ${item.variant}`, filters.engineType)
    ) {
      score += 5;
    }

    return {
      ...item,
      matchScore: Math.min(100, score),
    };
  });
}

function sortListings(listings: CarListing[], sortBy: SearchFilters['sortBy']): CarListing[] {
  const copy = [...listings];
  switch (sortBy) {
    case 'price_asc':
      return copy.sort((a, b) => (a.price ?? 9e9) - (b.price ?? 9e9));
    case 'price_desc':
      return copy.sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
    case 'mileage_asc':
      return copy.sort((a, b) => (a.mileageKm ?? 9e9) - (b.mileageKm ?? 9e9));
    case 'year_desc':
      return copy.sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
    case 'power_desc':
      return copy.sort((a, b) => (b.powerPs ?? 0) - (a.powerPs ?? 0));
    case 'newest':
      return copy.sort((a, b) => {
        const ta = a.publishedAt ? Date.parse(a.publishedAt) : 0;
        const tb = b.publishedAt ? Date.parse(b.publishedAt) : 0;
        if (tb !== ta) return tb - ta;
        return b.matchScore - a.matchScore;
      });
    case 'relevance':
    default:
      return copy.sort((a, b) => {
        if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
        return (a.price ?? 9e9) - (b.price ?? 9e9);
      });
  }
}

function runSingleProvider(
  platform: PlatformId,
  filters: SearchFilters
): Promise<{ meta: PlatformResultMeta; listings: CarListing[] }> {
  switch (platform) {
    case 'willhaben':
      return searchWillhaben(filters);
    case 'autoscout24':
      return searchScout24('autoscout24', filters);
    case 'gebrauchtwagen':
      return searchScout24('gebrauchtwagen', filters);
    case 'dasweltauto':
      return searchDasWeltAuto(filters);
    case 'bazar':
      return searchBazar(filters);
    case 'pappas':
      return searchPappas(filters);
    case 'autopark':
      return searchAutopark(filters);
  }
}

async function runPlatformSearch(
  platform: PlatformId,
  filters: SearchFilters,
  targetModels: string[]
): Promise<{ meta: PlatformResultMeta; listings: CarListing[] }> {
  if (targetModels.length <= 1) {
    return runSingleProvider(platform, {
      ...filters,
      model: targetModels[0] ?? '',
      models: targetModels,
    });
  }

  // Pappas (multi series[]) and Autopark (make-level fetch + post-filter) handle multiple models in 1 call
  if (platform === 'pappas' || platform === 'autopark') {
    return runSingleProvider(platform, {
      ...filters,
      model: '',
      models: targetModels,
    });
  }

  const start = Date.now();
  const perModelResults = await Promise.all(
    targetModels.map((m) =>
      runSingleProvider(platform, {
        ...filters,
        model: m,
        models: [m],
      })
    )
  );

  // Interleave listings round-robin across selected models and deduplicate by listing ID
  const seenIds = new Set<string>();
  const mergedListings: CarListing[] = [];
  const maxLen = Math.max(...perModelResults.map((r) => r.listings.length), 0);

  for (let i = 0; i < maxLen; i++) {
    for (const res of perModelResults) {
      const item = res.listings[i];
      if (item && !seenIds.has(item.id)) {
        seenIds.add(item.id);
        mergedListings.push(item);
      }
    }
  }

  const okResults = perModelResults.filter((r) => r.meta.status === 'ok');
  const skippedResults = perModelResults.filter((r) => r.meta.status === 'skipped');
  const firstMeta = perModelResults[0].meta;

  const status: PlatformResultMeta['status'] =
    okResults.length > 0
      ? 'ok'
      : skippedResults.length === perModelResults.length
        ? 'skipped'
        : 'error';

  const totalFound = okResults.reduce((sum, r) => sum + r.meta.totalFound, 0);

  return {
    meta: {
      platform,
      platformName: firstMeta.platformName,
      status,
      totalFound,
      returnedCount: mergedListings.length,
      durationMs: Date.now() - start,
      searchUrl: firstMeta.searchUrl,
      error: status !== 'ok' ? firstMeta.error : undefined,
    },
    listings: mergedListings,
  };
}

export async function searchAllPlatforms(
  filters: SearchFilters
): Promise<SearchResponse> {
  const start = Date.now();
  const activePlatforms: PlatformId[] =
    filters.platforms && filters.platforms.length > 0
      ? filters.platforms
      : ALL_PLATFORMS;
  const targetModels = getTargetModels(filters);

  const jobs = activePlatforms.map((platform) =>
    runPlatformSearch(platform, filters, targetModels)
  );

  const settled = await Promise.all(jobs);
  const platformMetas: PlatformResultMeta[] = [];
  let combinedListings: CarListing[] = [];

  for (const res of settled) {
    platformMetas.push(res.meta);
    combinedListings.push(...res.listings);
  }

  const { filtered, damagedFilteredCount } = applyPostFilters(combinedListings, filters);
  let finalListings = filtered;
  let deduplicatedCount = 0;

  if (filters.deduplicate) {
    const dedup = deduplicateListings(filtered);
    finalListings = dedup.merged;
    deduplicatedCount = dedup.removedCount;
  }

  const scored = scoreListings(finalListings, filters);
  const sorted = sortListings(scored, filters.sortBy);

  const totalCombined = platformMetas.reduce((acc, p) => acc + p.totalFound, 0);

  return {
    query: filters,
    totalCombined,
    deduplicatedCount,
    damagedFilteredCount,
    listings: sorted,
    platforms: platformMetas,
    searchedAt: new Date().toISOString(),
    totalDurationMs: Date.now() - start,
  };
}

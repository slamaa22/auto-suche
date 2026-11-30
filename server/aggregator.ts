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

const ALL_PLATFORMS: PlatformId[] = [
  'willhaben',
  'autoscout24',
  'gebrauchtwagen',
  'dasweltauto',
];

function matchesTokens(haystack: string, query: string): boolean {
  const normHaystack = normalizeText(haystack);
  const tokens = normalizeText(query)
    .split(/\s+/)
    .filter((t) => t.length > 0);
  if (tokens.length === 0) return true;
  return tokens.every((tok) => normHaystack.includes(tok));
}

function applyPostFilters(listings: CarListing[], filters: SearchFilters): CarListing[] {
  const targetRegion = filters.region
    ? AUSTRIAN_REGIONS.find((r) => r.id === filters.region)?.label ?? ''
    : '';

  return listings.filter((item) => {
    if (filters.engineType.trim()) {
      const hay = `${item.title} ${item.variant} ${item.subtitle} ${item.fuel}`;
      if (!matchesTokens(hay, filters.engineType)) {
        return false;
      }
    }

    if (filters.model.trim()) {
      const hay = `${item.model} ${item.title} ${item.variant}`;
      if (!matchesTokens(hay, filters.model)) {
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

    return true;
  });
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

export async function searchAllPlatforms(
  filters: SearchFilters
): Promise<SearchResponse> {
  const start = Date.now();
  const activePlatforms: PlatformId[] =
    filters.platforms && filters.platforms.length > 0
      ? filters.platforms
      : ALL_PLATFORMS;

  const jobs = activePlatforms.map((platform) => {
    switch (platform) {
      case 'willhaben':
        return searchWillhaben(filters);
      case 'autoscout24':
        return searchScout24('autoscout24', filters);
      case 'gebrauchtwagen':
        return searchScout24('gebrauchtwagen', filters);
      case 'dasweltauto':
        return searchDasWeltAuto(filters);
    }
  });

  const settled = await Promise.all(jobs);
  const platformMetas: PlatformResultMeta[] = [];
  let combinedListings: CarListing[] = [];

  for (const res of settled) {
    platformMetas.push(res.meta);
    combinedListings.push(...res.listings);
  }

  const filtered = applyPostFilters(combinedListings, filters);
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
    listings: sorted,
    platforms: platformMetas,
    searchedAt: new Date().toISOString(),
    totalDurationMs: Date.now() - start,
  };
}

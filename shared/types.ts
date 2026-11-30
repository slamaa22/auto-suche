export type PlatformId =
  | 'willhaben'
  | 'autoscout24'
  | 'gebrauchtwagen'
  | 'dasweltauto'
  | 'bazar'
  | 'pappas'
  | 'autopark';

export type FuelType =
  | 'benzin'
  | 'diesel'
  | 'elektro'
  | 'hybrid-benzin'
  | 'hybrid-diesel'
  | 'gas'
  | 'wasserstoff';

export type TransmissionType = 'automatik' | 'schaltgetriebe';
export type DriveType = 'allrad' | 'front' | 'heck';
export type BodyType =
  | 'kleinwagen'
  | 'limousine'
  | 'kombi'
  | 'suv'
  | 'cabrio'
  | 'coupe'
  | 'van';

export type SellerFilter = 'all' | 'dealer' | 'private';

export type SortOption =
  | 'relevance'
  | 'price_asc'
  | 'price_desc'
  | 'mileage_asc'
  | 'year_desc'
  | 'power_desc'
  | 'newest';

export interface SearchFilters {
  make: string;
  model: string;
  models: string[];
  engineType: string;
  fuel: FuelType | '';
  transmission: TransmissionType | '';
  drive: DriveType | '';
  bodyType: BodyType | '';
  priceFrom: number | null;
  priceTo: number | null;
  yearFrom: number | null;
  yearTo: number | null;
  mileageFrom: number | null;
  mileageTo: number | null;
  powerFromPs: number | null;
  powerToPs: number | null;
  region: string;
  zip: string;
  sellerType: SellerFilter;
  onlyWithWarranty: boolean;
  onlyWithPickerl: boolean;
  excludeDamaged: boolean;
  deduplicate: boolean;
  sortBy: SortOption;
  platforms: PlatformId[];
  page: number;
}

export interface PlatformSourceLink {
  platform: PlatformId;
  platformName: string;
  externalId: string;
  url: string;
  price: number | null;
}

export type PriceEvaluation = 'top' | 'good' | 'fair' | null;

export interface CarListing {
  id: string;
  platform: PlatformId;
  platformName: string;
  sources: PlatformSourceLink[];
  title: string;
  subtitle: string;
  make: string;
  model: string;
  variant: string;
  price: number | null;
  priceFormatted: string;
  priceEvaluation: PriceEvaluation;
  mileageKm: number | null;
  year: number | null;
  firstRegistration: string | null;
  powerKw: number | null;
  powerPs: number | null;
  fuel: string;
  fuelNormalized: FuelType | 'other';
  transmission: string;
  transmissionNormalized: TransmissionType | 'other';
  drive: string;
  bodyType: string;
  color: string | null;
  doors: number | null;
  seats: number | null;
  engineDisplacementCcm: number | null;
  locationCity: string;
  locationZip: string;
  locationState: string;
  sellerType: 'dealer' | 'private' | 'unknown';
  sellerName: string | null;
  hasWarranty: boolean;
  hasPickerl: boolean;
  isDamaged: boolean;
  damageReason: string | null;
  publishedAt: string | null;
  images: string[];
  url: string;
  matchScore: number;
}

export interface PlatformResultMeta {
  platform: PlatformId;
  platformName: string;
  status: 'ok' | 'error' | 'skipped';
  totalFound: number;
  returnedCount: number;
  durationMs: number;
  searchUrl: string;
  error?: string;
}

export interface SearchResponse {
  query: SearchFilters;
  totalCombined: number;
  deduplicatedCount: number;
  damagedFilteredCount: number;
  listings: CarListing[];
  platforms: PlatformResultMeta[];
  searchedAt: string;
  totalDurationMs: number;
}

export interface MakeOption {
  label: string;
  slug: string;
  willhabenId?: string;
  as24Slug?: string;
  as24Id?: number;
  dwaSlug?: string;
  popular?: boolean;
}

export interface ModelOption {
  label: string;
  slug: string;
  willhabenId?: string;
  as24Slug?: string;
  dwaSlug?: string;
}

export interface RegionOption {
  id: string;
  label: string;
  willhabenAreaId: string;
  dwaSlug: string;
}

export interface CatalogResponse {
  makes: MakeOption[];
  regions: RegionOption[];
  platforms: {
    id: PlatformId;
    name: string;
    subtitle: string;
    domain: string;
  }[];
  engineSuggestions: string[];
}

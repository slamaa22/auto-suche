import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUpDown,
  CarFront,
  ChevronLeft,
  ChevronRight,
  GitCompareArrows,
  Heart,
  LayoutGrid,
  List,
  Moon,
  SearchX,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  CarListing,
  CatalogResponse,
  ModelOption,
  SearchFilters,
  SearchResponse,
  SortOption,
} from '../shared/types.js';
import { CompareModal } from './components/CompareModal.js';
import { DetailModal } from './components/DetailModal.js';
import { FavoritesDrawer } from './components/FavoritesDrawer.js';
import { ListingCard } from './components/ListingCard.js';
import { PlatformStatusBar } from './components/PlatformStatusBar.js';
import { SearchPanel } from './components/SearchPanel.js';

const DEFAULT_FILTERS: SearchFilters = {
  make: '',
  model: '',
  models: [],
  engineType: '',
  fuel: '',
  transmission: '',
  drive: '',
  bodyType: '',
  priceFrom: null,
  priceTo: null,
  yearFrom: null,
  yearTo: null,
  mileageFrom: null,
  mileageTo: null,
  powerFromPs: null,
  powerToPs: null,
  region: '',
  zip: '',
  sellerType: 'all',
  onlyWithWarranty: false,
  onlyWithPickerl: false,
  excludeDamaged: true,
  deduplicate: true,
  sortBy: 'relevance',
  platforms: [
    'willhaben',
    'autoscout24',
    'gebrauchtwagen',
    'dasweltauto',
    'bazar',
    'pappas',
    'autopark',
  ],
  page: 1,
};

const SORT_OPTIONS: Array<{ value: SortOption; label: string }> = [
  { value: 'relevance', label: 'Beste Treffer (Empfohlen)' },
  { value: 'price_asc', label: 'Preis aufsteigend' },
  { value: 'price_desc', label: 'Preis absteigend' },
  { value: 'mileage_asc', label: 'Wenigste Kilometer' },
  { value: 'year_desc', label: 'Neueste Erstzulassung' },
  { value: 'power_desc', label: 'Höchste Leistung (PS)' },
  { value: 'newest', label: 'Neueste Inserate' },
];

export function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('autosuche:theme');
    if (saved) return saved === 'dark';
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  });

  const [filters, setFilters] = useState<SearchFilters>(DEFAULT_FILTERS);
  const [autoSearch, setAutoSearch] = useState(true);
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [models, setModels] = useState<ModelOption[]>([]);
  const [modelsLoading, setModelsLoading] = useState(false);

  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [response, setResponse] = useState<SearchResponse | null>(null);

  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [selectedListing, setSelectedListing] = useState<CarListing | null>(null);
  const [favoritesOpen, setFavoritesOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);

  const [favorites, setFavorites] = useState<CarListing[]>(() => {
    try {
      const raw = localStorage.getItem('autosuche:favorites');
      return raw ? (JSON.parse(raw) as CarListing[]) : [];
    } catch {
      return [];
    }
  });
  const [compareList, setCompareList] = useState<CarListing[]>([]);

  const searchAbortRef = useRef<AbortController | null>(null);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('autosuche:theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem('autosuche:favorites', JSON.stringify(favorites));
    } catch {
      // Ignore storage quota errors
    }
  }, [favorites]);

  // Load initial catalog
  useEffect(() => {
    fetch('/api/catalog')
      .then((r) => r.json())
      .then((data: CatalogResponse) => setCatalog(data))
      .catch(() => {
        // Fallback handled gracefully in UI
      });
  }, []);

  // Load models dynamically when make changes
  useEffect(() => {
    const make = filters.make.trim();
    if (!make) {
      setModels([]);
      return;
    }

    const controller = new AbortController();
    setModelsLoading(true);
    const timer = setTimeout(() => {
      fetch(`/api/models?make=${encodeURIComponent(make)}`, {
        signal: controller.signal,
      })
        .then((r) => r.json())
        .then((data: { models?: ModelOption[] }) => {
          setModels(data.models ?? []);
        })
        .catch(() => {
          // Aborted or failed
        })
        .finally(() => setModelsLoading(false));
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [filters.make]);

  const executeSearch = useCallback(async (activeFilters: SearchFilters) => {
    searchAbortRef.current?.abort();
    const controller = new AbortController();
    searchAbortRef.current = controller;

    setSearching(true);
    setError(null);

    try {
      const res = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(activeFilters),
        signal: controller.signal,
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as SearchResponse;
      setResponse(data);
    } catch (err) {
      if ((err as { name?: string }).name === 'AbortError') return;
      setError(
        err instanceof Error
          ? err.message
          : 'Die Suche konnte nicht durchgeführt werden.'
      );
    } finally {
      if (searchAbortRef.current === controller) {
        setSearching(false);
      }
    }
  }, []);

  // Automatic debounced search on filter changes
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      executeSearch(filters);
      return;
    }
    if (!autoSearch) return;
    const timer = setTimeout(() => {
      executeSearch(filters);
    }, 550);
    return () => clearTimeout(timer);
  }, [filters, autoSearch, executeSearch]);

  const handleToggleFavorite = (listing: CarListing) => {
    setFavorites((prev) => {
      const exists = prev.some((f) => f.id === listing.id);
      if (exists) return prev.filter((f) => f.id !== listing.id);
      return [listing, ...prev];
    });
  };

  const handleToggleCompare = (listing: CarListing) => {
    setCompareList((prev) => {
      const exists = prev.some((c) => c.id === listing.id);
      if (exists) return prev.filter((c) => c.id !== listing.id);
      if (prev.length >= 4) return [...prev.slice(1), listing];
      return [...prev, listing];
    });
  };

  const handleReset = () => {
    setFilters(DEFAULT_FILTERS);
    if (!autoSearch) {
      executeSearch(DEFAULT_FILTERS);
    }
  };

  const listings = response?.listings ?? [];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-zinc-950 dark:text-zinc-100">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-950/90">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm shadow-emerald-600/25">
              <CarFront className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight text-slate-900 sm:text-lg dark:text-white">
                  AutoSuche AT
                </h1>
                <span className="hidden rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 sm:inline-block dark:bg-emerald-950/60 dark:text-emerald-300">
                  Österreich
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                7 österreichische Autobörsen &amp; Händler in einer Echtzeit-Suche
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoSearch((a) => !a)}
              title="Bei Eingaben automatisch alle Plattformen durchsuchen"
              className={`hidden items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition sm:inline-flex ${
                autoSearch
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'border-slate-200 bg-white text-slate-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Auto-Suche {autoSearch ? 'an' : 'aus'}</span>
            </button>

            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="relative inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <GitCompareArrows className="h-4 w-4" />
              <span className="hidden md:inline">Vergleich</span>
              {compareList.length > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-600 px-1.5 text-[11px] font-bold text-white">
                  {compareList.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setFavoritesOpen(true)}
              className="relative inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Heart className={`h-4 w-4 ${favorites.length > 0 ? 'text-rose-500' : ''}`} />
              <span className="hidden md:inline">Merkliste</span>
              {favorites.length > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1.5 text-[11px] font-bold text-white">
                  {favorites.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              aria-label="Design umschalten"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        <SearchPanel
          filters={filters}
          onChange={setFilters}
          onSearch={() => executeSearch(filters)}
          onReset={handleReset}
          catalog={catalog}
          models={models}
          modelsLoading={modelsLoading}
          searching={searching}
        />

        {response && (
          <PlatformStatusBar
            platforms={response.platforms}
            searching={searching}
            totalCombined={response.totalCombined}
            deduplicatedCount={response.deduplicatedCount}
            damagedFilteredCount={response.damagedFilteredCount ?? 0}
            displayedCount={listings.length}
            totalDurationMs={response.totalDurationMs}
          />
        )}

        {/* Toolbar: Sort + View Mode + Page */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ArrowUpDown className="h-4 w-4 text-slate-400" />
            <select
              value={filters.sortBy}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  sortBy: e.target.value as SortOption,
                  page: 1,
                }))
              }
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-3">
            {/* Pagination */}
            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-900">
              <button
                type="button"
                disabled={filters.page <= 1 || searching}
                onClick={() =>
                  setFilters((p) => ({ ...p, page: Math.max(1, p.page - 1) }))
                }
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 disabled:opacity-40 dark:text-zinc-300 dark:hover:bg-zinc-800"
                aria-label="Vorherige Seite"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-2 text-xs font-semibold text-slate-600 tabular-nums dark:text-zinc-300">
                Seite {filters.page}
              </span>
              <button
                type="button"
                disabled={searching || listings.length === 0}
                onClick={() => setFilters((p) => ({ ...p, page: p.page + 1 }))}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 disabled:opacity-40 dark:text-zinc-300 dark:hover:bg-zinc-800"
                aria-label="Nächste Seite"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* View Mode */}
            <div className="flex items-center rounded-xl border border-slate-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-900">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`flex h-7 w-8 items-center justify-center rounded-lg transition ${
                  viewMode === 'grid'
                    ? 'bg-slate-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                    : 'text-slate-500 hover:text-slate-800 dark:text-zinc-400'
                }`}
                title="Kachelansicht"
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`flex h-7 w-8 items-center justify-center rounded-lg transition ${
                  viewMode === 'list'
                    ? 'bg-slate-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                    : 'text-slate-500 hover:text-slate-800 dark:text-zinc-400'
                }`}
                title="Listenansicht"
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
            Fehler bei der Plattformabfrage: {error}
          </div>
        )}

        {/* Loading Skeletons */}
        {searching && listings.length === 0 && (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="aspect-[16/10] animate-pulse bg-slate-200 dark:bg-zinc-800" />
                <div className="space-y-3 p-4">
                  <div className="h-5 w-3/4 animate-pulse rounded-md bg-slate-200 dark:bg-zinc-800" />
                  <div className="h-4 w-1/2 animate-pulse rounded-md bg-slate-100 dark:bg-zinc-800/70" />
                  <div className="h-16 animate-pulse rounded-xl bg-slate-100 dark:bg-zinc-800/60" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Empty State */}
        {!searching && response && listings.length === 0 && (
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center dark:border-zinc-800 dark:bg-zinc-900/50">
            <SearchX className="h-12 w-12 text-slate-300 dark:text-zinc-600" />
            <div className="max-w-md space-y-1 px-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Keine exakt passenden Fahrzeuge gefunden
              </h3>
              <p className="text-sm text-slate-500 dark:text-zinc-400">
                Lockere einen der Filter (z.B. Motortyp, Preislimit oder Kilometerstand) oder klicke direkt auf eine der Plattform-Karten oben.
              </p>
            </div>
            <button
              type="button"
              onClick={handleReset}
              className="mt-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700"
            >
              Filter zurücksetzen
            </button>
          </div>
        )}

        {/* Results Grid / List */}
        {listings.length > 0 && (
          <div
            className={
              viewMode === 'grid'
                ? 'grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3'
                : 'flex flex-col gap-4'
            }
          >
            {listings.map((listing) => (
              <ListingCard
                key={listing.id}
                listing={listing}
                viewMode={viewMode}
                isFavorite={favorites.some((f) => f.id === listing.id)}
                isCompared={compareList.some((c) => c.id === listing.id)}
                onToggleFavorite={handleToggleFavorite}
                onToggleCompare={handleToggleCompare}
                onOpenDetail={setSelectedListing}
              />
            ))}
          </div>
        )}
      </main>

      {/* Modals & Drawers */}
      <DetailModal
        listing={selectedListing}
        isFavorite={
          selectedListing ? favorites.some((f) => f.id === selectedListing.id) : false
        }
        isCompared={
          selectedListing ? compareList.some((c) => c.id === selectedListing.id) : false
        }
        onClose={() => setSelectedListing(null)}
        onToggleFavorite={handleToggleFavorite}
        onToggleCompare={handleToggleCompare}
      />

      <CompareModal
        open={compareOpen}
        items={compareList}
        onClose={() => setCompareOpen(false)}
        onRemove={(id) => setCompareList((p) => p.filter((c) => c.id !== id))}
        onClear={() => setCompareList([])}
      />

      <FavoritesDrawer
        open={favoritesOpen}
        favorites={favorites}
        onClose={() => setFavoritesOpen(false)}
        onRemove={(id) => setFavorites((p) => p.filter((f) => f.id !== id))}
        onClear={() => setFavorites([])}
        onOpenDetail={(item) => {
          setFavoritesOpen(false);
          setSelectedListing(item);
        }}
      />
    </div>
  );
}

export default App;

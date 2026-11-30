import React, { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  Building2,
  Calendar,
  Car,
  CarFront,
  Check,
  ChevronDown,
  Cog,
  Compass,
  Cpu,
  Euro,
  Fuel,
  Gauge,
  GitMerge,
  Layers,
  Loader2,
  MapPin,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  User,
  X,
  Zap,
} from 'lucide-react';
import {
  BodyType,
  CatalogResponse,
  DriveType,
  FuelType,
  ModelOption,
  PlatformId,
  SearchFilters,
  SellerFilter,
  TransmissionType,
} from '../../shared/types.js';
import { ComboboxInput } from './ComboboxInput.js';
import { MultiModelInput } from './MultiModelInput.js';

interface SearchPanelProps {
  filters: SearchFilters;
  onChange: (updater: (prev: SearchFilters) => SearchFilters) => void;
  onSearch: () => void;
  onReset: () => void;
  catalog: CatalogResponse | null;
  models: ModelOption[];
  modelsLoading: boolean;
  searching: boolean;
}

const FUEL_OPTIONS: Array<{ value: FuelType | ''; label: string }> = [
  { value: '', label: 'Alle Treibstoffe' },
  { value: 'benzin', label: 'Benzin' },
  { value: 'diesel', label: 'Diesel' },
  { value: 'elektro', label: 'Elektro' },
  { value: 'hybrid-benzin', label: 'Hybrid (Benzin)' },
  { value: 'hybrid-diesel', label: 'Hybrid (Diesel)' },
  { value: 'gas', label: 'Gas / CNG' },
];

const BODY_OPTIONS: Array<{ value: BodyType | ''; label: string }> = [
  { value: '', label: 'Alle Karosserien' },
  { value: 'kleinwagen', label: 'Klein- / Kompaktwagen' },
  { value: 'limousine', label: 'Limousine' },
  { value: 'kombi', label: 'Kombi / Touring' },
  { value: 'suv', label: 'SUV / Geländewagen' },
  { value: 'cabrio', label: 'Cabrio / Roadster' },
  { value: 'coupe', label: 'Sportwagen / Coupé' },
  { value: 'van', label: 'Van / Kleinbus' },
];

function parseOptionalInt(raw: string): number | null {
  const clean = raw.replace(/[^\d]/g, '');
  if (!clean) return null;
  const n = Number.parseInt(clean, 10);
  return Number.isFinite(n) ? n : null;
}

export const SearchPanel: React.FC<SearchPanelProps> = ({
  filters,
  onChange,
  onSearch,
  onReset,
  catalog,
  models,
  modelsLoading,
  searching,
}) => {
  const [showAdvanced, setShowAdvanced] = useState(true);
  const [modelQuery, setModelQuery] = useState('');

  const makeOptions = useMemo(
    () =>
      (catalog?.makes ?? []).map((m) => ({
        label: m.label,
        badge: m.popular ? 'Top' : undefined,
      })),
    [catalog]
  );

  const modelOptions = useMemo(
    () => models.map((m) => ({ label: m.label })),
    [models]
  );

  const activeAdvancedCount = useMemo(() => {
    let count = 0;
    if (filters.transmission) count++;
    if (filters.drive) count++;
    if (filters.bodyType) count++;
    if (filters.priceFrom !== null || filters.priceTo !== null) count++;
    if (filters.yearFrom !== null || filters.yearTo !== null) count++;
    if (filters.mileageFrom !== null || filters.mileageTo !== null) count++;
    if (filters.powerFromPs !== null || filters.powerToPs !== null) count++;
    if (filters.sellerType !== 'all') count++;
    if (filters.onlyWithWarranty) count++;
    if (filters.onlyWithPickerl) count++;
    if (filters.zip) count++;
    return count;
  }, [filters]);

  const togglePlatform = (id: PlatformId) => {
    onChange((prev) => {
      const exists = prev.platforms.includes(id);
      if (exists && prev.platforms.length === 1) return prev; // Keep at least 1
      const next = exists
        ? prev.platforms.filter((p) => p !== id)
        : [...prev.platforms, id];
      return { ...prev, platforms: next, page: 1 };
    });
  };

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-6 dark:border-zinc-800 dark:bg-zinc-900/90">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const pending = modelQuery.trim();
          if (pending && filters.models.length > 0 && filters.models.length < 6) {
            const exists = filters.models.some(
              (m) => m.toLowerCase() === pending.toLowerCase()
            );
            if (!exists) {
              onChange((prev) => ({
                ...prev,
                models: [...prev.models, pending],
                model: '',
                page: 1,
              }));
            }
            setModelQuery('');
            return;
          }
          onSearch();
        }}
        className="space-y-4"
      >
        {/* Primary Search Grid */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-3">
            <ComboboxInput
              label="Marke"
              value={filters.make}
              onChange={(val) => {
                if (filters.make !== val) setModelQuery('');
                onChange((prev) => ({
                  ...prev,
                  make: val,
                  model: prev.make !== val ? '' : prev.model,
                  models: prev.make !== val ? [] : prev.models,
                  page: 1,
                }));
              }}
              options={makeOptions}
              placeholder="z.B. VW, Audi, BMW..."
              icon={<CarFront className="h-4 w-4" />}
            />
          </div>

          <div className="lg:col-span-3">
            <MultiModelInput
              label="Modell(e)"
              selectedModels={filters.models}
              freeText={filters.models.length > 0 ? modelQuery : filters.model}
              onChangeModels={(nextModels) => {
                setModelQuery('');
                onChange((prev) => ({
                  ...prev,
                  models: nextModels,
                  model: '',
                  page: 1,
                }));
              }}
              onChangeFreeText={(txt) => {
                if (filters.models.length > 0) {
                  setModelQuery(txt);
                } else {
                  onChange((prev) => ({ ...prev, model: txt, page: 1 }));
                }
              }}
              options={modelOptions}
              loading={modelsLoading}
              placeholder={
                filters.make
                  ? 'Ein oder mehrere Modelle...'
                  : 'z.B. Golf, Octavia, 3er...'
              }
              icon={<Layers className="h-4 w-4" />}
            />
          </div>

          <div className="lg:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-zinc-400">
              Motortyp / Variante
            </label>
            <div className="relative flex items-center">
              <Cpu className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400 dark:text-zinc-500" />
              <input
                type="text"
                value={filters.engineType}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    engineType: e.target.value,
                    page: 1,
                  }))
                }
                placeholder="z.B. 2.0 TDI, GTI..."
                className="h-11 w-full rounded-xl border border-slate-200 bg-white pr-3 pl-10 text-sm font-medium text-slate-900 shadow-xs transition outline-none placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500"
              />
            </div>
          </div>

          <div className="lg:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-zinc-400">
              Treibstoff
            </label>
            <div className="relative flex items-center">
              {filters.fuel === 'elektro' ? (
                <Zap className="pointer-events-none absolute left-3 h-4 w-4 text-emerald-500" />
              ) : (
                <Fuel className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400 dark:text-zinc-500" />
              )}
              <select
                value={filters.fuel}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    fuel: e.target.value as FuelType | '',
                    page: 1,
                  }))
                }
                className="h-11 w-full appearance-none rounded-xl border border-slate-200 bg-white pr-8 pl-10 text-sm font-medium text-slate-900 shadow-xs transition outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
              >
                {FUEL_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-slate-400" />
            </div>
          </div>

          <div className="lg:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-zinc-400">
              Bundesland
            </label>
            <div className="relative flex items-center">
              <MapPin className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400 dark:text-zinc-500" />
              <select
                value={filters.region}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    region: e.target.value,
                    page: 1,
                  }))
                }
                className="h-11 w-full appearance-none rounded-xl border border-slate-200 bg-white pr-8 pl-10 text-sm font-medium text-slate-900 shadow-xs transition outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
              >
                <option value="">Ganz Österreich</option>
                {(catalog?.regions ?? []).map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-slate-400" />
            </div>
          </div>
        </div>

        {/* Selected Models Chip Bar */}
        {filters.models.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-emerald-50/70 px-3 py-2 dark:bg-emerald-950/30">
            <span className="mr-1 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              Ausgewählte Modelle:
            </span>
            {filters.models.map((m) => (
              <span
                key={m}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 shadow-2xs dark:border-emerald-800/60 dark:bg-zinc-900 dark:text-zinc-100"
              >
                <span>{m}</span>
                <button
                  type="button"
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      models: prev.models.filter((item) => item !== m),
                      page: 1,
                    }))
                  }
                  className="rounded p-0.5 text-slate-400 transition hover:bg-slate-100 hover:text-rose-600 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-rose-400"
                  aria-label={`${m} entfernen`}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            {filters.models.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  setModelQuery('');
                  onChange((prev) => ({ ...prev, models: [], model: '', page: 1 }));
                }}
                className="ml-auto text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
              >
                Alle entfernen
              </button>
            )}
          </div>
        )}

        {/* Quick Engine / Variant Suggestions & Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-medium text-slate-500 dark:text-zinc-400">
              Schnellwahl Motor:
            </span>
            {(catalog?.engineSuggestions ?? ['2.0 TDI', '1.5 TSI', 'GTI', 'Quattro', 'xDrive', 'Hybrid']).slice(0, 8).map((tag) => {
              const active = filters.engineType.toLowerCase() === tag.toLowerCase();
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      engineType: active ? '' : tag,
                      page: 1,
                    }))
                  }
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    active
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAdvanced((s) => !s)}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>Filter</span>
              {activeAdvancedCount > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-600 px-1.5 text-[11px] font-semibold text-white">
                  {activeAdvancedCount}
                </span>
              )}
              <ChevronDown
                className={`h-4 w-4 transition-transform ${showAdvanced ? 'rotate-180' : ''}`}
              />
            </button>

            <button
              type="button"
              onClick={() => {
                setModelQuery('');
                onReset();
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              title="Alle Filter zurücksetzen"
            >
              <RotateCcw className="h-4 w-4" />
              <span className="hidden sm:inline">Zurücksetzen</span>
            </button>

            <button
              type="submit"
              disabled={searching}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white shadow-sm shadow-emerald-600/20 transition hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-70"
            >
              {searching ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
              <span>{searching ? 'Durchsuche Plattformen...' : 'Plattformen durchsuchen'}</span>
            </button>
          </div>
        </div>

        {/* Advanced Filters */}
        {showAdvanced && (
          <div className="mt-3 space-y-4 border-t border-slate-100 pt-4 dark:border-zinc-800">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {/* Price Range */}
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-zinc-400">
                  <Euro className="h-3.5 w-3.5" />
                  <span>Preis (€)</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={filters.priceFrom ?? ''}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        priceFrom: parseOptionalInt(e.target.value),
                        page: 1,
                      }))
                    }
                    placeholder="Von"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm tabular-nums outline-none focus:border-emerald-500 focus:bg-white dark:border-zinc-800 dark:bg-zinc-950/60 dark:focus:bg-zinc-900"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    value={filters.priceTo ?? ''}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        priceTo: parseOptionalInt(e.target.value),
                        page: 1,
                      }))
                    }
                    placeholder="Bis"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm tabular-nums outline-none focus:border-emerald-500 focus:bg-white dark:border-zinc-800 dark:bg-zinc-950/60 dark:focus:bg-zinc-900"
                  />
                </div>
              </div>

              {/* Year Range */}
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-zinc-400">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>Erstzulassung (Jahr)</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={filters.yearFrom ?? ''}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        yearFrom: parseOptionalInt(e.target.value),
                        page: 1,
                      }))
                    }
                    placeholder="Ab (z.B. 2018)"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm tabular-nums outline-none focus:border-emerald-500 focus:bg-white dark:border-zinc-800 dark:bg-zinc-950/60 dark:focus:bg-zinc-900"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    value={filters.yearTo ?? ''}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        yearTo: parseOptionalInt(e.target.value),
                        page: 1,
                      }))
                    }
                    placeholder="Bis"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm tabular-nums outline-none focus:border-emerald-500 focus:bg-white dark:border-zinc-800 dark:bg-zinc-950/60 dark:focus:bg-zinc-900"
                  />
                </div>
              </div>

              {/* Mileage Range */}
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-zinc-400">
                  <Gauge className="h-3.5 w-3.5" />
                  <span>Kilometerstand (km)</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={filters.mileageFrom ?? ''}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        mileageFrom: parseOptionalInt(e.target.value),
                        page: 1,
                      }))
                    }
                    placeholder="Von"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm tabular-nums outline-none focus:border-emerald-500 focus:bg-white dark:border-zinc-800 dark:bg-zinc-950/60 dark:focus:bg-zinc-900"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    value={filters.mileageTo ?? ''}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        mileageTo: parseOptionalInt(e.target.value),
                        page: 1,
                      }))
                    }
                    placeholder="Bis (z.B. 100000)"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm tabular-nums outline-none focus:border-emerald-500 focus:bg-white dark:border-zinc-800 dark:bg-zinc-950/60 dark:focus:bg-zinc-900"
                  />
                </div>
              </div>

              {/* Power Range */}
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-zinc-400">
                  <Activity className="h-3.5 w-3.5" />
                  <span>Leistung (PS)</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={filters.powerFromPs ?? ''}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        powerFromPs: parseOptionalInt(e.target.value),
                        page: 1,
                      }))
                    }
                    placeholder="Ab PS"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm tabular-nums outline-none focus:border-emerald-500 focus:bg-white dark:border-zinc-800 dark:bg-zinc-950/60 dark:focus:bg-zinc-900"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    value={filters.powerToPs ?? ''}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        powerToPs: parseOptionalInt(e.target.value),
                        page: 1,
                      }))
                    }
                    placeholder="Bis PS"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm tabular-nums outline-none focus:border-emerald-500 focus:bg-white dark:border-zinc-800 dark:bg-zinc-950/60 dark:focus:bg-zinc-900"
                  />
                </div>
              </div>

              {/* Transmission */}
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-zinc-400">
                  <Cog className="h-3.5 w-3.5" />
                  <span>Getriebe</span>
                </label>
                <select
                  value={filters.transmission}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      transmission: e.target.value as TransmissionType | '',
                      page: 1,
                    }))
                  }
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm outline-none focus:border-emerald-500 focus:bg-white dark:border-zinc-800 dark:bg-zinc-950/60 dark:focus:bg-zinc-900"
                >
                  <option value="">Alle Getriebe</option>
                  <option value="automatik">Automatik / DSG</option>
                  <option value="schaltgetriebe">Schaltgetriebe</option>
                </select>
              </div>

              {/* Drivetrain */}
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-zinc-400">
                  <Compass className="h-3.5 w-3.5" />
                  <span>Antrieb</span>
                </label>
                <select
                  value={filters.drive}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      drive: e.target.value as DriveType | '',
                      page: 1,
                    }))
                  }
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm outline-none focus:border-emerald-500 focus:bg-white dark:border-zinc-800 dark:bg-zinc-950/60 dark:focus:bg-zinc-900"
                >
                  <option value="">Alle Antriebe</option>
                  <option value="allrad">Allrad (4x4 / Quattro / xDrive)</option>
                  <option value="front">Vorderrad</option>
                  <option value="heck">Hinterrad</option>
                </select>
              </div>

              {/* Body Type */}
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-zinc-400">
                  <Car className="h-3.5 w-3.5" />
                  <span>Karosserie</span>
                </label>
                <select
                  value={filters.bodyType}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      bodyType: e.target.value as BodyType | '',
                      page: 1,
                    }))
                  }
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm outline-none focus:border-emerald-500 focus:bg-white dark:border-zinc-800 dark:bg-zinc-950/60 dark:focus:bg-zinc-900"
                >
                  {BODY_OPTIONS.map((b) => (
                    <option key={b.value} value={b.value}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Seller Type & ZIP */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-zinc-400">
                    {filters.sellerType === 'private' ? (
                      <User className="h-3.5 w-3.5" />
                    ) : (
                      <Building2 className="h-3.5 w-3.5" />
                    )}
                    <span>Anbieter</span>
                  </label>
                  <select
                    value={filters.sellerType}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        sellerType: e.target.value as SellerFilter,
                        page: 1,
                      }))
                    }
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 text-sm outline-none focus:border-emerald-500 focus:bg-white dark:border-zinc-800 dark:bg-zinc-950/60 dark:focus:bg-zinc-900"
                  >
                    <option value="all">Alle</option>
                    <option value="dealer">Händler</option>
                    <option value="private">Privat</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-zinc-400">
                    <MapPin className="h-3.5 w-3.5" />
                    <span>PLZ (opt.)</span>
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    inputMode="numeric"
                    value={filters.zip}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        zip: e.target.value.replace(/[^\d]/g, ''),
                        page: 1,
                      }))
                    }
                    placeholder="z.B. 8010"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm tabular-nums outline-none focus:border-emerald-500 focus:bg-white dark:border-zinc-800 dark:bg-zinc-950/60 dark:focus:bg-zinc-900"
                  />
                </div>
              </div>
            </div>

            {/* Quality Toggles + Platform Selection */}
            <div className="flex flex-col gap-3 rounded-xl bg-slate-50 p-3 lg:flex-row lg:items-center lg:justify-between dark:bg-zinc-950/60">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onChange((p) => ({ ...p, excludeDamaged: !p.excludeDamaged, page: 1 }))
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    filters.excludeDamaged
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:border-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400'
                  }`}
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                  <span>Kaputte / Unfallautos ausblenden</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onChange((p) => ({ ...p, onlyWithPickerl: !p.onlyWithPickerl, page: 1 }))
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    filters.onlyWithPickerl
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:border-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400'
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Mit Pickerl §57a</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onChange((p) => ({ ...p, onlyWithWarranty: !p.onlyWithWarranty, page: 1 }))
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    filters.onlyWithWarranty
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:border-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400'
                  }`}
                >
                  <Award className="h-3.5 w-3.5" />
                  <span>Mit Garantie</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onChange((p) => ({ ...p, deduplicate: !p.deduplicate }))
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    filters.deduplicate
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:border-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400'
                  }`}
                >
                  <GitMerge className="h-3.5 w-3.5" />
                  <span>Duplikate zusammenführen</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-xs font-semibold text-slate-500 dark:text-zinc-400">
                  Plattformen:
                </span>
                {(catalog?.platforms ?? [
                  { id: 'willhaben' as PlatformId, name: 'Willhaben.at' },
                  { id: 'autoscout24' as PlatformId, name: 'AutoScout24.at' },
                  { id: 'gebrauchtwagen' as PlatformId, name: 'Gebrauchtwagen.at' },
                  { id: 'dasweltauto' as PlatformId, name: 'Das WeltAuto' },
                  { id: 'bazar' as PlatformId, name: 'Bazar.at' },
                  { id: 'pappas' as PlatformId, name: 'Pappas.at' },
                  { id: 'autopark' as PlatformId, name: 'Autopark.at' },
                ]).map((pl) => {
                  const active = filters.platforms.includes(pl.id);
                  return (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => togglePlatform(pl.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                        active
                          ? 'border-slate-900 bg-slate-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                          : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400'
                      }`}
                    >
                      {active && <Check className="h-3 w-3" />}
                      <span>{pl.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </form>
    </section>
  );
};

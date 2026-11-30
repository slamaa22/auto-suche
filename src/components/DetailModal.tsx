import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  Building2,
  Calendar,
  Car,
  CarFront,
  ChevronLeft,
  ChevronRight,
  Cog,
  Compass,
  ExternalLink,
  Fuel,
  Gauge,
  GitCompareArrows,
  Heart,
  MapPin,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { CarListing } from '../../shared/types.js';

interface DetailModalProps {
  listing: CarListing | null;
  isFavorite: boolean;
  isCompared: boolean;
  onClose: () => void;
  onToggleFavorite: (listing: CarListing) => void;
  onToggleCompare: (listing: CarListing) => void;
}

export const DetailModal: React.FC<DetailModalProps> = ({
  listing,
  isFavorite,
  isCompared,
  onClose,
  onToggleFavorite,
  onToggleCompare,
}) => {
  const [imgIdx, setImgIdx] = useState(0);

  if (!listing) return null;

  const images = listing.images;
  const activeImg = images[imgIdx] ?? images[0];

  const specs = [
    { icon: Calendar, label: 'Erstzulassung', value: listing.firstRegistration || 'k.A.' },
    {
      icon: Gauge,
      label: 'Kilometerstand',
      value:
        listing.mileageKm !== null ? `${listing.mileageKm.toLocaleString('de-AT')} km` : 'k.A.',
    },
    { icon: Fuel, label: 'Treibstoff', value: listing.fuel || 'k.A.' },
    {
      icon: Activity,
      label: 'Leistung',
      value:
        listing.powerPs !== null
          ? `${listing.powerPs} PS (${listing.powerKw} kW)`
          : 'k.A.',
    },
    { icon: Cog, label: 'Getriebe', value: listing.transmission || 'k.A.' },
    { icon: Compass, label: 'Antrieb', value: listing.drive || 'k.A.' },
    { icon: Car, label: 'Karosserie', value: listing.bodyType || 'k.A.' },
    {
      icon: MapPin,
      label: 'Standort',
      value:
        [listing.locationZip, listing.locationCity, listing.locationState]
          .filter(Boolean)
          .join(', ') || 'Österreich',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white/95 px-5 py-4 backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-900/95">
          <div className="min-w-0 pr-4">
            <h2 className="truncate text-lg font-bold text-slate-900 dark:text-white">
              {listing.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              {listing.platformName}
              {listing.sources.length > 1
                ? ` (+${listing.sources.length - 1} weitere Plattform)`
                : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
            aria-label="Schließen"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 p-5 md:grid-cols-12">
          {/* Gallery */}
          <div className="space-y-3 md:col-span-7">
            <div className="relative aspect-[16/10] overflow-hidden rounded-xl bg-slate-100 dark:bg-zinc-800">
              {activeImg ? (
                <img
                  src={activeImg}
                  alt={listing.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-slate-400">
                  <CarFront className="h-12 w-12" />
                </div>
              )}

              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setImgIdx((i) => (i - 1 + images.length) % images.length)
                    }
                    className="absolute top-1/2 left-3 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-slate-900/70 text-white hover:bg-slate-900"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setImgIdx((i) => (i + 1) % images.length)}
                    className="absolute top-1/2 right-3 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-slate-900/70 text-white hover:bg-slate-900"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>

            {images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {images.map((src, i) => (
                  <button
                    key={src + i}
                    type="button"
                    onClick={() => setImgIdx(i)}
                    className={`h-14 w-20 shrink-0 overflow-hidden rounded-lg border-2 transition ${
                      i === imgIdx
                        ? 'border-emerald-500'
                        : 'border-transparent opacity-65 hover:opacity-100'
                    }`}
                  >
                    <img src={src} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}

            {listing.subtitle && (
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-sm text-slate-700 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-300">
                <p className="mb-1 text-xs font-semibold tracking-wide text-slate-400 uppercase">
                  Ausstattung & Beschreibung
                </p>
                <p>{listing.subtitle}</p>
              </div>
            )}
          </div>

          {/* Right Column */}
          <div className="flex flex-col justify-between space-y-5 md:col-span-5">
            <div className="space-y-4">
              <div className="rounded-xl bg-slate-50 p-4 dark:bg-zinc-950/60">
                <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-zinc-400">
                  Angebotspreis
                </span>
                <div className="mt-1 text-3xl font-extrabold text-slate-900 tabular-nums dark:text-white">
                  {listing.priceFormatted}
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {listing.isDamaged && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span>{listing.damageReason || 'Unfall- / Schadfahrzeug'}</span>
                    </span>
                  )}
                  {listing.hasPickerl && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Pickerl §57a</span>
                    </span>
                  )}
                  {listing.hasWarranty && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                      <Award className="h-3.5 w-3.5" />
                      <span>Garantie / Gewährleistung</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2">
                {specs.map((s) => {
                  const Icon = s.icon;
                  return (
                    <div
                      key={s.label}
                      className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-sm dark:border-zinc-800"
                    >
                      <span className="inline-flex items-center gap-2 text-slate-500 dark:text-zinc-400">
                        <Icon className="h-4 w-4" />
                        <span>{s.label}</span>
                      </span>
                      <span className="font-semibold text-slate-900 tabular-nums dark:text-zinc-100">
                        {s.value}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-slate-100 px-3 py-2.5 text-sm dark:border-zinc-800">
                {listing.sellerType === 'private' ? (
                  <User className="h-4 w-4 text-slate-400" />
                ) : (
                  <Building2 className="h-4 w-4 text-slate-400" />
                )}
                <span className="font-medium text-slate-700 dark:text-zinc-300">
                  {listing.sellerName ||
                    (listing.sellerType === 'private' ? 'Privatanbieter' : 'Fahrzeughändler')}
                </span>
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onToggleFavorite(listing)}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-2.5 text-sm font-medium transition ${
                    isFavorite
                      ? 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800'
                  }`}
                >
                  <Heart className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} />
                  <span>{isFavorite ? 'Gemerkt' : 'Merken'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleCompare(listing)}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-2.5 text-sm font-medium transition ${
                    isCompared
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800'
                  }`}
                >
                  <GitCompareArrows className="h-4 w-4" />
                  <span>{isCompared ? 'Im Vergleich' : 'Vergleichen'}</span>
                </button>
              </div>

              {listing.sources.map((src) => (
                <a
                  key={`${src.platform}-${src.externalId}`}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700"
                >
                  <span>Auf {src.platformName} öffnen</span>
                  <ExternalLink className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  Building2,
  Calendar,
  Camera,
  CarFront,
  ChevronLeft,
  ChevronRight,
  Cog,
  ExternalLink,
  Eye,
  Fuel,
  Gauge,
  GitCompareArrows,
  Heart,
  MapPin,
  ShieldCheck,
  TrendingDown,
  User,
  Zap,
} from 'lucide-react';
import { CarListing, PlatformId } from '../../shared/types.js';

interface ListingCardProps {
  listing: CarListing;
  viewMode: 'grid' | 'list';
  isFavorite: boolean;
  isCompared: boolean;
  onToggleFavorite: (listing: CarListing) => void;
  onToggleCompare: (listing: CarListing) => void;
  onOpenDetail: (listing: CarListing) => void;
}

const PLATFORM_BADGE_STYLE: Record<PlatformId, string> = {
  willhaben:
    'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/60',
  autoscout24:
    'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60',
  gebrauchtwagen:
    'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/60',
  dasweltauto:
    'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60',
  bazar:
    'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800/60',
  pappas:
    'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/60 dark:text-cyan-300 dark:border-cyan-800/60',
  autopark:
    'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/60',
};

export const ListingCard: React.FC<ListingCardProps> = ({
  listing,
  viewMode,
  isFavorite,
  isCompared,
  onToggleFavorite,
  onToggleCompare,
  onOpenDetail,
}) => {
  const [imgIdx, setImgIdx] = useState(0);
  const [imgError, setImgError] = useState(false);

  const images = listing.images;
  const activeImg = !imgError && images.length > 0 ? images[imgIdx] : null;

  const nextImg = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (images.length > 1) {
      setImgError(false);
      setImgIdx((i) => (i + 1) % images.length);
    }
  };

  const prevImg = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (images.length > 1) {
      setImgError(false);
      setImgIdx((i) => (i - 1 + images.length) % images.length);
    }
  };

  const isList = viewMode === 'list';

  return (
    <article
      className={`group flex overflow-hidden rounded-2xl border border-slate-200/90 bg-white transition-all hover:border-slate-300 hover:shadow-lg dark:border-zinc-800 dark:bg-zinc-900/95 dark:hover:border-zinc-700 ${
        isList ? 'flex-col sm:flex-row' : 'flex-col'
      }`}
    >
      {/* Image Stage */}
      <div
        onClick={() => onOpenDetail(listing)}
        className={`relative cursor-pointer overflow-hidden bg-slate-100 dark:bg-zinc-800 ${
          isList ? 'aspect-[16/10] sm:w-72 sm:shrink-0' : 'aspect-[16/10] w-full'
        }`}
      >
        {activeImg ? (
          <img
            src={activeImg}
            alt={listing.title}
            loading="lazy"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-400 dark:text-zinc-600">
            <CarFront className="h-10 w-10" />
            <span className="text-xs font-medium">Kein Foto verfügbar</span>
          </div>
        )}

        {/* Top-left price evaluation badge */}
        {listing.priceEvaluation && (
          <div
            className={`absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold shadow-sm backdrop-blur-md ${
              listing.priceEvaluation === 'top'
                ? 'bg-emerald-600/95 text-white'
                : listing.priceEvaluation === 'good'
                  ? 'bg-teal-600/90 text-white'
                  : 'bg-slate-800/85 text-white'
            }`}
          >
            <TrendingDown className="h-3 w-3" />
            <span>
              {listing.priceEvaluation === 'top'
                ? 'Top-Preis'
                : listing.priceEvaluation === 'good'
                  ? 'Guter Preis'
                  : 'Fairer Preis'}
            </span>
          </div>
        )}

        {/* Top-right favorite / compare quick buttons */}
        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleCompare(listing);
            }}
            title="Zum Vergleich hinzufügen"
            className={`flex h-8 w-8 items-center justify-center rounded-lg backdrop-blur-md transition ${
              isCompared
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-slate-900/60 text-white hover:bg-slate-900/85'
            }`}
          >
            <GitCompareArrows className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(listing);
            }}
            title="Angebot merken"
            className={`flex h-8 w-8 items-center justify-center rounded-lg backdrop-blur-md transition ${
              isFavorite
                ? 'bg-rose-600 text-white shadow-sm'
                : 'bg-slate-900/60 text-white hover:bg-slate-900/85'
            }`}
          >
            <Heart className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} />
          </button>
        </div>

        {/* Carousel arrows */}
        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={prevImg}
              aria-label="Vorheriges Foto"
              className="absolute top-1/2 left-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-slate-900/60 text-white opacity-0 backdrop-blur-xs transition group-hover:opacity-100 hover:bg-slate-900/90"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={nextImg}
              aria-label="Nächstes Foto"
              className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-slate-900/60 text-white opacity-0 backdrop-blur-xs transition group-hover:opacity-100 hover:bg-slate-900/90"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <div className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-md bg-slate-900/70 px-2 py-0.5 text-[11px] font-medium text-white tabular-nums backdrop-blur-xs">
              <Camera className="h-3 w-3" />
              <span>
                {imgIdx + 1}/{images.length}
              </span>
            </div>
          </>
        )}
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col justify-between p-4">
        <div className="space-y-3">
          {/* Platform Badges & Price */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {listing.sources.map((src) => (
                <a
                  key={`${src.platform}-${src.externalId}`}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold transition hover:opacity-85 ${PLATFORM_BADGE_STYLE[src.platform]}`}
                >
                  <span>{src.platformName}</span>
                  <ExternalLink className="h-2.5 w-2.5" />
                </a>
              ))}
            </div>
            <div className="shrink-0 text-right">
              <div className="text-lg font-bold tracking-tight text-slate-900 tabular-nums dark:text-white">
                {listing.priceFormatted}
              </div>
            </div>
          </div>

          {/* Title & Subtitle */}
          <div>
            <h3
              onClick={() => onOpenDetail(listing)}
              className="line-clamp-2 cursor-pointer text-base font-bold leading-snug text-slate-900 transition hover:text-emerald-600 dark:text-zinc-100 dark:hover:text-emerald-400"
            >
              {listing.title}
            </h3>
            {listing.subtitle && (
              <p className="mt-1 line-clamp-1 text-xs text-slate-500 dark:text-zinc-400">
                {listing.subtitle}
              </p>
            )}
          </div>

          {/* Technical Specs Grid */}
          <div className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-xl bg-slate-50 p-2.5 text-xs text-slate-700 sm:grid-cols-3 dark:bg-zinc-950/60 dark:text-zinc-300">
            <div className="flex items-center gap-1.5 truncate">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-zinc-500" />
              <span className="truncate tabular-nums">
                {listing.firstRegistration || 'EZ k.A.'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 truncate">
              <Gauge className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-zinc-500" />
              <span className="truncate tabular-nums">
                {listing.mileageKm !== null
                  ? `${listing.mileageKm.toLocaleString('de-AT')} km`
                  : 'km k.A.'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 truncate">
              {listing.fuelNormalized === 'elektro' ? (
                <Zap className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
              ) : (
                <Fuel className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-zinc-500" />
              )}
              <span className="truncate">{listing.fuel}</span>
            </div>
            <div className="flex items-center gap-1.5 truncate">
              <Activity className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-zinc-500" />
              <span className="truncate tabular-nums">
                {listing.powerPs !== null
                  ? `${listing.powerPs} PS (${listing.powerKw} kW)`
                  : 'Leistung k.A.'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 truncate">
              <Cog className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-zinc-500" />
              <span className="truncate">{listing.transmission}</span>
            </div>
            <div className="flex items-center gap-1.5 truncate">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-zinc-500" />
              <span className="truncate">
                {[listing.locationZip, listing.locationCity].filter(Boolean).join(' ') ||
                  'Österreich'}
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-zinc-800">
          <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-zinc-400">
            <span className="inline-flex max-w-[170px] items-center gap-1 truncate">
              {listing.sellerType === 'private' ? (
                <User className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              ) : (
                <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              )}
              <span className="truncate">
                {listing.sellerName ||
                  (listing.sellerType === 'private' ? 'Privat' : 'Händler')}
              </span>
            </span>
            {listing.isDamaged && (
              <span
                title={listing.damageReason || 'Schad- / Unfallfahrzeug'}
                className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300"
              >
                <AlertTriangle className="h-3 w-3" />
                <span>{listing.damageReason || 'Schaden / Unfall'}</span>
              </span>
            )}
            {listing.hasPickerl && (
              <span
                title="Pickerl §57a vorhanden"
                className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-zinc-800 dark:text-zinc-300"
              >
                <ShieldCheck className="h-3 w-3 text-emerald-500" />
                <span>§57a</span>
              </span>
            )}
            {listing.hasWarranty && (
              <span
                title="Garantie / Gewährleistung"
                className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-zinc-800 dark:text-zinc-300"
              >
                <Award className="h-3 w-3 text-emerald-500" />
                <span>Garantie</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenDetail(listing)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Details</span>
            </button>
            <a
              href={listing.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white transition hover:bg-emerald-600 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-emerald-500 dark:hover:text-white"
            >
              <span>Inserat</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </div>
    </article>
  );
};

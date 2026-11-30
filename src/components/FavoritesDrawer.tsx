import React from 'react';
import { CarFront, ExternalLink, Heart, Trash2, X } from 'lucide-react';
import { CarListing } from '../../shared/types.js';

interface FavoritesDrawerProps {
  open: boolean;
  favorites: CarListing[];
  onClose: () => void;
  onRemove: (id: string) => void;
  onClear: () => void;
  onOpenDetail: (listing: CarListing) => void;
}

export const FavoritesDrawer: React.FC<FavoritesDrawerProps> = ({
  open,
  favorites,
  onClose,
  onRemove,
  onClear,
  onOpenDetail,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <Heart className="h-5 w-5 text-rose-500" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Gemerkte Angebote ({favorites.length})
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            {favorites.length > 0 && (
              <button
                type="button"
                onClick={onClear}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-zinc-800"
                title="Merkliste leeren"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {favorites.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-slate-500 dark:text-zinc-400">
              <Heart className="h-9 w-9 text-slate-300 dark:text-zinc-700" />
              <p className="text-sm font-medium">Noch keine Fahrzeuge gemerkt.</p>
            </div>
          ) : (
            favorites.map((item) => (
              <div
                key={item.id}
                className="flex gap-3 rounded-xl border border-slate-200 p-2.5 transition hover:border-slate-300 dark:border-zinc-800 dark:hover:border-zinc-700"
              >
                <div
                  onClick={() => onOpenDetail(item)}
                  className="h-20 w-24 shrink-0 cursor-pointer overflow-hidden rounded-lg bg-slate-100 dark:bg-zinc-800"
                >
                  {item.images[0] ? (
                    <img
                      src={item.images[0]}
                      alt={item.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-slate-400">
                      <CarFront className="h-6 w-6" />
                    </div>
                  )}
                </div>
                <div className="flex min-w-0 flex-1 flex-col justify-between">
                  <div>
                    <h3
                      onClick={() => onOpenDetail(item)}
                      className="line-clamp-1 cursor-pointer text-sm font-semibold text-slate-900 hover:text-emerald-600 dark:text-zinc-100"
                    >
                      {item.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-zinc-400">
                      {item.priceFormatted} ·{' '}
                      {item.mileageKm !== null
                        ? `${item.mileageKm.toLocaleString('de-AT')} km`
                        : 'k.A.'}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                    >
                      <span>{item.platformName}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() => onRemove(item.id)}
                      className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-zinc-800"
                      title="Entfernen"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
};

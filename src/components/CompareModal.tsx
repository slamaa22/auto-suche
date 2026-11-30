import React from 'react';
import { CarFront, ExternalLink, Trash2, Trophy, X } from 'lucide-react';
import { CarListing } from '../../shared/types.js';

interface CompareModalProps {
  open: boolean;
  items: CarListing[];
  onClose: () => void;
  onRemove: (id: string) => void;
  onClear: () => void;
}

export const CompareModal: React.FC<CompareModalProps> = ({
  open,
  items,
  onClose,
  onRemove,
  onClear,
}) => {
  if (!open) return null;

  const prices = items.map((i) => i.price).filter((v): v is number => v !== null);
  const mileages = items.map((i) => i.mileageKm).filter((v): v is number => v !== null);
  const years = items.map((i) => i.year).filter((v): v is number => v !== null);
  const powers = items.map((i) => i.powerPs).filter((v): v is number => v !== null);

  const minPrice = prices.length ? Math.min(...prices) : null;
  const minMileage = mileages.length ? Math.min(...mileages) : null;
  const maxYear = years.length ? Math.max(...years) : null;
  const maxPower = powers.length ? Math.max(...powers) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white/95 px-5 py-4 backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-900/95">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Fahrzeugvergleich ({items.length}/4)
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Beste Werte pro Kategorie werden automatisch hervorgehoben
            </p>
          </div>
          <div className="flex items-center gap-2">
            {items.length > 0 && (
              <button
                type="button"
                onClick={onClear}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Alle entfernen</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-16 text-center text-slate-500 dark:text-zinc-400">
            <CarFront className="h-10 w-10 text-slate-300 dark:text-zinc-600" />
            <p className="text-sm font-medium">
              Wähle bis zu 4 Fahrzeuge über das Vergleichs-Icon aus, um sie direkt zu vergleichen.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto p-5">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr>
                  <th className="w-40 border-b border-slate-100 pb-3 text-xs font-semibold text-slate-500 uppercase dark:border-zinc-800 dark:text-zinc-400">
                    Fahrzeug
                  </th>
                  {items.map((item) => (
                    <th
                      key={item.id}
                      className="border-b border-slate-100 px-3 pb-3 align-top dark:border-zinc-800"
                    >
                      <div className="relative mb-2 aspect-[16/10] overflow-hidden rounded-xl bg-slate-100 dark:bg-zinc-800">
                        {item.images[0] ? (
                          <img
                            src={item.images[0]}
                            alt={item.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-slate-400">
                            <CarFront className="h-7 w-7" />
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => onRemove(item.id)}
                          className="absolute top-1.5 right-1.5 rounded-lg bg-slate-900/70 p-1 text-white hover:bg-rose-600"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="line-clamp-2 text-sm font-bold text-slate-900 dark:text-white">
                        {item.title}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                <tr>
                  <td className="py-3 font-medium text-slate-500 dark:text-zinc-400">Preis</td>
                  {items.map((i) => {
                    const best = minPrice !== null && i.price === minPrice;
                    return (
                      <td key={i.id} className="px-3 py-3 font-bold tabular-nums">
                        <span
                          className={`inline-flex items-center gap-1.5 ${
                            best ? 'text-emerald-600 dark:text-emerald-400' : ''
                          }`}
                        >
                          {i.priceFormatted}
                          {best && <Trophy className="h-3.5 w-3.5" />}
                        </span>
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-3 font-medium text-slate-500 dark:text-zinc-400">
                    Kilometerstand
                  </td>
                  {items.map((i) => {
                    const best = minMileage !== null && i.mileageKm === minMileage;
                    return (
                      <td key={i.id} className="px-3 py-3 tabular-nums">
                        <span
                          className={`inline-flex items-center gap-1.5 ${
                            best ? 'font-semibold text-emerald-600 dark:text-emerald-400' : ''
                          }`}
                        >
                          {i.mileageKm !== null
                            ? `${i.mileageKm.toLocaleString('de-AT')} km`
                            : 'k.A.'}
                          {best && <Trophy className="h-3.5 w-3.5" />}
                        </span>
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-3 font-medium text-slate-500 dark:text-zinc-400">
                    Erstzulassung
                  </td>
                  {items.map((i) => {
                    const best = maxYear !== null && i.year === maxYear;
                    return (
                      <td key={i.id} className="px-3 py-3 tabular-nums">
                        <span
                          className={`inline-flex items-center gap-1.5 ${
                            best ? 'font-semibold text-emerald-600 dark:text-emerald-400' : ''
                          }`}
                        >
                          {i.firstRegistration || 'k.A.'}
                          {best && <Trophy className="h-3.5 w-3.5" />}
                        </span>
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-3 font-medium text-slate-500 dark:text-zinc-400">Leistung</td>
                  {items.map((i) => {
                    const best = maxPower !== null && i.powerPs === maxPower;
                    return (
                      <td key={i.id} className="px-3 py-3 tabular-nums">
                        <span
                          className={`inline-flex items-center gap-1.5 ${
                            best ? 'font-semibold text-emerald-600 dark:text-emerald-400' : ''
                          }`}
                        >
                          {i.powerPs !== null ? `${i.powerPs} PS (${i.powerKw} kW)` : 'k.A.'}
                          {best && <Trophy className="h-3.5 w-3.5" />}
                        </span>
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-3 font-medium text-slate-500 dark:text-zinc-400">Treibstoff</td>
                  {items.map((i) => (
                    <td key={i.id} className="px-3 py-3">
                      {i.fuel}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 font-medium text-slate-500 dark:text-zinc-400">Getriebe</td>
                  {items.map((i) => (
                    <td key={i.id} className="px-3 py-3">
                      {i.transmission}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 font-medium text-slate-500 dark:text-zinc-400">Standort</td>
                  {items.map((i) => (
                    <td key={i.id} className="px-3 py-3">
                      {[i.locationZip, i.locationCity].filter(Boolean).join(' ') || 'Österreich'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 font-medium text-slate-500 dark:text-zinc-400">Plattform</td>
                  {items.map((i) => (
                    <td key={i.id} className="px-3 py-3">
                      <a
                        href={i.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                      >
                        <span>{i.platformName}</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

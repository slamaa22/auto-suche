import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  GitMerge,
  Loader2,
  MinusCircle,
  ShieldAlert,
} from 'lucide-react';
import { PlatformResultMeta } from '../../shared/types.js';

interface PlatformStatusBarProps {
  platforms: PlatformResultMeta[];
  searching: boolean;
  totalCombined: number;
  deduplicatedCount: number;
  damagedFilteredCount: number;
  displayedCount: number;
  totalDurationMs: number;
}

const PLATFORM_ACCENT: Record<string, string> = {
  willhaben: 'bg-sky-500',
  autoscout24: 'bg-amber-500',
  gebrauchtwagen: 'bg-indigo-500',
  dasweltauto: 'bg-emerald-500',
  bazar: 'bg-orange-500',
  pappas: 'bg-cyan-500',
  autopark: 'bg-rose-500',
};

export const PlatformStatusBar: React.FC<PlatformStatusBarProps> = ({
  platforms,
  searching,
  totalCombined,
  deduplicatedCount,
  damagedFilteredCount,
  displayedCount,
  totalDurationMs,
}) => {
  if (platforms.length === 0 && !searching) return null;

  return (
    <div className="space-y-3">
      {/* Platform cards strip */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {platforms.map((p) => (
          <a
            key={p.platform}
            href={p.searchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 transition hover:border-slate-300 hover:shadow-xs dark:border-zinc-800 dark:bg-zinc-900/90 dark:hover:border-zinc-700"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className={`h-8 w-1 shrink-0 rounded-full ${PLATFORM_ACCENT[p.platform] ?? 'bg-slate-400'}`}
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-sm font-semibold text-slate-900 dark:text-zinc-100">
                    {p.platformName}
                  </span>
                  {searching ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-500" />
                  ) : p.status === 'ok' ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  ) : p.status === 'skipped' ? (
                    <MinusCircle className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  ) : (
                    <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-500" />
                  )}
                </div>
                <p className="truncate text-xs text-slate-500 dark:text-zinc-400">
                  {p.status === 'ok' ? (
                    <span className="tabular-nums">
                      {p.totalFound.toLocaleString('de-AT')} Treffer ({p.returnedCount} geladen)
                    </span>
                  ) : (
                    p.error || 'Übersprungen'
                  )}
                </p>
              </div>
            </div>
            <div className="ml-2 flex shrink-0 items-center gap-1.5 text-xs text-slate-400 group-hover:text-emerald-600 dark:text-zinc-500 dark:group-hover:text-emerald-400">
              <span className="tabular-nums">{p.durationMs}ms</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </div>
          </a>
        ))}
      </div>

      {/* Summary bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-zinc-400">
        <div className="flex flex-wrap items-center gap-2.5">
          <span>
            <strong className="font-semibold text-slate-800 tabular-nums dark:text-zinc-200">
              {displayedCount}
            </strong>{' '}
            passende Angebote geladen (aus{' '}
            <strong className="font-semibold text-slate-800 tabular-nums dark:text-zinc-200">
              {totalCombined.toLocaleString('de-AT')}
            </strong>{' '}
            Plattform-Treffern)
          </span>
          {damagedFilteredCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
              <ShieldAlert className="h-3 w-3" />
              <span className="tabular-nums">
                {damagedFilteredCount} defekte / Unfallautos ausgeblendet
              </span>
            </span>
          )}
          {deduplicatedCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              <GitMerge className="h-3 w-3" />
              <span className="tabular-nums">{deduplicatedCount} Duplikate zusammengeführt</span>
            </span>
          )}
        </div>
        <div className="inline-flex items-center gap-1 tabular-nums">
          <Clock className="h-3.5 w-3.5" />
          <span>Suchzeit: {totalDurationMs} ms</span>
        </div>
      </div>
    </div>
  );
};

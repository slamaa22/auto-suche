import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Loader2, Plus, X } from 'lucide-react';
import { ComboboxOption } from './ComboboxInput.js';

interface MultiModelInputProps {
  label: string;
  selectedModels: string[];
  freeText: string;
  onChangeModels: (models: string[]) => void;
  onChangeFreeText: (text: string) => void;
  options: ComboboxOption[];
  placeholder: string;
  icon: React.ReactNode;
  loading?: boolean;
  maxModels?: number;
}

export const MultiModelInput: React.FC<MultiModelInputProps> = ({
  label,
  selectedModels,
  freeText,
  onChangeModels,
  onChangeFreeText,
  options,
  placeholder,
  icon,
  loading = false,
  maxModels = 6,
}) => {
  const [open, setOpen] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedSet = useMemo(
    () => new Set(selectedModels.map((m) => m.toLowerCase())),
    [selectedModels]
  );

  const filtered = useMemo(() => {
    const q = freeText.trim().toLowerCase();
    if (!q) return options.slice(0, 80);
    const starts: ComboboxOption[] = [];
    const contains: ComboboxOption[] = [];
    for (const opt of options) {
      const l = opt.label.toLowerCase();
      if (l.startsWith(q)) starts.push(opt);
      else if (l.includes(q)) contains.push(opt);
    }
    return [...starts, ...contains].slice(0, 80);
  }, [options, freeText]);

  const showCustomAdd = useMemo(() => {
    const q = freeText.trim();
    if (!q) return false;
    const ql = q.toLowerCase();
    if (selectedSet.has(ql)) return false;
    return !options.some((o) => o.label.toLowerCase() === ql);
  }, [freeText, options, selectedSet]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleModel = (modelLabel: string) => {
    const clean = modelLabel.trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (selectedSet.has(key)) {
      onChangeModels(selectedModels.filter((m) => m.toLowerCase() !== key));
    } else if (selectedModels.length < maxModels) {
      onChangeModels([...selectedModels, clean]);
    }
    onChangeFreeText('');
    setHighlightIndex(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setOpen(true);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIndex((prev) => Math.min(prev + 1, filtered.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter') {
      if (open && highlightIndex >= 0 && filtered[highlightIndex]) {
        e.preventDefault();
        toggleModel(filtered[highlightIndex].label);
      } else if (freeText.trim()) {
        e.preventDefault();
        toggleModel(freeText.trim());
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  const hasContent = selectedModels.length > 0 || freeText.length > 0;

  return (
    <div ref={containerRef} className="relative">
      <label className="mb-1.5 flex items-center justify-between text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-zinc-400">
        <span>{label}</span>
        {selectedModels.length > 0 && (
          <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold tracking-normal text-emerald-700 normal-case dark:bg-emerald-950/60 dark:text-emerald-300">
            {selectedModels.length} gewählt
          </span>
        )}
      </label>
      <div className="relative flex items-center">
        <span className="pointer-events-none absolute left-3 text-slate-400 dark:text-zinc-500">
          {icon}
        </span>
        <input
          type="text"
          value={freeText}
          onFocus={() => {
            setOpen(true);
            setHighlightIndex(-1);
          }}
          onChange={(e) => {
            onChangeFreeText(e.target.value);
            setOpen(true);
            setHighlightIndex(-1);
          }}
          onKeyDown={handleKeyDown}
          placeholder={
            selectedModels.length > 0
              ? 'Weiteres Modell hinzufügen...'
              : placeholder
          }
          className="h-11 w-full rounded-xl border border-slate-200 bg-white pr-14 pl-10 text-sm font-medium text-slate-900 shadow-xs transition outline-none placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-emerald-500"
        />
        <div className="absolute right-2 flex items-center gap-1">
          {loading && <Loader2 className="h-4 w-4 animate-spin text-emerald-500" />}
          {hasContent && (
            <button
              type="button"
              onClick={() => {
                onChangeModels([]);
                onChangeFreeText('');
                setOpen(true);
              }}
              className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              aria-label="Alle Modelle zurücksetzen"
              title="Modelle zurücksetzen"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
            aria-label="Modelle auswählen"
          >
            <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>

      {open && (
        <div className="absolute z-40 mt-1.5 max-h-68 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
          {selectedModels.length >= maxModels && (
            <div className="mb-1 rounded-lg bg-amber-50 px-3 py-1.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
              Maximal {maxModels} Modelle gleichzeitig auswählbar
            </div>
          )}

          {showCustomAdd && selectedModels.length < maxModels && (
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                toggleModel(freeText.trim());
              }}
              className="mb-1 flex w-full items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-left text-sm font-medium text-emerald-700 transition hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span className="truncate">„{freeText.trim()}“ hinzufügen</span>
            </button>
          )}

          {filtered.length === 0 && !showCustomAdd ? (
            <div className="px-3 py-2.5 text-xs text-slate-500 dark:text-zinc-400">
              {freeText.trim()
                ? `Freitext-Suche nach "${freeText.trim()}" wird verwendet (Enter zum Hinzufügen)`
                : 'Zuerst eine Marke wählen oder Modell eintippen'}
            </div>
          ) : (
            filtered.map((opt, idx) => {
              const isSelected = selectedSet.has(opt.label.toLowerCase());
              const isHighlighted = idx === highlightIndex;
              const disabledAdd = !isSelected && selectedModels.length >= maxModels;
              return (
                <button
                  key={`${opt.label}-${idx}`}
                  type="button"
                  disabled={disabledAdd}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    if (!disabledAdd) toggleModel(opt.label);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition ${
                    isHighlighted
                      ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : isSelected
                        ? 'bg-emerald-50/70 font-semibold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'text-slate-700 hover:bg-slate-50 disabled:opacity-45 dark:text-zinc-300 dark:hover:bg-zinc-800/70'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                        isSelected
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-300 bg-white dark:border-zinc-700 dark:bg-zinc-950'
                      }`}
                    >
                      {isSelected && <Check className="h-3 w-3" />}
                    </span>
                    <span className="truncate">{opt.label}</span>
                  </span>
                  {opt.badge && (
                    <span className="ml-2 shrink-0 rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-emerald-600 uppercase dark:text-emerald-400">
                      {opt.badge}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

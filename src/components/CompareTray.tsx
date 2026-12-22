import { AnimatePresence, motion } from 'framer-motion';
import { GitCompareArrows, Trash2, X } from 'lucide-react';
import { SHIPS } from '../data/ships';
import { WEAPONS } from '../data/weapons';
import { formatMessage, useLang } from '../i18n/LanguageContext';

export interface CompareTrayState {
  type: 'ships' | 'weapons';
  ids: string[];
}

interface CompareTrayProps {
  tray: CompareTrayState;
  onRemove: (id: string) => void;
  onClear: () => void;
  onCompare: () => void;
}

export function CompareTray({ tray, onRemove, onClear, onCompare }: CompareTrayProps) {
  const { t } = useLang();
  const isVisible = tray.ids.length > 0;
  const canCompare = tray.ids.length >= 2;

  const resolveItem = (id: string) => {
    if (tray.type === 'ships') {
      const s = SHIPS.find((x) => x.id === id);
      return s ? { id: s.id, name: s.name, imageUrl: s.imageUrl } : null;
    }
    const w = WEAPONS.find((x) => x.id === id);
    return w ? { id: w.id, name: w.name, imageUrl: w.imageUrl } : null;
  };

  const slots = [0, 1, 2].map((idx) => (tray.ids[idx] ? resolveItem(tray.ids[idx]) : null));

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="fixed bottom-4 inset-x-0 z-40 px-3 sm:px-6 pointer-events-none"
        >
          <div className="max-w-4xl mx-auto pointer-events-auto bridge-panel rounded-2xl border border-line-strong bg-surface/95 backdrop-blur-md shadow-[var(--c-shadow-overlay)] p-2.5 sm:p-3">
            <div className="flex flex-col md:flex-row md:items-center gap-2.5 sm:gap-3">
              {/* 3 Compact Slots */}
              <div className="grid grid-cols-3 gap-2 flex-1 min-w-0">
                {slots.map((item, idx) =>
                  item ? (
                    <div
                      key={item.id}
                      className="flex items-center gap-2 rounded-xl border border-cobalt-border bg-cobalt-soft/60 px-2 py-1.5 min-w-0"
                    >
                      {item.imageUrl && (
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="size-8 sm:w-10 sm:h-7 rounded-md object-cover bg-raised border border-line shrink-0 hidden xs:block sm:block"
                        />
                      )}
                      <span className="text-xs font-medium text-ink truncate flex-1 min-w-0">
                        {item.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemove(item.id)}
                        aria-label={formatMessage(t.tray.removeItem, { name: item.name })}
                        className="inline-flex size-5 items-center justify-center rounded-md text-ink-3 hover:bg-raised hover:text-ink transition-colors cursor-pointer shrink-0"
                      >
                        <X className="size-3.5" strokeWidth={1.75} />
                      </button>
                    </div>
                  ) : (
                    <div
                      key={`empty-${idx}`}
                      className="flex items-center justify-center rounded-xl border border-dashed border-line-strong bg-canvas/50 px-2 py-2.5 text-[11px] text-ink-3 min-w-0"
                    >
                      <span className="truncate">{t.tray.emptySlot}</span>
                    </div>
                  )
                )}
              </div>

              {/* Actions */}
              <div className="flex items-center justify-between md:justify-end gap-2 shrink-0">
                <span className="font-mono-stat text-xs font-medium text-ink-2 px-1">
                  {tray.ids.length}/3
                </span>
                <button
                  type="button"
                  onClick={onClear}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-canvas px-2.5 text-xs text-ink-2 hover:bg-raised hover:text-ink transition-colors cursor-pointer"
                >
                  <Trash2 className="size-3.5" strokeWidth={1.5} />
                  <span>{t.tray.clear}</span>
                </button>
                <button
                  type="button"
                  disabled={!canCompare}
                  onClick={onCompare}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-cobalt-solid px-3.5 text-xs font-medium text-white shadow-[var(--c-shadow-card)] hover:bg-cobalt-hover disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                >
                  <GitCompareArrows className="size-3.5" strokeWidth={1.6} />
                  <span>{formatMessage(t.tray.compareBtn, { count: tray.ids.length })}</span>
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

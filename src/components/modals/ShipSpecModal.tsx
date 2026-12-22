import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import type {
  Ship,
  SpecializationDefinition,
  SpecializationSelection,
} from '../../types/mw';
import { useLang } from '../../i18n/LanguageContext';
import { translateNation, translateShipClass } from '../../i18n/labels';
import { RarityBadge } from '../Badges';
import { SpecializationPanel } from '../SpecializationPanel';

interface ShipSpecModalProps {
  isOpen: boolean;
  ship: Ship;
  definition: SpecializationDefinition | null;
  selection: SpecializationSelection;
  onChange: (next: SpecializationSelection) => void;
  onClose: () => void;
}

export function ShipSpecModal({
  isOpen,
  ship,
  definition,
  selection,
  onChange,
  onClose,
}: ShipSpecModalProps) {
  const { lang, t } = useLang();

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && definition && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--c-backdrop)] backdrop-blur-[2px] p-4"
        >
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="bridge-panel w-full max-w-5xl max-h-[90vh] flex flex-col rounded-2xl overflow-hidden shadow-2xl"
          >
            {/* Header */}
            <div className="shrink-0 flex items-start justify-between gap-4 border-b border-line px-5 sm:px-6 py-4 bg-surface">
              <div className="flex items-center gap-3 min-w-0">
                {ship.imageUrl && (
                  <img
                    src={ship.imageUrl}
                    alt={ship.name}
                    className="w-16 h-11 rounded-lg object-cover bg-raised border border-line shrink-0"
                  />
                )}
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap text-xs text-ink-3">
                    <span className="font-mono-stat text-ink-2">
                      T{ship.tier} · {ship.hullCode}
                    </span>
                    <span>·</span>
                    <span>{translateShipClass(ship.shipClass, lang)}</span>
                    <span>·</span>
                    <span>{translateNation(ship.nation, lang)}</span>
                    <RarityBadge rarity={ship.rarity} />
                  </div>
                  <h2 className="text-lg font-semibold tracking-[-0.01em] text-ink truncate">
                    {ship.name}
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label={t.modals.closeShipSpecModal}
                className="inline-flex size-8 items-center justify-center rounded-lg border border-line bg-canvas text-ink-3 hover:bg-raised hover:text-ink transition-colors duration-150 cursor-pointer shrink-0"
              >
                <X className="size-4" strokeWidth={1.5} />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto modal-scrollbar p-5 sm:p-6">
              <SpecializationPanel
                kind="ship"
                definition={definition}
                selection={selection}
                onChange={onChange}
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

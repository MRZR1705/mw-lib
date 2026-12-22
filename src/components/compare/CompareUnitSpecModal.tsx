import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import type {
  Rarity,
  SpecializationDefinition,
  SpecializationSelection,
} from '../../types/mw';
import { useLang } from '../../i18n/LanguageContext';
import { translateNation } from '../../i18n/labels';
import { RarityBadge } from '../Badges';
import { SpecializationPanel } from '../SpecializationPanel';
import type { CompareSide } from './CompareLoadoutColumn';

interface CompareUnitSpecModalProps {
  isOpen: boolean;
  kind: 'ship' | 'weapon';
  side: CompareSide;
  title: string;
  imageUrl?: string;
  tier: number;
  subtitle: string;
  nation: string;
  rarity: Rarity;
  definition: SpecializationDefinition | null;
  selection: SpecializationSelection;
  onChange: (next: SpecializationSelection) => void;
  onClose: () => void;
}

export function CompareUnitSpecModal({
  isOpen,
  kind,
  side,
  title,
  imageUrl,
  tier,
  subtitle,
  nation,
  rarity,
  definition,
  selection,
  onChange,
  onClose,
}: CompareUnitSpecModalProps) {
  const { lang, t } = useLang();

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const dotClass =
    side === 'A'
      ? 'bg-cobalt-solid'
      : side === 'B'
        ? 'bg-ink-2'
        : 'bg-emerald-500';
  const unitLabel =
    side === 'A' ? t.compare.unitA : side === 'B' ? t.compare.unitB : t.compare.unitC;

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
                {imageUrl && (
                  <img
                    src={imageUrl}
                    alt={title}
                    className={`${
                      kind === 'ship' ? 'w-16 h-11' : 'size-11'
                    } rounded-lg object-cover bg-raised border border-line shrink-0`}
                  />
                )}
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap text-xs text-ink-3">
                    <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                      <span aria-hidden="true" className={`size-2 rounded-full ${dotClass}`} />
                      {unitLabel}
                    </span>
                    <span>·</span>
                    <span className="font-mono-stat text-ink-2">T{tier}</span>
                    <span>·</span>
                    <span>{subtitle}</span>
                    <span>·</span>
                    <span>{translateNation(nation, lang)}</span>
                    <RarityBadge rarity={rarity} />
                  </div>
                  <h2 className="text-lg font-semibold tracking-[-0.01em] text-ink truncate">
                    {title}
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label={
                  kind === 'ship' ? t.modals.closeShipSpecModal : t.compare.closeSlotSpecModal
                }
                className="inline-flex size-8 items-center justify-center rounded-lg border border-line bg-canvas text-ink-3 hover:bg-raised hover:text-ink transition-colors duration-150 cursor-pointer shrink-0"
              >
                <X className="size-4" strokeWidth={1.5} />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto modal-scrollbar p-5 sm:p-6">
              <SpecializationPanel
                kind={kind}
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

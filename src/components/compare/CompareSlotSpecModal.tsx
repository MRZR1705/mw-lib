import { AnimatePresence, motion } from 'framer-motion';
import { Lock, X } from 'lucide-react';
import type {
  SpecializationDefinition,
  SpecializationSelection,
  Weapon,
  WeaponSlot,
} from '../../types/mw';
import { SpecializationPanel } from '../SpecializationPanel';

interface CompareSlotSpecModalProps {
  target: { side: 'A' | 'B'; slot: WeaponSlot; weapon: Weapon } | null;
  definition: SpecializationDefinition | null;
  selection: SpecializationSelection;
  onChange: (next: SpecializationSelection) => void;
  onClose: () => void;
}

export function CompareSlotSpecModal({
  target,
  definition,
  selection,
  onChange,
  onClose,
}: CompareSlotSpecModalProps) {
  return (
    <AnimatePresence>
      {target && definition && (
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
            className="bridge-panel w-full max-w-5xl max-h-[90vh] overflow-y-auto rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-line pb-3">
              <div className="flex items-center gap-3 min-w-0">
                {target.weapon.imageUrl && (
                  <img
                    src={target.weapon.imageUrl}
                    alt={target.weapon.name}
                    className="size-11 rounded-lg object-cover bg-raised border border-line shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap text-xs text-ink-3">
                    <span className="font-mono-stat font-medium text-ink">
                      Unit {target.side}
                    </span>
                    <span>·</span>
                    <span className="font-mono-stat">{target.slot.count}×</span>
                    <span>{target.slot.category}</span>
                    {target.slot.locked && (
                      <span className="inline-flex items-center gap-1">
                        <Lock className="size-3" strokeWidth={1.5} />
                        Locked
                      </span>
                    )}
                  </div>
                  <h2 className="text-lg font-semibold tracking-[-0.01em] text-ink truncate">
                    {target.weapon.name}
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close weapon specialization modal"
                className="inline-flex size-8 items-center justify-center rounded-lg border border-line bg-canvas text-ink-3 hover:bg-raised hover:text-ink transition-colors duration-150 cursor-pointer shrink-0"
              >
                <X className="size-4" strokeWidth={1.5} />
              </button>
            </div>

            <SpecializationPanel
              kind="weapon"
              definition={definition}
              selection={selection}
              onChange={onChange}
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

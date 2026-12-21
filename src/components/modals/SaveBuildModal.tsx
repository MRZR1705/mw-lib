import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BookmarkPlus, X } from 'lucide-react';
import { useLang } from '../../i18n/LanguageContext';

interface SaveBuildModalProps {
  isOpen: boolean;
  defaultName: string;
  editingBuildName?: string | null;
  onSaveNew: (name: string) => void;
  onUpdateExisting?: (name: string) => void;
  onClose: () => void;
}

export function SaveBuildModal({
  isOpen,
  defaultName,
  editingBuildName,
  onSaveNew,
  onUpdateExisting,
  onClose,
}: SaveBuildModalProps) {
  const { t } = useLang();
  const [name, setName] = useState(defaultName);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setName(editingBuildName || defaultName);
      const t = window.setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 40);
      return () => window.clearTimeout(t);
    }
  }, [isOpen, defaultName, editingBuildName]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const trimmed = name.trim();
  const canSubmit = trimmed.length > 0;

  return (
    <AnimatePresence>
      {isOpen && (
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
            className="bridge-panel w-full max-w-md rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <BookmarkPlus className="size-4 text-cobalt" strokeWidth={1.5} />
                <h2 className="text-base font-semibold text-ink">{t.modals.saveBuildTitle}</h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={t.modals.closeSaveBuild}
                className="inline-flex size-8 items-center justify-center rounded-lg border border-line bg-canvas text-ink-3 hover:bg-raised hover:text-ink transition-colors cursor-pointer"
              >
                <X className="size-4" strokeWidth={1.5} />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!canSubmit) return;
                if (editingBuildName && onUpdateExisting) {
                  onUpdateExisting(trimmed);
                } else {
                  onSaveNew(trimmed);
                }
                onClose();
              }}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <label htmlFor="save-build-name" className="block text-xs text-ink-2">
                  {t.modals.buildName}
                </label>
                <input
                  ref={inputRef}
                  id="save-build-name"
                  type="text"
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={defaultName}
                  className="h-10 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink placeholder:text-ink-3 focus:bg-surface focus:outline-none focus:border-cobalt transition-colors"
                />
                {editingBuildName && (
                  <p className="text-xs text-ink-3">
                    {t.modals.currentlyEditing}{' '}
                    <span className="font-medium text-ink-2">{editingBuildName}</span>
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex h-9 items-center rounded-lg border border-line bg-surface px-3.5 text-[13px] text-ink-2 hover:bg-raised hover:text-ink transition-colors cursor-pointer"
                >
                  {t.common.cancel}
                </button>

                {editingBuildName && onUpdateExisting ? (
                  <>
                    <button
                      type="button"
                      disabled={!canSubmit}
                      onClick={() => {
                        onSaveNew(trimmed);
                        onClose();
                      }}
                      className="inline-flex h-9 items-center rounded-lg border border-line bg-canvas px-3.5 text-[13px] font-medium text-ink hover:bg-raised disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      {t.modals.saveAsNew}
                    </button>
                    <button
                      type="submit"
                      disabled={!canSubmit}
                      className="inline-flex h-9 items-center rounded-lg bg-cobalt-solid px-4 text-[13px] font-medium text-white hover:bg-cobalt-hover disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      {t.modals.updateExisting}
                    </button>
                  </>
                ) : (
                  <button
                    type="submit"
                    disabled={!canSubmit}
                    className="inline-flex h-9 items-center rounded-lg bg-cobalt-solid px-4 text-[13px] font-medium text-white hover:bg-cobalt-hover disabled:opacity-40 transition-colors cursor-pointer"
                  >
                    {t.modals.saveBuild}
                  </button>
                )}
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

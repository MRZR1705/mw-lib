import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bookmark, Check, Link2, Trash2, Upload, X } from 'lucide-react';
import { SHIPS } from '../../data/ships';
import type { StatMode } from '../../types/mw';
import { getDefaultLoadout } from '../../utils/calculations';
import { buildShareUrl, createBuildSharePayload } from '../../utils/buildShare';
import type { SavedBuild } from '../../utils/savedBuilds';
import { formatMessage, useLang } from '../../i18n/LanguageContext';

interface SavedBuildsModalProps {
  isOpen: boolean;
  builds: SavedBuild[];
  activeBuildId: string | null;
  statMode: StatMode;
  onLoad: (build: SavedBuild) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

function formatUpdatedDate(timestamp: number, lang: string): string {
  try {
    return new Intl.DateTimeFormat(lang === 'id' ? 'id-ID' : 'en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(timestamp));
  } catch {
    return '';
  }
}

function countChangedSlots(build: SavedBuild): number {
  const ship = SHIPS.find((s) => s.id === build.shipId);
  if (!ship) return Object.keys(build.slots).length;
  const stock = getDefaultLoadout(ship);
  let changed = 0;
  for (const slot of ship.slots) {
    if (slot.locked) continue;
    const picked = build.slots[slot.id];
    if (picked && picked !== stock[slot.id]) {
      changed++;
    }
  }
  return changed;
}

export function SavedBuildsModal({
  isOpen,
  builds,
  activeBuildId,
  statMode,
  onLoad,
  onDelete,
  onClose,
}: SavedBuildsModalProps) {
  const { lang, t } = useLang();
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const handleCopyLink = async (build: SavedBuild) => {
    const ship = SHIPS.find((s) => s.id === build.shipId);
    const payload = ship
      ? createBuildSharePayload({
          ship,
          slots: build.slots,
          shipSpecsEncoded: build.shipSpecs,
          weaponSpecsEncoded: build.weaponSpecs,
        })
      : undefined;
    const url = buildShareUrl({
      shipId: build.shipId,
      statMode,
      payload,
    });
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedId(build.id);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === build.id ? null : prev));
    }, 1800);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--c-backdrop)] backdrop-blur-[2px] p-3 sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="bridge-panel w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl overflow-hidden shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-line bg-canvas/70">
              <div className="flex items-center gap-2">
                <Bookmark className="size-4 text-cobalt" strokeWidth={1.5} />
                <h2 className="text-base font-semibold text-ink">{t.modals.savedBuildsTitle}</h2>
                <span className="font-mono-stat text-xs text-ink-3">{builds.length}</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={t.modals.closeSavedBuilds}
                className="inline-flex size-8 items-center justify-center rounded-lg border border-line bg-surface text-ink-3 hover:bg-raised hover:text-ink transition-colors cursor-pointer"
              >
                <X className="size-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto modal-scrollbar p-4 space-y-2.5 bg-canvas/40">
              {builds.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line-strong bg-surface/60 px-6 py-12 text-center space-y-1.5">
                  <p className="text-sm font-medium text-ink-2">{t.modals.noSavedBuilds}</p>
                  <p className="text-xs text-ink-3">{t.modals.noSavedBuildsDesc}</p>
                </div>
              ) : (
                builds.map((build) => {
                  const ship = SHIPS.find((s) => s.id === build.shipId);
                  const changedSlots = countChangedSlots(build);
                  const isCurrent = build.id === activeBuildId;
                  const isCopied = copiedId === build.id;

                  return (
                    <div
                      key={build.id}
                      className={`rounded-xl border p-3.5 bg-surface transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isCurrent ? 'border-cobalt-border shadow-[var(--c-shadow-card)]' : 'border-line'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {ship?.imageUrl && (
                          <img
                            src={ship.imageUrl}
                            alt={ship.name}
                            className="w-14 h-10 rounded-lg object-cover bg-raised border border-line shrink-0"
                          />
                        )}
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold text-ink truncate">
                              {build.name}
                            </span>
                            {isCurrent && (
                              <span className="font-mono-stat text-[11px] text-cobalt font-medium">
                                {t.common.active}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-ink-2 truncate">
                            {ship ? (
                              <>
                                <span className="font-mono-stat text-ink-3">T{ship.tier}</span>{' '}
                                {ship.name}
                              </>
                            ) : (
                              build.shipId
                            )}
                          </div>
                          <div className="text-[11px] font-mono-stat text-ink-3">
                            {changedSlots}{' '}
                            {changedSlots === 1 ? t.modals.slotSingular : t.modals.slotPlural}{' '}
                            {t.modals.modified}
                            {build.shipSpecs.length > 0
                              ? ` · ${formatMessage(t.modals.shipSpecsCount, { count: build.shipSpecs.length })}`
                              : ''}
                            {' · '}
                            {formatUpdatedDate(build.updatedAt, lang)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onLoad(build);
                            onClose();
                          }}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-cobalt-solid px-3 text-xs font-medium text-white hover:bg-cobalt-hover transition-colors cursor-pointer"
                        >
                          <Upload className="size-3.5" strokeWidth={1.5} />
                          {t.modals.load}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopyLink(build)}
                          title={t.modals.copyShareLink}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-canvas px-2.5 text-xs text-ink-2 hover:bg-raised hover:text-ink transition-colors cursor-pointer"
                        >
                          {isCopied ? (
                            <>
                              <Check className="size-3.5 text-pos" strokeWidth={1.8} />
                              {t.common.copied}
                            </>
                          ) : (
                            <>
                              <Link2 className="size-3.5" strokeWidth={1.5} />
                              <span className="hidden sm:inline">{t.modals.copyLink}</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(build.id)}
                          aria-label={`${t.modals.deleteBuild} ${build.name}`}
                          title={t.modals.deleteBuild}
                          className="inline-flex size-8 items-center justify-center rounded-lg border border-line bg-canvas text-ink-3 hover:bg-neg/10 hover:border-neg/30 hover:text-neg transition-colors cursor-pointer"
                        >
                          <Trash2 className="size-3.5" strokeWidth={1.5} />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

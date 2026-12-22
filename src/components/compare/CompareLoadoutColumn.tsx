import { Bookmark, ChevronDown, Eye, Lock, RotateCcw, Sliders } from 'lucide-react';
import { formatMessage, useLang } from '../../i18n/LanguageContext';
import { translateWeaponCategory } from '../../i18n/labels';
import type {
  LoadoutSelection,
  Ship,
  SpecializationSelection,
  StatMode,
  Weapon,
  WeaponSlot,
} from '../../types/mw';
import {
  formatNumber,
  getWeaponById,
  type LoadoutSummary,
} from '../../utils/calculations';
import {
  applyWeaponSpecialization,
  computeSpecBonuses,
  emptySpecializationSelection,
  findWeaponSpecialization,
  getMaxActiveSkills,
} from '../../utils/specializations';
import type { SavedBuild } from '../../utils/savedBuilds';

export type CompareSide = 'A' | 'B' | 'C';

interface CompareLoadoutColumnProps {
  side: CompareSide;
  ship: Ship;
  loadout: LoadoutSelection;
  slotSpecs: Record<string, SpecializationSelection>;
  summary: LoadoutSummary;
  statMode: StatMode;
  savedBuilds: SavedBuild[];
  onLoadBuild: (side: CompareSide, build: SavedBuild) => void;
  onResetLoadout: (side: CompareSide) => void;
  onOpenSlotPicker: (side: CompareSide, slot: WeaponSlot) => void;
  onOpenSlotSpecModal: (payload: { side: CompareSide; slot: WeaponSlot; weapon: Weapon }) => void;
  onOpenSlotStats: (payload: { side: CompareSide; slot: WeaponSlot; weapon: Weapon }) => void;
}

export function CompareLoadoutColumn({
  side,
  ship,
  loadout,
  slotSpecs,
  summary,
  statMode,
  savedBuilds,
  onLoadBuild,
  onResetLoadout,
  onOpenSlotPicker,
  onOpenSlotSpecModal,
  onOpenSlotStats,
}: CompareLoadoutColumnProps) {
  const { lang, t } = useLang();
  const dotClass =
    side === 'A'
      ? 'bg-cobalt-solid'
      : side === 'B'
        ? 'bg-ink-2'
        : 'bg-emerald-500';

  return (
    <div className="bridge-panel rounded-xl p-4 space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
        <div className="flex items-center gap-2 min-w-0">
          <span aria-hidden="true" className={`size-2 rounded-full shrink-0 ${dotClass}`} />
          <span className="text-sm font-semibold text-ink truncate">{ship.name}</span>
          <span className="font-mono-stat text-xs text-ink-3 shrink-0">
            {formatMessage(t.compare.slotsCount, { count: ship.slots.length })}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {savedBuilds.length > 0 && (
            <label className="inline-flex h-7 items-center gap-1 rounded-lg border border-line bg-canvas px-2 text-xs text-ink-2 hover:bg-raised hover:text-ink transition-colors duration-150 cursor-pointer">
              <Bookmark className="size-3 text-cobalt shrink-0" strokeWidth={1.5} />
              <select
                value=""
                aria-label={formatMessage(t.compare.loadBuildAria, { side })}
                onChange={(e) => {
                  const picked = savedBuilds.find((b) => b.id === e.target.value);
                  if (picked) onLoadBuild(side, picked);
                }}
                className="bg-transparent text-xs font-medium text-ink focus:outline-none cursor-pointer max-w-[120px]"
              >
                <option value="" disabled className="bg-surface text-ink-3">
                  {t.compare.loadBuild}
                </option>
                {savedBuilds.map((b) => (
                  <option key={b.id} value={b.id} className="bg-surface text-ink">
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button
            type="button"
            onClick={() => onResetLoadout(side)}
            className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-line bg-canvas px-2.5 text-xs text-ink-2 hover:bg-raised hover:text-ink transition-colors duration-150 cursor-pointer shrink-0"
          >
            <RotateCcw className="size-3" strokeWidth={1.5} />
            {t.compare.resetLoadout}
          </button>
        </div>
      </div>

      {/* Slot Rows */}
      <div className="divide-y divide-line">
        {ship.slots.map((slot) => {
          const activeWeaponId = slot.locked
            ? slot.defaultWeaponId
            : loadout[slot.id] || slot.defaultWeaponId;
          const weapon = getWeaponById(activeWeaponId);
          const specDef = weapon
            ? findWeaponSpecialization(weapon.id, weapon.name, weapon.category)
            : null;
          const specSel = slotSpecs[slot.id] ?? emptySpecializationSelection();
          const specCount = specSel.skills.length;
          const maxSkills = specDef ? getMaxActiveSkills(specDef) : 4;
          const specBonuses = specDef ? computeSpecBonuses(specDef, specSel) : {};
          const wStats = weapon
            ? applyWeaponSpecialization(weapon.stats[statMode], specBonuses, weapon.stats.base)
            : undefined;

          return (
            <div key={slot.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1.5">
              {/* Row 1: count + category + weapon dropdown | spec button (0/4) */}
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono-stat text-xs font-semibold text-ink w-7 shrink-0">
                  {slot.count}×
                </span>
                <span className="hidden sm:inline text-xs text-ink-3 w-[108px] truncate shrink-0">
                  {translateWeaponCategory(slot.category, lang)}
                </span>

                {slot.locked ? (
                  <div className="flex-1 min-w-0 flex items-center gap-1.5 rounded-lg bg-raised/70 border border-line px-2.5 py-1.5 text-xs text-ink-2">
                    <Lock className="size-3 text-ink-3 shrink-0" strokeWidth={1.5} />
                    <span className="truncate font-medium text-ink">
                      {weapon?.name ?? slot.defaultWeaponId}
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenSlotPicker(side, slot)}
                    className="flex-1 min-w-0 flex items-center justify-between gap-2 rounded-lg bg-canvas hover:bg-raised border border-line px-2.5 py-1.5 text-left text-xs transition-colors duration-150 cursor-pointer"
                  >
                    <span className="truncate font-medium text-ink">
                      {weapon?.name ?? activeWeaponId}
                    </span>
                    <ChevronDown className="size-3.5 text-ink-3 shrink-0" strokeWidth={1.5} />
                  </button>
                )}

                {weapon && specDef ? (
                  <button
                    type="button"
                    onClick={() => onOpenSlotSpecModal({ side, slot, weapon })}
                    title={formatMessage(t.compare.weaponSpecTooltip, {
                      count: specCount,
                      max: maxSkills,
                    })}
                    className={`inline-flex h-7 w-[72px] shrink-0 items-center justify-center gap-1 rounded-lg border px-2 font-mono-stat text-[11px] transition-colors duration-150 cursor-pointer ${
                      specCount > 0
                        ? 'bg-cobalt-soft border-cobalt-border text-cobalt font-medium'
                        : 'bg-surface border-line text-ink-3 hover:bg-raised hover:text-ink'
                    }`}
                  >
                    <Sliders className="size-3 shrink-0" strokeWidth={1.5} />
                    <span>
                      {specCount}/{maxSkills}
                    </span>
                  </button>
                ) : (
                  <span
                    title={t.compare.noSpecData}
                    className="inline-flex h-7 w-[72px] shrink-0 items-center justify-center rounded-lg border border-line/60 px-2 font-mono-stat text-[11px] text-ink-3/50"
                  >
                    —
                  </span>
                )}
              </div>

              {/* Row 2: mini stats | Stats button aligned right */}
              <div className="flex items-center justify-between gap-2 min-w-0">
                {wStats ? (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 pl-9 font-mono-stat text-[11px] text-ink-3 min-w-0 flex-1">
                    <span>
                      Burst{' '}
                      <strong className="font-medium text-ink-2">
                        {formatNumber(wStats.burstDamage * slot.count)}
                      </strong>
                    </span>
                    <span>
                      DPM{' '}
                      <strong className="font-medium text-cobalt">
                        {formatNumber(wStats.dpm * slot.count)}
                      </strong>
                    </span>
                    <span>
                      {wStats.reload.toFixed(2)} {t.common.sec}
                    </span>
                    <span>{wStats.range.toFixed(1)} km</span>
                  </div>
                ) : (
                  <div className="flex-1" />
                )}

                {weapon && (
                  <button
                    type="button"
                    onClick={() => onOpenSlotStats({ side, slot, weapon })}
                    title={t.builder.viewWeaponStatsTooltip}
                    className="inline-flex h-6 w-[72px] shrink-0 items-center justify-center gap-1 rounded-md border border-line bg-surface px-2 text-[11px] text-ink-2 hover:bg-raised hover:text-ink transition-colors duration-150 cursor-pointer"
                  >
                    <Eye className="size-3 shrink-0" strokeWidth={1.5} />
                    <span className="truncate">{t.catalog.stats}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Column Footer Summary */}
      <div className="grid grid-cols-3 gap-2 border-t border-line pt-3 text-xs">
        <div>
          <div className="text-[11px] text-ink-3">{t.compare.totalBurst}</div>
          <div className="font-mono-stat font-semibold text-ink">
            {formatNumber(summary.totalBurstDamage)}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-ink-3">{t.compare.sustainedDpm}</div>
          <div className="font-mono-stat font-semibold text-cobalt">
            {formatNumber(summary.totalDpm)}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-ink-3">{t.compare.airDefense}</div>
          <div className="font-mono-stat font-semibold text-ink">
            {formatNumber(summary.antiAirDpm)}
          </div>
        </div>
      </div>
    </div>
  );
}

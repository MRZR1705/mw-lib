import { useEffect, useState } from 'react';
import { Award, Check, ChevronDown, ChevronRight, RotateCcw, Shield } from 'lucide-react';
import { formatMessage, useLang } from '../i18n/LanguageContext';
import { translateSpecEffect, translateSpecSubtitle } from '../i18n/labels';
import type { SpecializationDefinition, SpecializationSelection } from '../types/mw';
import {
  computeSpecBonuses,
  countSelectedByTier,
  getMaxActiveSkills,
  isEliteActive,
  SHIP_QUOTAS,
  WEAPON_QUOTAS,
} from '../utils/specializations';

interface SpecializationPanelProps {
  kind: 'ship' | 'weapon';
  definition: SpecializationDefinition;
  selection: SpecializationSelection;
  onChange: (next: SpecializationSelection) => void;
  compact?: boolean;
}

const STAT_LABEL_MAP: Record<string, string> = {
  hp: 'Durability',
  speed: 'Speed',
  maneuver: 'Maneuverability',
  viewRange: 'View range',
  reconData: 'Recon data',
  aerialVisibility: 'Aerial visibility',
  surfaceVisibility: 'Surface visibility',
  underwaterVisibility: 'Underwater visibility',
  movementPenalty: 'Movement penalty',
  ewFlat: 'Electronic warfare',
  decoyFlat: 'Missile decoy',
  ammoFlat: 'Ammo reserve',
  repairFlat: 'Repair kit',
  engineBoostFlat: 'Engine boost',
  oxygenFlat: 'Oxygen reserve',
  smokeFlat: 'Smoke bomb',
  repairRecovery: 'Durability recovery',
  repairRecoveryTime: 'Recovery time',
  dmg: 'Damage',
  reload: 'Reload time',
  range: 'Range',
  initialSpeed: 'Initial speed',
  maxSpeed: 'Max speed',
  accelTime: 'Accel. time',
  firingPenalty: 'Firing penalty',
  targetAcquisition: 'Target acquisition',
  ammo: 'Ammunition',
};

export function SpecializationPanel({
  kind,
  definition,
  selection,
  onChange,
  compact = false,
}: SpecializationPanelProps) {
  const { lang, t } = useLang();
  const quotas = kind === 'ship' ? SHIP_QUOTAS : WEAPON_QUOTAS;
  const maxActive = getMaxActiveSkills(definition);
  const counts = countSelectedByTier(selection);
  const eliteOn = isEliteActive(definition, selection);
  const bonuses = computeSpecBonuses(definition, selection);
  const bonusEntries = Object.entries(bonuses).filter(([, val]) => val !== 0);

  // Independent collapsible state for mobile (< md); all collapsed by default
  const [openBranches, setOpenBranches] = useState<Record<string, boolean>>({});
  useEffect(() => {
    setOpenBranches({});
  }, [definition]);

  const toggleBranch = (name: string) => {
    setOpenBranches((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  const toggleSkill = (branchIdx: number, tier: 't1' | 't2' | 't3') => {
    const key = `${branchIdx}-${tier}`;
    const exists = selection.skills.includes(key);
    if (exists) {
      onChange({
        ...selection,
        skills: selection.skills.filter((k) => k !== key),
      });
      return;
    }

    if (counts[tier] >= quotas[tier]) {
      return;
    }

    onChange({
      ...selection,
      skills: [...selection.skills, key],
    });
  };

  const handleReset = () => {
    onChange({ skills: [], roles: [] });
  };

  return (
    <div className="space-y-4">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-line">
        <div className="flex items-center gap-3 flex-wrap">
          <h3 className="text-base font-semibold tracking-[-0.01em] text-ink">
            {t.spec.title}
          </h3>
          <div className="flex items-center gap-1.5 font-mono-stat text-xs">
            {(['t1', 't2', 't3'] as const).map((tier) => (
              <span
                key={tier}
                className={`rounded-md px-2 py-0.5 border ${
                  counts[tier] >= quotas[tier]
                    ? 'bg-cobalt-soft text-cobalt border-cobalt-border'
                    : 'bg-raised text-ink-2 border-line'
                }`}
              >
                {tier.toUpperCase()} {counts[tier]}/{quotas[tier]}
              </span>
            ))}
            <span
              className={`rounded-md px-2 py-0.5 border ${
                eliteOn
                  ? 'bg-cobalt-soft text-cobalt border-cobalt-border font-medium'
                  : 'bg-raised text-ink-3 border-line'
              }`}
            >
              {t.spec.total} {selection.skills.length}/{maxActive}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs text-ink-2 hover:bg-raised hover:text-ink transition-colors duration-150 cursor-pointer"
        >
          <RotateCcw className="size-3.5" strokeWidth={1.5} />
          {t.common.reset}
        </button>
      </div>

      {/* Tree on Left (9 cols), Live Accumulated Bonus Summary on Right (3 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-9 space-y-2.5">
          <div className="hidden md:grid md:grid-cols-12 gap-2 px-3 text-xs text-ink-3">
            <div className="md:col-span-3">{t.spec.branch}</div>
            <div className="md:col-span-9 grid grid-cols-3 gap-2">
              <div className="flex items-center justify-between">
                <span>{formatMessage(t.spec.tierLabel, { n: 1 })}</span>
                <span className={`font-mono-stat ${counts.t1 >= quotas.t1 ? 'text-cobalt' : ''}`}>
                  {counts.t1}/{quotas.t1}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>{formatMessage(t.spec.tierLabel, { n: 2 })}</span>
                <span className={`font-mono-stat ${counts.t2 >= quotas.t2 ? 'text-cobalt' : ''}`}>
                  {counts.t2}/{quotas.t2}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>{formatMessage(t.spec.tierLabel, { n: 3 })}</span>
                <span className={`font-mono-stat ${counts.t3 >= quotas.t3 ? 'text-cobalt' : ''}`}>
                  {counts.t3}/{quotas.t3}
                </span>
              </div>
            </div>
          </div>

          {definition.branches.map((branch, bIdx) => {
            const isOpen = Boolean(openBranches[branch.name]);
            const activeTiers = (['t1', 't2', 't3'] as const)
              .filter((tier) => selection.skills.includes(`${bIdx}-${tier}`))
              .map((tier) => tier.toUpperCase());
            const hasActiveInBranch = activeTiers.length > 0;

            return (
            <div
              key={branch.name}
              className={`grid grid-cols-1 md:grid-cols-12 gap-0 md:gap-2.5 items-stretch rounded-xl bg-canvas border p-2.5 ${
                hasActiveInBranch ? 'border-cobalt-border md:border-line' : 'border-line'
              }`}
            >
              {/* Mobile Collapsible Header (< md) */}
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggleBranch(branch.name)}
                className="md:hidden w-full flex items-start justify-between gap-2.5 px-1.5 py-1.5 text-left cursor-pointer"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Shield
                      className={`size-4 shrink-0 ${
                        hasActiveInBranch ? 'text-cobalt' : 'text-ink-3'
                      }`}
                      strokeWidth={1.5}
                    />
                    <span className="text-[13px] font-medium text-ink">{branch.name}</span>
                    {hasActiveInBranch && (
                      <span className="inline-flex items-center rounded-md bg-cobalt-soft border border-cobalt-border px-1.5 py-0.5 font-mono-stat text-[11px] font-medium text-cobalt leading-none">
                        {activeTiers.join(', ')}
                      </span>
                    )}
                  </div>
                  {branch.role?.desc ? (
                    <p
                      className={`text-xs font-mono-stat leading-snug ${
                        hasActiveInBranch ? 'text-cobalt' : 'text-ink-3'
                      }`}
                    >
                      {translateSpecEffect(branch.role.desc, lang)}
                    </p>
                  ) : (
                    !compact && (
                      <p className="text-xs text-ink-3 leading-snug">
                        {translateSpecSubtitle(branch.subtitle, lang)}
                      </p>
                    )
                  )}
                </div>

                <ChevronDown
                  className={`size-4 text-ink-3 shrink-0 mt-0.5 transition-transform duration-150 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                  strokeWidth={1.75}
                />
              </button>

              {/* Desktop Static Branch Header (>= md) */}
              <div className="hidden md:flex md:col-span-3 flex-col justify-center px-2 py-1 md:border-r border-line">
                <div className="flex items-center gap-2">
                  <Shield className="size-4 text-ink-3 shrink-0" strokeWidth={1.5} />
                  <span className="text-[13px] font-medium text-ink">{branch.name}</span>
                </div>
                {!compact && (
                  <p className="text-xs text-ink-3 mt-1 leading-snug">
                    {translateSpecSubtitle(branch.subtitle, lang)}
                  </p>
                )}
              </div>

              <div
                className={`md:col-span-9 ${
                  isOpen ? 'grid' : 'hidden'
                } md:grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2.5 mt-1.5 md:pt-0 md:mt-0 border-t border-line md:border-t-0`}
              >
                {(['t1', 't2', 't3'] as const).map((tier, tIdx) => {
                  const key = `${bIdx}-${tier}`;
                  const active = selection.skills.includes(key);
                  const atQuota = !active && counts[tier] >= quotas[tier];
                  const node = branch[tier];

                  return (
                    <div key={key} className="relative flex items-stretch">
                      <button
                        type="button"
                        disabled={atQuota}
                        onClick={() => toggleSkill(bIdx, tier)}
                        title={
                          atQuota
                            ? formatMessage(t.spec.quotaFull, {
                                tier: tier.toUpperCase(),
                                used: quotas[tier],
                                max: quotas[tier],
                              })
                            : translateSpecEffect(node.desc, lang)
                        }
                        className={`w-full text-left rounded-lg border px-3 py-2.5 text-xs transition-colors duration-150 flex flex-col justify-between gap-2 ${
                          active
                            ? 'bg-surface border-cobalt-border text-ink shadow-[var(--c-shadow-card)] cursor-pointer'
                            : atQuota
                              ? 'bg-raised/50 border-line text-ink-3 opacity-50 cursor-not-allowed'
                              : 'bg-surface border-line text-ink-2 hover:border-line-strong hover:text-ink cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`font-mono-stat text-xs font-medium ${
                              active ? 'text-cobalt' : 'text-ink-3'
                            }`}
                          >
                            {tier.toUpperCase()}
                          </span>
                          {active && (
                            <Check className="size-3.5 text-cobalt shrink-0" strokeWidth={2} />
                          )}
                        </div>

                        <div className="space-y-1.5">
                          <div className="font-mono-stat text-xs leading-snug text-ink">
                            {translateSpecEffect(node.desc, lang)}
                          </div>
                          {branch.role?.desc && (
                            <div
                              className={`pt-1.5 border-t text-xs font-mono-stat leading-snug ${
                                active
                                  ? 'border-cobalt-border text-cobalt'
                                  : 'border-line text-ink-3'
                              }`}
                            >
                              <span className="font-sans text-[11px] text-ink-3 block">
                                {t.spec.roleBonus}
                              </span>
                              {translateSpecEffect(branch.role.desc, lang)}
                            </div>
                          )}
                        </div>
                      </button>

                      {tIdx < 2 && (
                        <div className="hidden sm:flex items-center justify-center -mr-2.5 z-10 pointer-events-none">
                          <ChevronRight
                            className={`size-3.5 ${active ? 'text-cobalt' : 'text-ink-3/40'}`}
                            strokeWidth={1.5}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            );
          })}
        </div>

        {/* Live Accumulated Bonus Summary */}
        <div className="xl:col-span-3 rounded-xl bg-canvas border border-line p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-line pb-2.5">
            <span className="text-[13px] font-medium text-ink">{t.spec.activeBonuses}</span>
            <span className="font-mono-stat text-xs text-ink-3">
              {formatMessage(t.spec.activeCount, { count: bonusEntries.length })}
            </span>
          </div>

          <div
            className={`rounded-lg border p-3 space-y-1 bg-surface ${
              eliteOn ? 'border-cobalt-border' : 'border-line'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                  eliteOn ? 'text-cobalt' : 'text-ink-2'
                }`}
              >
                <Award className="size-3.5" strokeWidth={1.5} />
                {t.spec.eliteBonus}
              </span>
              <span
                className={`font-mono-stat text-xs ${
                  eliteOn ? 'text-cobalt font-medium' : 'text-ink-3'
                }`}
              >
                {eliteOn ? t.common.active : `${selection.skills.length}/${maxActive}`}
              </span>
            </div>
            <div className="font-mono-stat text-xs text-ink-2 leading-snug">
              {translateSpecEffect(definition.elite.desc, lang)}
            </div>
          </div>

          {bonusEntries.length > 0 ? (
            <div className="space-y-1.5">
              {bonusEntries.map(([k, val]) => {
                const isFlat = k.endsWith('Flat');
                const sign = val > 0 ? '+' : '';
                const label = (t.spec.stats as Record<string, string>)[k] ?? STAT_LABEL_MAP[k] ?? k;
                return (
                  <div
                    key={k}
                    className="flex items-center justify-between gap-2 rounded-lg bg-surface border border-line px-2.5 py-1.5 text-xs"
                  >
                    <span className="text-ink-2 truncate">{label}</span>
                    <span className="font-mono-stat font-medium text-cobalt shrink-0">
                      {sign}
                      {val}
                      {isFlat ? '' : '%'}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-ink-3 leading-relaxed">
              {t.spec.emptyHint}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

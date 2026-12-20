import { Award, Check, ChevronRight, RotateCcw, Shield } from 'lucide-react';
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
  const quotas = kind === 'ship' ? SHIP_QUOTAS : WEAPON_QUOTAS;
  const maxActive = getMaxActiveSkills(definition);
  const counts = countSelectedByTier(selection);
  const eliteOn = isEliteActive(definition, selection);
  const bonuses = computeSpecBonuses(definition, selection);
  const bonusEntries = Object.entries(bonuses).filter(([, val]) => val !== 0);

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
            Specializations &amp; skills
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
              Total {selection.skills.length}/{maxActive}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs text-ink-2 hover:bg-raised hover:text-ink transition-colors duration-150 cursor-pointer"
        >
          <RotateCcw className="size-3.5" strokeWidth={1.5} />
          Reset
        </button>
      </div>

      {/* Tree on Left (9 cols), Live Accumulated Bonus Summary on Right (3 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-9 space-y-2.5">
          <div className="hidden md:grid md:grid-cols-12 gap-2 px-3 text-xs text-ink-3">
            <div className="md:col-span-3">Branch</div>
            <div className="md:col-span-9 grid grid-cols-3 gap-2">
              <div className="flex items-center justify-between">
                <span>Tier 1</span>
                <span className={`font-mono-stat ${counts.t1 >= quotas.t1 ? 'text-cobalt' : ''}`}>
                  {counts.t1}/{quotas.t1}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Tier 2</span>
                <span className={`font-mono-stat ${counts.t2 >= quotas.t2 ? 'text-cobalt' : ''}`}>
                  {counts.t2}/{quotas.t2}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Tier 3</span>
                <span className={`font-mono-stat ${counts.t3 >= quotas.t3 ? 'text-cobalt' : ''}`}>
                  {counts.t3}/{quotas.t3}
                </span>
              </div>
            </div>
          </div>

          {definition.branches.map((branch, bIdx) => (
            <div
              key={branch.name}
              className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-stretch rounded-xl bg-canvas border border-line p-2.5"
            >
              <div className="md:col-span-3 flex flex-col justify-center px-2 py-1 border-b md:border-b-0 md:border-r border-line">
                <div className="flex items-center gap-2">
                  <Shield className="size-4 text-ink-3 shrink-0" strokeWidth={1.5} />
                  <span className="text-[13px] font-medium text-ink">{branch.name}</span>
                </div>
                {!compact && (
                  <p className="text-xs text-ink-3 mt-1 leading-snug">{branch.subtitle}</p>
                )}
              </div>

              <div className="md:col-span-9 grid grid-cols-1 sm:grid-cols-3 gap-2">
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
                            ? `Kuota ${tier.toUpperCase()} penuh (${quotas[tier]}/${quotas[tier]}).`
                            : node.desc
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
                            {node.desc}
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
                                Role bonus
                              </span>
                              {branch.role.desc}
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
          ))}
        </div>

        {/* Live Accumulated Bonus Summary */}
        <div className="xl:col-span-3 rounded-xl bg-canvas border border-line p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-line pb-2.5">
            <span className="text-[13px] font-medium text-ink">Active bonuses</span>
            <span className="font-mono-stat text-xs text-ink-3">{bonusEntries.length} active</span>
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
                Elite bonus
              </span>
              <span
                className={`font-mono-stat text-xs ${
                  eliteOn ? 'text-cobalt font-medium' : 'text-ink-3'
                }`}
              >
                {eliteOn ? 'Active' : `${selection.skills.length}/${maxActive}`}
              </span>
            </div>
            <div className="font-mono-stat text-xs text-ink-2 leading-snug">
              {definition.elite.desc}
            </div>
          </div>

          {bonusEntries.length > 0 ? (
            <div className="space-y-1.5">
              {bonusEntries.map(([k, val]) => {
                const isFlat = k.endsWith('Flat');
                const sign = val > 0 ? '+' : '';
                const label = STAT_LABEL_MAP[k] ?? k;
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
              Select T1–T3 nodes on the left to calculate live stat bonuses.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

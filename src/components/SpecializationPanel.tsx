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
  viewRange: 'View Range',
  reconData: 'Recon Data',
  aerialVisibility: 'Aerial Visibility',
  surfaceVisibility: 'Surface Visibility',
  underwaterVisibility: 'Underwater Vis.',
  movementPenalty: 'Movement Penalty',
  ewFlat: 'Electronic Warfare',
  decoyFlat: 'Missile Decoy',
  ammoFlat: 'Ammo Reserve',
  repairFlat: 'Repair Kit',
  engineBoostFlat: 'Engine Boost',
  oxygenFlat: 'Oxygen Reserve',
  smokeFlat: 'Smoke Bomb',
  repairRecovery: 'Durability Recovery',
  dmg: 'Damage',
  reload: 'Reload Time',
  range: 'Range',
  initialSpeed: 'Initial Speed',
  maxSpeed: 'Max Speed',
  accelTime: 'Accel. Time',
  firingPenalty: 'Firing Penalty',
  targetAcquisition: 'Target Acq.',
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
    <div className="space-y-3">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h3 className="text-xs font-bold uppercase tracking-widest text-slate-200">
            Specializations // Roles &amp; Skills
          </h3>
          <div className="flex items-center gap-1.5 font-mono-stat text-[11px]">
            {(['t1', 't2', 't3'] as const).map((tier) => (
              <span
                key={tier}
                className={`rounded-sm px-1.5 py-0.5 border ${
                  counts[tier] >= quotas[tier]
                    ? 'bg-amber-500/15 text-amber-400 border-amber-500/40'
                    : 'bg-slate-950 text-slate-400 border-slate-800'
                }`}
              >
                {tier.toUpperCase()} {counts[tier]}/{quotas[tier]}
              </span>
            ))}
            <span
              className={`rounded-sm px-1.5 py-0.5 border ${
                eliteOn
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                  : 'bg-slate-950 text-slate-500 border-slate-800'
              }`}
            >
              TOTAL {selection.skills.length}/{maxActive}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1 rounded-md bg-slate-950 hover:bg-slate-800 border border-slate-800 px-2.5 py-1 text-[11px] font-mono-stat uppercase text-slate-300 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          Reset
        </button>
      </div>

      {/* Main Layout: Tree on Left (9 cols), Live Accumulated Bonus Summary on Right (3 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-start">
        {/* Left: Horizontal Branch Tree (T1 -> T2 -> T3) */}
        <div className="xl:col-span-9 space-y-2">
          {/* Column Header Row */}
          <div className="hidden md:grid md:grid-cols-12 gap-2 px-2 text-[10px] font-mono-stat font-semibold uppercase tracking-widest text-slate-500">
            <div className="md:col-span-3">Branch / Role</div>
            <div className="md:col-span-9 grid grid-cols-3 gap-2">
              <div className="flex items-center justify-between">
                <span>Tier 1</span>
                <span className={counts.t1 >= quotas.t1 ? 'text-amber-400' : ''}>
                  {counts.t1}/{quotas.t1}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Tier 2</span>
                <span className={counts.t2 >= quotas.t2 ? 'text-amber-400' : ''}>
                  {counts.t2}/{quotas.t2}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Tier 3</span>
                <span className={counts.t3 >= quotas.t3 ? 'text-amber-400' : ''}>
                  {counts.t3}/{quotas.t3}
                </span>
              </div>
            </div>
          </div>

          {definition.branches.map((branch, bIdx) => (
            <div
              key={branch.name}
              className="grid grid-cols-1 md:grid-cols-12 gap-2 items-stretch rounded-md bg-slate-950/70 border border-slate-800 p-2"
            >
              {/* Left: Role Name & Brief Subtitle */}
              <div className="md:col-span-3 flex flex-col justify-center px-1.5 py-1 border-b md:border-b-0 md:border-r border-slate-800/80">
                <div className="flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-100">
                    {branch.name}
                  </span>
                </div>
                {!compact && (
                  <p className="text-[11px] text-slate-500 mt-1 leading-snug">{branch.subtitle}</p>
                )}
              </div>

              {/* Right: T1 -> T2 -> T3 Pathway */}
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
                        className={`w-full text-left rounded-md border px-2.5 py-2 text-xs transition-colors flex flex-col justify-between gap-1.5 ${
                          active
                            ? 'bg-amber-500/10 border-amber-500/60 text-slate-100 cursor-pointer'
                            : atQuota
                              ? 'bg-slate-900/40 border-slate-800/70 text-slate-600 opacity-50 cursor-not-allowed'
                              : 'bg-slate-900/90 border-slate-800 text-slate-300 hover:border-slate-600 cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`font-mono-stat text-[10px] font-bold uppercase ${
                              active ? 'text-amber-400' : 'text-slate-500'
                            }`}
                          >
                            {tier.toUpperCase()}
                          </span>
                          {active && <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                        </div>

                        <div className="space-y-1">
                          <div className="font-mono-stat text-[11px] leading-snug text-slate-200">
                            {node.desc}
                          </div>
                          {branch.role?.desc && (
                            <div
                              className={`pt-1 border-t text-[10px] font-mono-stat leading-snug ${
                                active
                                  ? 'border-amber-500/30 text-amber-300'
                                  : 'border-slate-800 text-slate-400'
                              }`}
                            >
                              <span className="uppercase tracking-wider text-[9px] text-slate-500 block">
                                Role Bonus
                              </span>
                              {branch.role.desc}
                            </div>
                          )}
                        </div>
                      </button>

                      {/* Pathway Connector Arrow between T1->T2 and T2->T3 */}
                      {tIdx < 2 && (
                        <div className="hidden sm:flex items-center justify-center -mr-2.5 z-10 pointer-events-none">
                          <ChevronRight
                            className={`w-3.5 h-3.5 ${
                              active ? 'text-amber-500' : 'text-slate-700'
                            }`}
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

        {/* Right: Live Accumulated Bonus Summary & Elite Status */}
        <div className="xl:col-span-3 rounded-md bg-slate-950/90 border border-slate-800 p-3 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <span className="text-[11px] font-bold uppercase tracking-widest text-slate-300">
              Active Bonuses
            </span>
            <span className="font-mono-stat text-[11px] text-amber-400">
              {bonusEntries.length} MODS
            </span>
          </div>

          {/* Elite Bonus Box */}
          <div
            className={`rounded-md border p-2.5 space-y-1 ${
              eliteOn
                ? 'bg-amber-500/10 border-amber-500/50'
                : 'bg-slate-900/70 border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-400">
                <Award className="w-3.5 h-3.5" />
                Elite Bonus
              </span>
              <span
                className={`font-mono-stat text-[10px] font-semibold uppercase ${
                  eliteOn ? 'text-amber-400' : 'text-slate-500'
                }`}
              >
                {eliteOn ? 'ACTIVE' : `${selection.skills.length}/${maxActive}`}
              </span>
            </div>
            <div className="font-mono-stat text-[11px] text-slate-300 leading-snug">
              {definition.elite.desc}
            </div>
          </div>

          {/* Accumulated Modifier List */}
          {bonusEntries.length > 0 ? (
            <div className="space-y-1.5">
              {bonusEntries.map(([k, val]) => {
                const isFlat = k.endsWith('Flat');
                const sign = val > 0 ? '+' : '';
                const label = STAT_LABEL_MAP[k] ?? k;
                return (
                  <div
                    key={k}
                    className="flex items-center justify-between gap-2 rounded-sm bg-slate-900/90 border border-slate-800 px-2 py-1 text-xs"
                  >
                    <span className="text-slate-400 truncate">{label}</span>
                    <span className="font-mono-stat font-semibold text-amber-400 shrink-0">
                      {sign}
                      {val}
                      {isFlat ? '' : '%'}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Select T1–T3 nodes on the left to calculate live stat bonuses.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

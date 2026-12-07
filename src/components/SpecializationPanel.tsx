import { Award, CheckCircle2, RotateCcw, Shield, Sparkles } from 'lucide-react';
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
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-sky-400" />
          <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-100">
            Specializations // Roles and Skills
          </h3>
          <span
            className={`rounded px-2 py-0.5 text-[11px] font-mono-stat border ${
              eliteOn
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                : 'bg-slate-900 text-slate-400 border-slate-800'
            }`}
          >
            {selection.skills.length}/{maxActive}
          </span>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-800 border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors cursor-pointer self-start sm:self-auto"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset
        </button>
      </div>

      {/* Elite Bonus Banner */}
      <div
        className={`rounded-xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-colors ${
          eliteOn
            ? 'bg-amber-500/10 border-amber-500/40 text-amber-200'
            : 'bg-slate-900/60 border-slate-800 text-slate-400'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <Award className={`w-4 h-4 shrink-0 ${eliteOn ? 'text-amber-400' : 'text-slate-500'}`} />
          <div className="text-xs">
            <span className="font-semibold uppercase tracking-wider mr-2">
              Elite Bonus ({selection.skills.length}/{maxActive}):
            </span>
            <span className={eliteOn ? 'text-amber-100 font-medium' : 'text-slate-400'}>
              {definition.elite.desc}
            </span>
          </div>
        </div>
        <span
          className={`text-[10px] font-mono-stat uppercase px-2 py-0.5 rounded border self-start sm:self-auto ${
            eliteOn
              ? 'bg-amber-500/20 text-amber-200 border-amber-400/40'
              : 'bg-slate-800 text-slate-500 border-slate-700'
          }`}
        >
          {eliteOn ? 'ACTIVE' : 'LOCKED'}
        </span>
      </div>

      {/* Column Headers (Desktop): Role | T1 0/3 | T2 0/2 | T3 0/1 */}
      <div className="hidden md:grid md:grid-cols-12 gap-2.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        <div className="md:col-span-3 flex items-center">Role</div>
        <div className="md:col-span-9 grid grid-cols-3 gap-2.5">
          {(['t1', 't2', 't3'] as const).map((tier) => (
            <div
              key={tier}
              className="flex items-center justify-between rounded-md bg-slate-900/80 border border-slate-800 px-2.5 py-1"
            >
              <span>{tier.toUpperCase()}</span>
              <span
                className={`font-mono-stat ${
                  counts[tier] >= quotas[tier] ? 'text-sky-300' : 'text-slate-400'
                }`}
              >
                {counts[tier]}/{quotas[tier]}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Horizontal Rows: Role Name + Short Desc on Left -> T1 (Skill + Role Bonus), T2, T3 on Right */}
      <div className="space-y-2.5">
        {definition.branches.map((branch, bIdx) => (
          <div
            key={branch.name}
            className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-stretch rounded-xl bg-slate-900/50 border border-slate-800/80 p-2.5"
          >
            {/* Left: Role Name & Brief Explanation Only */}
            <div className="md:col-span-3 flex flex-col justify-center px-2 py-1.5">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-sky-400 shrink-0" />
                <span className="text-sm font-semibold text-slate-100">{branch.name}</span>
              </div>
              {!compact && (
                <p className="text-[11px] text-slate-400 mt-1 leading-snug">{branch.subtitle}</p>
              )}
            </div>

            {/* Right: T1 -> T2 -> T3 */}
            <div className="md:col-span-9 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(['t1', 't2', 't3'] as const).map((tier) => {
                const key = `${bIdx}-${tier}`;
                const active = selection.skills.includes(key);
                const atQuota = !active && counts[tier] >= quotas[tier];
                const node = branch[tier];

                return (
                  <button
                    key={key}
                    type="button"
                    disabled={atQuota}
                    onClick={() => toggleSkill(bIdx, tier)}
                    title={
                      atQuota
                        ? `Kuota ${tier.toUpperCase()} penuh (${quotas[tier]}/${quotas[tier]}).`
                        : node.desc
                    }
                    className={`text-left rounded-lg border px-3 py-2.5 text-xs transition-colors flex flex-col justify-between gap-2 ${
                      active
                        ? 'bg-sky-500/15 border-sky-500/40 text-sky-100 cursor-pointer'
                        : atQuota
                          ? 'bg-slate-950/35 border-slate-800/60 text-slate-500 opacity-50 cursor-not-allowed'
                          : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono-stat text-[10px] font-semibold uppercase text-sky-300">
                        {tier.toUpperCase()} ({counts[tier]}/{quotas[tier]})
                      </span>
                      {active && <CheckCircle2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
                    </div>

                    <div className="space-y-1.5">
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                          Skill Bonus
                        </div>
                        <div className="text-[11px] leading-snug">{node.desc}</div>
                      </div>

                      {branch.role?.desc && (
                        <div
                          className={`pt-1.5 border-t ${
                            active ? 'border-emerald-500/30' : 'border-slate-800/80'
                          }`}
                        >
                          <div className="text-[10px] uppercase tracking-wider text-emerald-400 font-semibold">
                            Role Bonus
                          </div>
                          <div
                            className={`text-[11px] leading-snug ${
                              active ? 'text-emerald-200' : 'text-slate-300'
                            }`}
                          >
                            {branch.role.desc}
                          </div>
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Active Modifiers Summary */}
      {bonusEntries.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[11px] text-slate-400 mr-1">Active Modifiers:</span>
          {bonusEntries.map(([k, val]) => {
            const isFlat = k.endsWith('Flat');
            const sign = val > 0 ? '+' : '';
            return (
              <span
                key={k}
                className="rounded-md bg-slate-900 border border-slate-800 px-2 py-0.5 text-[11px] font-mono-stat text-sky-300"
              >
                {k}: {sign}
                {val}
                {isFlat ? '' : '%'}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

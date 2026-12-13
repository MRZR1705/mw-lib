import { useEffect, useRef, useState } from 'react';
import {
  Award,
  CircleHelp,
  Coins,
  Dices,
  DollarSign,
  Lock,
  Package,
  ShoppingBag,
  Sparkles,
  Trophy,
  Vault,
} from 'lucide-react';
import type { ObtainMethod, ObtainSourceInput, ObtainSourceType } from '../types/mw';
import { normalizeObtainMethods, type NormalizeObtainOptions } from '../utils/obtain';

interface HowToObtainProps {
  /** Structured or legacy obtain data (array of objects, single object, or string) */
  obtain?: ObtainSourceInput | null;
  /** Legacy fallback source string (e.g. ship.source / weapon.source) */
  fallbackSource?: string;
  /** Optional Artcoin market price to enrich or append Market source */
  marketPriceAC?: number;
  /** Optional flag for ship-locked exclusive weapons */
  isLockedExclusive?: boolean;
  /** Optional pre-normalized methods (if provided, skips normalization) */
  methods?: ObtainMethod[];
  /** Optional custom left label (defaults to "How to obtain") */
  label?: string;
  /** Layout variant: 'row' (default bar with label) or 'inline' (compact icons only) */
  variant?: 'row' | 'inline';
  /** Optional extra container class */
  className?: string;
}

interface SourceVisualConfig {
  badgeClass: string;
  accentClass: string;
  renderIcon: (className: string) => React.ReactNode;
}

function ArtcoinIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <polygon points="12 2.5 20.5 7.25 20.5 16.75 12 21.5 3.5 16.75 3.5 7.25" />
      <polygon points="12 6.5 16.5 12 12 17.5 7.5 12" />
    </svg>
  );
}

const SOURCE_VISUALS: Record<ObtainSourceType, SourceVisualConfig> = {
  shop_dollar: {
    badgeClass:
      'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20 hover:border-emerald-400/50',
    accentClass: 'text-emerald-400',
    renderIcon: (cls) => <DollarSign className={cls} />,
  },
  shop_gold: {
    badgeClass:
      'bg-amber-500/10 text-amber-300 border-amber-500/35 hover:bg-amber-500/20 hover:border-amber-400/60',
    accentClass: 'text-amber-300',
    renderIcon: (cls) => <Coins className={cls} />,
  },
  market: {
    badgeClass:
      'bg-sky-500/10 text-sky-300 border-sky-500/35 hover:bg-sky-500/20 hover:border-sky-400/60',
    accentClass: 'text-sky-300',
    renderIcon: (cls) => <ArtcoinIcon className={cls} />,
  },
  battle_pass: {
    badgeClass:
      'bg-indigo-500/10 text-indigo-300 border-indigo-500/35 hover:bg-indigo-500/20 hover:border-indigo-400/60',
    accentClass: 'text-indigo-300',
    renderIcon: (cls) => <Award className={cls} />,
  },
  vault: {
    badgeClass:
      'bg-purple-500/10 text-purple-300 border-purple-500/35 hover:bg-purple-500/20 hover:border-purple-400/60',
    accentClass: 'text-purple-300',
    renderIcon: (cls) => <Vault className={cls} />,
  },
  gacha: {
    badgeClass:
      'bg-fuchsia-500/10 text-fuchsia-300 border-fuchsia-500/35 hover:bg-fuchsia-500/20 hover:border-fuchsia-400/60',
    accentClass: 'text-fuchsia-300',
    renderIcon: (cls) => <Dices className={cls} />,
  },
  crate: {
    badgeClass:
      'bg-orange-500/10 text-orange-300 border-orange-500/35 hover:bg-orange-500/20 hover:border-orange-400/60',
    accentClass: 'text-orange-300',
    renderIcon: (cls) => <Package className={cls} />,
  },
  bundle: {
    badgeClass:
      'bg-rose-500/10 text-rose-300 border-rose-500/35 hover:bg-rose-500/20 hover:border-rose-400/60',
    accentClass: 'text-rose-300',
    renderIcon: (cls) => <ShoppingBag className={cls} />,
  },
  event: {
    badgeClass:
      'bg-teal-500/10 text-teal-300 border-teal-500/35 hover:bg-teal-500/20 hover:border-teal-400/60',
    accentClass: 'text-teal-300',
    renderIcon: (cls) => <Sparkles className={cls} />,
  },
  ranked: {
    badgeClass:
      'bg-yellow-500/10 text-yellow-300 border-yellow-500/35 hover:bg-yellow-500/20 hover:border-yellow-400/60',
    accentClass: 'text-yellow-300',
    renderIcon: (cls) => <Trophy className={cls} />,
  },
  ship_stock: {
    badgeClass:
      'bg-slate-800/80 text-slate-300 border-slate-700 hover:bg-slate-800 hover:border-slate-500',
    accentClass: 'text-slate-300',
    renderIcon: (cls) => <Lock className={cls} />,
  },
  other: {
    badgeClass:
      'bg-slate-800/80 text-slate-400 border-slate-700 hover:bg-slate-800 hover:border-slate-500',
    accentClass: 'text-slate-400',
    renderIcon: (cls) => <CircleHelp className={cls} />,
  },
};

export function HowToObtain({
  obtain,
  fallbackSource,
  marketPriceAC,
  isLockedExclusive,
  methods: preNormalized,
  label = 'How to obtain',
  variant = 'row',
  className = '',
}: HowToObtainProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [pinnedIdx, setPinnedIdx] = useState<number | null>(null);

  const options: NormalizeObtainOptions = {
    fallbackSource,
    marketPriceAC,
    isLockedExclusive,
  };
  const items = preNormalized ?? normalizeObtainMethods(obtain, options);

  useEffect(() => {
    if (pinnedIdx === null) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setPinnedIdx(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPinnedIdx(null);
        setHoveredIdx(null);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [pinnedIdx]);

  if (items.length === 0) {
    return null;
  }

  const isInline = variant === 'inline';

  const iconsEl = (
    <div className="flex items-center justify-end gap-1.5 flex-wrap">
      {items.map((method, idx) => {
        const visual = SOURCE_VISUALS[method.type] ?? SOURCE_VISUALS.other;
        const isTooltipOpen = pinnedIdx === idx || hoveredIdx === idx;
        const tooltipId = `obtain-tooltip-${idx}`;

        return (
          <div
            key={`${method.type}-${method.label}-${idx}`}
            className="relative"
            onMouseEnter={() => setHoveredIdx(idx)}
            onMouseLeave={() => setHoveredIdx((prev) => (prev === idx ? null : prev))}
          >
            <button
              type="button"
              aria-label={method.detail ? `${method.label}: ${method.detail}` : method.label}
              aria-describedby={isTooltipOpen ? tooltipId : undefined}
              aria-expanded={pinnedIdx === idx}
              onFocus={() => setHoveredIdx(idx)}
              onBlur={() => setHoveredIdx((prev) => (prev === idx ? null : prev))}
              onClick={(e) => {
                e.stopPropagation();
                setPinnedIdx((prev) => (prev === idx ? null : idx));
              }}
              className={`inline-flex items-center justify-center rounded-lg border transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-sky-500/40 ${
                isInline ? 'w-6 h-6 rounded-md' : 'w-8 h-8'
              } ${visual.badgeClass} ${pinnedIdx === idx ? 'ring-1 ring-slate-400/60' : ''}`}
            >
              {visual.renderIcon(isInline ? 'w-3.5 h-3.5' : 'w-4 h-4')}
            </button>

            {isTooltipOpen && (
              <div
                id={tooltipId}
                role="tooltip"
                className="absolute bottom-full right-0 mb-2 z-30 w-max max-w-[240px] rounded-lg bg-slate-950/95 border border-slate-700/90 px-3 py-2 shadow-xl shadow-black/60 pointer-events-none"
              >
                <div className="flex items-center gap-1.5">
                  <span className={`shrink-0 ${visual.accentClass}`}>
                    {visual.renderIcon('w-3.5 h-3.5')}
                  </span>
                  <span className="text-xs font-semibold text-slate-100 leading-tight">
                    {method.label}
                  </span>
                </div>
                {method.detail && (
                  <p className="mt-1 text-[11px] text-slate-400 leading-snug whitespace-normal">
                    {method.detail}
                  </p>
                )}
                <span
                  aria-hidden="true"
                  className="absolute top-full right-3 -mt-px block w-2 h-2 rotate-45 bg-slate-950 border-r border-b border-slate-700/90"
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  if (isInline) {
    return (
      <div ref={containerRef} className={`inline-flex items-center ${className}`}>
        {iconsEl}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`flex items-center justify-between gap-3 rounded-xl bg-slate-900/60 border border-slate-800 px-4 py-2.5 ${className}`}
    >
      <span className="text-xs font-medium text-slate-400 shrink-0">{label}</span>
      {iconsEl}
    </div>
  );
}

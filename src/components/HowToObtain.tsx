import { useEffect, useRef, useState } from 'react';
import {
  Award,
  Calendar,
  CircleHelp,
  Coins,
  Dices,
  DollarSign,
  Lock,
  Package,
  ShoppingBag,
  Trophy,
  Vault,
} from 'lucide-react';
import type { ObtainMethod, ObtainSourceInput, ObtainSourceType } from '../types/mw';
import { normalizeObtainMethods, type NormalizeObtainOptions } from '../utils/obtain';
import { useLang } from '../i18n/LanguageContext';
import { translateObtainLabel } from '../i18n/labels';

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
      strokeWidth="1.6"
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

const QUIET_BADGE =
  'bg-raised text-ink-2 border-line hover:bg-raised-hover hover:text-ink hover:border-line-strong';

const SOURCE_VISUALS: Record<ObtainSourceType, SourceVisualConfig> = {
  shop_dollar: {
    badgeClass: QUIET_BADGE,
    accentClass: 'text-emerald-700',
    renderIcon: (cls) => <DollarSign className={cls} strokeWidth={1.5} />,
  },
  shop_gold: {
    badgeClass: QUIET_BADGE,
    accentClass: 'text-amber-700',
    renderIcon: (cls) => <Coins className={cls} strokeWidth={1.5} />,
  },
  market: {
    badgeClass: QUIET_BADGE,
    accentClass: 'text-cobalt',
    renderIcon: (cls) => <ArtcoinIcon className={cls} />,
  },
  battle_pass: {
    badgeClass: QUIET_BADGE,
    accentClass: 'text-indigo-700',
    renderIcon: (cls) => <Award className={cls} strokeWidth={1.5} />,
  },
  vault: {
    badgeClass: QUIET_BADGE,
    accentClass: 'text-purple-700',
    renderIcon: (cls) => <Vault className={cls} strokeWidth={1.5} />,
  },
  gacha: {
    badgeClass: QUIET_BADGE,
    accentClass: 'text-fuchsia-700',
    renderIcon: (cls) => <Dices className={cls} strokeWidth={1.5} />,
  },
  crate: {
    badgeClass: QUIET_BADGE,
    accentClass: 'text-orange-700',
    renderIcon: (cls) => <Package className={cls} strokeWidth={1.5} />,
  },
  bundle: {
    badgeClass: QUIET_BADGE,
    accentClass: 'text-rose-700',
    renderIcon: (cls) => <ShoppingBag className={cls} strokeWidth={1.5} />,
  },
  event: {
    badgeClass: QUIET_BADGE,
    accentClass: 'text-teal-700',
    renderIcon: (cls) => <Calendar className={cls} strokeWidth={1.5} />,
  },
  ranked: {
    badgeClass: QUIET_BADGE,
    accentClass: 'text-amber-700',
    renderIcon: (cls) => <Trophy className={cls} strokeWidth={1.5} />,
  },
  ship_stock: {
    badgeClass: QUIET_BADGE,
    accentClass: 'text-ink-2',
    renderIcon: (cls) => <Lock className={cls} strokeWidth={1.5} />,
  },
  other: {
    badgeClass: QUIET_BADGE,
    accentClass: 'text-ink-3',
    renderIcon: (cls) => <CircleHelp className={cls} strokeWidth={1.5} />,
  },
};

export function HowToObtain({
  obtain,
  fallbackSource,
  marketPriceAC,
  isLockedExclusive,
  methods: preNormalized,
  label,
  variant = 'row',
  className = '',
}: HowToObtainProps) {
  const { lang, t } = useLang();
  const displayLabel = label ?? t.common.howToObtain;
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
        const localizedLabel = translateObtainLabel(method.label, lang);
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
              aria-label={method.detail ? `${localizedLabel}: ${method.detail}` : localizedLabel}
              aria-describedby={isTooltipOpen ? tooltipId : undefined}
              aria-expanded={pinnedIdx === idx}
              onFocus={() => setHoveredIdx(idx)}
              onBlur={() => setHoveredIdx((prev) => (prev === idx ? null : prev))}
              onClick={(e) => {
                e.stopPropagation();
                setPinnedIdx((prev) => (prev === idx ? null : idx));
              }}
              className={`inline-flex items-center justify-center rounded-md border transition-colors duration-150 cursor-pointer ${
                isInline ? 'size-6' : 'size-8 rounded-lg'
              } ${visual.badgeClass} ${pinnedIdx === idx ? 'border-line-strong text-ink' : ''}`}
            >
              {visual.renderIcon(isInline ? 'size-3.5' : 'size-4')}
            </button>

            {isTooltipOpen && (
              <div
                id={tooltipId}
                role="tooltip"
                className="absolute bottom-full right-0 mb-2 z-30 w-max max-w-[240px] rounded-lg bg-ink text-surface px-3 py-2 shadow-lg pointer-events-none"
              >
                <div className="flex items-center gap-1.5">
                  <span className="shrink-0 text-surface/80">
                    {visual.renderIcon('size-3.5')}
                  </span>
                  <span className="text-xs font-medium text-surface leading-tight">
                    {localizedLabel}
                  </span>
                </div>
                {method.detail && (
                  <p className="mt-1 text-xs text-surface/75 leading-snug whitespace-normal">
                    {method.detail}
                  </p>
                )}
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
      className={`flex items-center justify-between gap-3 rounded-lg bg-canvas border border-line px-4 py-2.5 ${className}`}
    >
      <span className="text-xs text-ink-2 shrink-0">{displayLabel}</span>
      {iconsEl}
    </div>
  );
}

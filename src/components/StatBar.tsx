interface StatBarProps {
  label: string;
  value: number;
  maxValue: number;
  displayValue?: string;
  accent?: 'cyan' | 'emerald' | 'amber' | 'rose';
  compact?: boolean;
}

const ACCENT_MAP = {
  cyan: {
    bar: 'bg-ink-2',
    text: 'text-ink',
  },
  emerald: {
    bar: 'bg-pos',
    text: 'text-ink',
  },
  amber: {
    bar: 'bg-cobalt-solid',
    text: 'text-cobalt',
  },
  rose: {
    bar: 'bg-neg',
    text: 'text-neg',
  },
};

export function StatBar({
  label,
  value,
  maxValue,
  displayValue,
  accent = 'amber',
  compact = false,
}: StatBarProps) {
  const ratio = Math.min(1, Math.max(0, maxValue > 0 ? value / maxValue : 0));
  const theme = ACCENT_MAP[accent];

  return (
    <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
      <div className="flex items-baseline justify-between gap-3 text-xs">
        <span className="text-ink-2">{label}</span>
        <span className={`font-mono-stat font-medium ${theme.text}`}>
          {displayValue ?? value.toLocaleString('en-US')}
        </span>
      </div>
      <div className="h-1 w-full overflow-hidden rounded-full bg-raised">
        <div
          className={`h-full w-full origin-left rounded-full transition-transform duration-300 ease-out-soft ${theme.bar}`}
          style={{ transform: `scaleX(${ratio})` }}
        />
      </div>
    </div>
  );
}

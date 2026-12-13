import { motion } from 'framer-motion';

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
    bar: 'bg-slate-400',
    text: 'text-slate-100',
  },
  emerald: {
    bar: 'bg-amber-500',
    text: 'text-amber-400',
  },
  amber: {
    bar: 'bg-amber-500',
    text: 'text-amber-400',
  },
  rose: {
    bar: 'bg-rose-500',
    text: 'text-rose-400',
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
  const pct = Math.min(100, Math.max(0, maxValue > 0 ? (value / maxValue) * 100 : 0));
  const theme = ACCENT_MAP[accent];

  return (
    <div className={compact ? 'space-y-1' : 'space-y-1.5'}>
      <div className="flex items-center justify-between text-[11px]">
        <span className="uppercase tracking-wider text-slate-400 font-medium">{label}</span>
        <span className={`font-mono-stat font-semibold ${theme.text}`}>
          {displayValue ?? value.toLocaleString('en-US')}
        </span>
      </div>
      <div className="h-1 w-full overflow-hidden rounded-sm bg-slate-800">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className={`h-full rounded-sm ${theme.bar}`}
        />
      </div>
    </div>
  );
}

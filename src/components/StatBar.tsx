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
    bar: 'bg-sky-400/85',
    text: 'text-slate-200',
  },
  emerald: {
    bar: 'bg-emerald-400/80',
    text: 'text-slate-200',
  },
  amber: {
    bar: 'bg-amber-400/80',
    text: 'text-slate-200',
  },
  rose: {
    bar: 'bg-rose-400/80',
    text: 'text-slate-200',
  },
};

export function StatBar({
  label,
  value,
  maxValue,
  displayValue,
  accent = 'cyan',
  compact = false,
}: StatBarProps) {
  const pct = Math.min(100, Math.max(0, maxValue > 0 ? (value / maxValue) * 100 : 0));
  const theme = ACCENT_MAP[accent];

  return (
    <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-400 font-medium">{label}</span>
        <span className={`font-mono-stat font-semibold ${theme.text}`}>
          {displayValue ?? value.toLocaleString('en-US')}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800/90">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className={`h-full rounded-full ${theme.bar}`}
        />
      </div>
    </div>
  );
}

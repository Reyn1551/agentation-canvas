import type { LucideIcon } from 'lucide-react';

interface MetricCardProps {
  title: string;
  value: string;
  delta: string;
  positive: boolean;
  icon: LucideIcon;
}

/** Displays a single KPI figure with trend indicator. */
export function MetricCard({ title, value, delta, positive, icon: Icon }: MetricCardProps) {
  return (
    <div className="rounded-xl border border-spruce/25 bg-surface p-5 shadow-sm transition-colors hover:border-spruce/50">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-ink-muted">{title}</span>
        <div className="rounded-lg bg-spruce-soft p-2 text-spruce">
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <div className="mt-3 flex items-baseline justify-between gap-2">
        <span className="text-2xl font-semibold tracking-tight text-ink">{value}</span>
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
            positive
              ? 'bg-[#DCFCE7] text-[#166534]'
              : 'bg-[#FEE2E2] text-[#991B1B]'
          }`}
        >
          {delta}
        </span>
      </div>
    </div>
  );
}

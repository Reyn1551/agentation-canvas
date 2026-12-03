interface CampaignRow {
  id: string;
  name: string;
  channel: string;
  status: 'Active' | 'Paused' | 'Draft';
  spend: string;
}

interface ActivityTableProps {
  rows: CampaignRow[];
}

const STATUS_STYLE: Record<CampaignRow['status'], string> = {
  Active: 'bg-[#DCFCE7] text-[#166534]',
  Paused: 'bg-[#FEF3C7] text-[#92400E]',
  Draft: 'bg-elevated text-ink-muted',
};

/** Compact table displaying campaign rows and status pills. */
export function ActivityTable({ rows }: ActivityTableProps) {
  return (
    <section className="rounded-xl border border-line bg-surface">
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <h2 className="text-base font-semibold text-ink">Recent Campaigns</h2>
        <span className="text-xs text-ink-muted">{rows.length} items</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-canvas/60 text-xs uppercase text-ink-muted">
            <tr>
              <th className="px-5 py-3 font-medium">Campaign</th>
              <th className="px-5 py-3 font-medium">Channel</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="px-5 py-3 text-right font-medium">Spend</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/80">
            {rows.map((row) => (
              <tr key={row.id} className="hover:bg-canvas/70">
                <td className="px-5 py-3 font-medium text-ink">{row.name}</td>
                <td className="px-5 py-3 text-ink-muted">{row.channel}</td>
                <td className="px-5 py-3">
                  <span
                    className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[row.status]}`}
                  >
                    {row.status}
                  </span>
                </td>
                <td className="px-5 py-3 text-right font-mono text-ink">{row.spend}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

import { Bell, Plus } from 'lucide-react';

interface HeaderProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  onNewCampaign: () => void;
}

const TABS = ['Overview', 'Campaigns', 'Billing', 'Team'];

/** Top navigation bar with workspace tabs and primary action button. */
export function Header({ activeTab, onTabChange, onNewCampaign }: HeaderProps) {
  return (
    <header className="border-b border-line bg-surface/90 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-spruce text-white">
              <svg
                viewBox="0 0 20 20"
                fill="none"
                aria-hidden="true"
                className="h-[18px] w-[18px]"
              >
                <rect x="2" y="10" width="3.5" height="7" rx="1" fill="currentColor" fillOpacity="0.65" />
                <rect x="8.25" y="3" width="3.5" height="14" rx="1" fill="currentColor" />
                <rect x="14.5" y="6.5" width="3.5" height="10.5" rx="1" fill="currentColor" fillOpacity="0.85" />
              </svg>
            </div>
            <span className="text-base font-semibold tracking-tight text-ink">
              PulseBoard
            </span>
          </div>

          <nav className="hidden items-center gap-1 sm:flex" aria-label="Primary">
            {TABS.map((tab) => {
              const active = activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => onTabChange(tab)}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-elevated text-ink'
                      : 'text-ink-muted hover:bg-elevated/60 hover:text-ink'
                  }`}
                >
                  {tab}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Notifications"
            className="rounded-lg border border-line bg-surface p-2 text-ink-muted transition-colors hover:border-spruce/40 hover:text-ink"
          >
            <Bell className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onNewCampaign}
            className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-orange-700"
          >
            <Plus className="h-4 w-4" />
            Create Campaign
          </button>
        </div>
      </div>
    </header>
  );
}

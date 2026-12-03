import { useState } from 'react';
import { Activity, DollarSign, Users } from 'lucide-react';
import { ActivityTable } from './components/ActivityTable';
import { AgentationOverlay } from './components/AgentationOverlay';
import { Header } from './components/Header';
import { MetricCard } from './components/MetricCard';
import { PricingSection } from './components/PricingSection';

const INITIAL_CAMPAIGNS = [
  { id: 'c1', name: 'Q4 Product Launch', channel: 'Organic Search', status: 'Active' as const, spend: '$2,450' },
  { id: 'c2', name: 'Developer Beta Waitlist', channel: 'GitHub Sponsors', status: 'Active' as const, spend: '$1,180' },
  { id: 'c3', name: 'Design System Webinar', channel: 'Newsletter', status: 'Paused' as const, spend: '$640' },
  { id: 'c4', name: 'Enterprise Onboarding', channel: 'Direct Outreach', status: 'Draft' as const, spend: '$0' },
];

/** Root demo workspace showcasing PulseBoard UI wired to Agentation and the auto-fix bridge. */
export function App() {
  const [activeTab, setActiveTab] = useState('Overview');
  const [selectedPlan, setSelectedPlan] = useState('Pro');
  const [campaigns, setCampaigns] = useState(INITIAL_CAMPAIGNS);

  const handleNewCampaign = () => {
    const nextIndex = campaigns.length + 1;
    setCampaigns((prev) => [
      {
        id: `c${nextIndex}`,
        name: `Sprint Campaign #${nextIndex}`,
        channel: 'Product Hunt',
        status: 'Draft',
        spend: '$500',
      },
      ...prev,
    ]);
  };

  return (
    <div className="min-h-screen bg-canvas pb-24 text-ink">
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onNewCampaign={handleNewCampaign}
      />

      <main className="mx-auto max-w-6xl space-y-8 px-6 py-8">
        <section className="grid gap-4 sm:grid-cols-3">
          <MetricCard
            title="Monthly Revenue"
            value="$48,290"
            delta="+14.2%"
            positive
            icon={DollarSign}
          />
          <MetricCard
            title="Active Users"
            value="12,840"
            delta="+8.1%"
            positive
            icon={Users}
          />
          <MetricCard
            title="Conversion Rate"
            value="3.42%"
            delta="-0.4%"
            positive={false}
            icon={Activity}
          />
        </section>

        <PricingSection selectedPlan={selectedPlan} onSelectPlan={setSelectedPlan} />

        <ActivityTable rows={campaigns} />
      </main>

      {import.meta.env.DEV && <AgentationOverlay appName="PulseBoard Demo" />}
    </div>
  );
}

export default App;

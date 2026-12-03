import { Check } from 'lucide-react';

interface Plan {
  name: string;
  price: string;
  description: string;
  featured?: boolean;
  features: string[];
}

const PLANS: Plan[] = [
  {
    name: 'Starter',
    price: '$19',
    description: 'For solo builders testing visual iteration.',
    features: ['3 active projects', 'Daily sync snapshots', 'Community support'],
  },
  {
    name: 'Pro',
    price: '$49',
    description: 'For product teams shipping UI components weekly.',
    featured: true,
    features: [
      'Unlimited workspaces',
      'Live annotation MCP bridge',
      'Custom design tokens',
      'Priority support',
    ],
  },
  {
    name: 'Enterprise',
    price: '$129',
    description: 'Dedicated infrastructure and audit controls.',
    features: ['SSO and RBAC', 'Private cloud relay', '99.95% uptime SLA'],
  },
];

interface PricingSectionProps {
  selectedPlan: string;
  onSelectPlan: (name: string) => void;
}

/** Three-tier pricing comparison block for testing component feedback. */
export function PricingSection({ selectedPlan, onSelectPlan }: PricingSectionProps) {
  return (
    <section className="space-y-4">
      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-lg font-semibold text-ink">Plan Comparison</h2>
          <p className="text-sm text-ink-muted">
            Click any card or button with Agentation to leave visual feedback.
          </p>
        </div>
        <span className="text-xs text-ink-muted">Selected: {selectedPlan}</span>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {PLANS.map((plan) => {
          const isSelected = selectedPlan === plan.name;
          return (
            <div
              key={plan.name}
              className={`flex flex-col justify-between rounded-xl border p-5 transition-colors ${
                plan.featured
                  ? 'border-spruce bg-spruce-tint'
                  : 'border-line bg-surface'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold text-ink">{plan.name}</h3>
                  {plan.featured && (
                    <span className="rounded-full bg-spruce-soft px-2.5 py-0.5 text-xs font-semibold text-[#114432]">
                      Recommended
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-ink-muted">{plan.description}</p>
                <div className="mt-4 flex items-baseline gap-1">
                  <span className="text-3xl font-bold text-ink">{plan.price}</span>
                  <span className="text-xs text-ink-muted">/month</span>
                </div>
                <ul className="mt-4 space-y-2">
                  {plan.features.map((item) => (
                    <li key={item} className="flex items-center gap-2 text-sm text-[#273832]">
                      <Check className="h-4 w-4 shrink-0 text-spruce" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => onSelectPlan(plan.name)}
                className={`mt-6 w-full rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                  isSelected
                    ? 'bg-spruce text-white hover:bg-spruce-hover'
                    : plan.featured
                      ? 'border border-spruce bg-spruce-soft text-[#114432] hover:bg-spruce hover:text-white'
                      : 'border border-line bg-elevated text-ink hover:bg-[#D8DFDC]'
                }`}
              >
                {isSelected ? 'Active Plan' : `Choose ${plan.name}`}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

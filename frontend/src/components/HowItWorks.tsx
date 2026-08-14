import { UserPlus, Lock, Sparkles, ShieldCheck } from 'lucide-react';

const STEPS = [
  {
    icon: UserPlus,
    title: 'List an Agent',
    body: 'Any wallet can register an AI agent on-chain: a name, a price per period, and an attestor address that will vouch for delivery.',
  },
  {
    icon: Lock,
    title: 'Subscribe',
    body: 'A user pays into escrow to access the agent for one period. Funds sit in the contract — not the operator’s pocket — until delivery is confirmed.',
  },
  {
    icon: Sparkles,
    title: 'The Agent Delivers',
    body: 'The agent does real work — in this demo, answering questions live via Claude — and the attestor confirms the period was delivered.',
  },
  {
    icon: ShieldCheck,
    title: 'Paid or Refunded',
    body: 'Confirmed delivery releases escrow to the operator. If nothing is ever confirmed, the subscriber can reclaim their payment automatically.',
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="bg-white py-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-xl">
          <h2 className="text-3xl font-bold text-slate-900 tracking-tight">How it works</h2>
          <p className="mt-3 text-slate-500">
            Four steps, all on-chain and verifiable on the BOT Chain block explorer.
          </p>
        </div>
        <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {STEPS.map((step, i) => (
            <div key={step.title} className="relative rounded-2xl border border-slate-200 p-6">
              <div className="w-10 h-10 rounded-lg bg-[#E6FBF5] flex items-center justify-center mb-4">
                <step.icon className="w-5 h-5 text-[#067A5C]" />
              </div>
              <p className="text-xs font-semibold text-slate-400 mb-1">STEP {i + 1}</p>
              <h3 className="text-base font-bold text-slate-900">{step.title}</h3>
              <p className="mt-2 text-sm text-slate-500 leading-relaxed">{step.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

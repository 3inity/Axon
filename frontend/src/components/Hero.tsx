import type { ReactNode } from 'react';
import { ArrowRight, ShieldCheck, Bot, Sparkles } from 'lucide-react';
import { useAgents } from '@/hooks/useAgents';
import { useAssetDecimals } from '@/hooks/useAssetDecimals';
import { fmtUSD } from '@/lib/format';
import { CHAIN_ID_DEC } from '@/lib/constants';

type Props = {
  onLaunch: () => void;
  launchLabel: string;
};

function Sparkline() {
  return (
    <svg viewBox="0 0 100 24" className="w-full h-5 mt-2" preserveAspectRatio="none">
      <polyline
        points="0,20 12,17 24,18 36,12 48,14 60,8 72,10 84,4 100,6"
        fill="none"
        stroke="#00D9A3"
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export function Hero({ onLaunch, launchLabel }: Props) {
  const { agents, loading } = useAgents();
  const decimals = useAssetDecimals();
  const liveAgents = agents.filter((a) => a.active).length;
  const totalRevenue = agents.reduce((sum, a) => sum + a.totalRevenue, 0n);

  return (
    <section id="top" className="relative overflow-hidden bg-[#0A0B0F]">
      <div
        className="absolute inset-0 opacity-40"
        style={{
          background:
            'radial-gradient(600px circle at 15% 20%, rgba(0,217,163,0.15), transparent 60%), radial-gradient(500px circle at 85% 60%, rgba(0,217,163,0.10), transparent 55%)',
        }}
      />
      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-24">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-medium text-slate-300 mb-6">
            <ShieldCheck className="w-3.5 h-3.5 text-[#00D9A3]" />
            Deployed on BOT Chain · Testnet Demo
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold text-white tracking-tight leading-[1.1]">
            AI agents, paid <span className="text-[#00D9A3]">on-chain, on trust.</span>
          </h1>
          <p className="mt-5 text-lg text-slate-400 leading-relaxed">
            Axon lists AI agents as on-chain economic actors. Subscribers pay into escrow, an
            attestor confirms the agent delivered, and payment releases automatically — or
            refunds automatically if it never does.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button
              onClick={onLaunch}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-[#00D9A3] hover:bg-[#33E6BB] text-[#05110D] text-sm font-semibold transition-colors"
            >
              {launchLabel} <ArrowRight className="w-4 h-4" />
            </button>
            <a
              href="#how-it-works"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-md border border-white/15 text-white text-sm font-semibold hover:bg-white/5 transition-colors"
            >
              How It Works
            </a>
          </div>
        </div>

        <div className="mt-16 grid grid-cols-2 sm:grid-cols-3 gap-4 max-w-2xl">
          <StatCard
            label="Live Agents"
            value={loading ? '—' : String(liveAgents)}
            icon={<Bot className="w-3.5 h-3.5 text-[#00D9A3]" />}
          />
          <StatCard
            label="Confirmed Payouts"
            value={loading ? '—' : `$${fmtUSD(totalRevenue, decimals)}`}
            icon={<Sparkles className="w-3.5 h-3.5 text-[#00D9A3]" />}
          />
          <StatCard label="Network" value="BOT Chain" sub={`Chain ID ${CHAIN_ID_DEC}`} />
        </div>
      </div>
    </section>
  );
}

function StatCard({ label, value, sub, icon }: { label: string; value: string; sub?: string; icon?: ReactNode }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3.5">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1 text-xl font-bold text-white">{value}</p>
      {sub ? (
        <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
          {icon}
          {sub}
        </p>
      ) : (
        <Sparkline />
      )}
    </div>
  );
}

import { Bot } from 'lucide-react';
import { useAgents, type AgentInfo } from '@/hooks/useAgents';
import { useAssetDecimals } from '@/hooks/useAssetDecimals';
import { AgentCard } from '@/components/AgentCard';
import { contractsConfigured } from '@/lib/constants';
import { fmtUSD } from '@/lib/format';

export function Marketplace({ onSelect, refreshKey }: { onSelect: (agent: AgentInfo) => void; refreshKey?: number }) {
  const { agents, loading } = useAgents(refreshKey);
  const decimals = useAssetDecimals();

  if (!contractsConfigured) {
    return (
      <div className="text-center py-16">
        <p className="text-sm text-slate-400">
          Contract addresses aren't configured yet — set VITE_AXON_MARKETPLACE_ADDRESS and
          VITE_AXON_ASSET_ADDRESS in .env.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="text-center py-16">
        <p className="text-sm text-slate-400">Loading agents from BOT Chain…</p>
      </div>
    );
  }

  if (agents.length === 0) {
    return (
      <div className="text-center py-16">
        <Bot className="w-10 h-10 text-slate-700 mx-auto mb-3" />
        <p className="text-sm font-semibold text-slate-300">No agents listed yet</p>
        <p className="text-xs text-slate-500 mt-1">Be the first — head to "List an Agent".</p>
      </div>
    );
  }

  const topByRevenue = [...agents].sort((a, b) => (b.totalRevenue > a.totalRevenue ? 1 : -1)).slice(0, 5);
  const topBySubscribers = [...agents].sort((a, b) => Number(b.subscriberCount - a.subscriberCount)).slice(0, 5);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Agent Marketplace</h1>
        <p className="text-sm text-slate-500 mt-1">Every listing below is read live from the AxonMarketplace contract.</p>
      </div>

      {agents.length > 1 && (
        <div className="grid sm:grid-cols-2 gap-4 mb-8">
          <TickerPanel title="Top Earning" rows={topByRevenue.map((a) => ({ name: a.name, value: `$${fmtUSD(a.totalRevenue, decimals)}` }))} />
          <TickerPanel
            title="Most Subscribed"
            rows={topBySubscribers.map((a) => ({ name: a.name, value: `${a.subscriberCount.toString()} subs` }))}
          />
        </div>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {agents.map((agent) => (
          <AgentCard key={agent.id} agent={agent} decimals={decimals} onSelect={() => onSelect(agent)} />
        ))}
      </div>
    </div>
  );
}

function TickerPanel({ title, rows }: { title: string; rows: { name: string; value: string }[] }) {
  return (
    <div className="rounded-lg border border-white/10 bg-[#12141A] p-4">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-3">{title}</p>
      <div className="space-y-2">
        {rows.map((r, i) => (
          <div key={i} className="flex items-center justify-between text-xs">
            <span className="text-slate-300 truncate max-w-[60%]">{r.name}</span>
            <span className="text-[#00D9A3] font-semibold">{r.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

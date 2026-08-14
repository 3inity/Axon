import { Bot, Users, CheckCircle2 } from 'lucide-react';
import type { AgentInfo } from '@/hooks/useAgents';
import { fmtUSD, shortAddr } from '@/lib/format';

function fmtPeriod(seconds: bigint): string {
  const days = Number(seconds) / 86400;
  if (days >= 28 && days <= 31) return '~1 month';
  if (days >= 1) return `${Math.round(days)} day${Math.round(days) === 1 ? '' : 's'}`;
  const hours = Number(seconds) / 3600;
  return `${Math.round(hours)}h`;
}

export function AgentCard({ agent, decimals, onSelect }: { agent: AgentInfo; decimals: number; onSelect: () => void }) {
  const completionRate =
    agent.subscriberCount > 0n ? Math.round((Number(agent.completedPeriods) / Number(agent.subscriberCount)) * 100) : null;

  return (
    <button
      onClick={onSelect}
      className="text-left rounded-lg border border-white/10 bg-[#12141A] p-5 hover:border-[#00D9A3]/50 hover:bg-[#15181F] transition-all"
    >
      <div className="flex items-center justify-between mb-4">
        <div className="w-10 h-10 rounded-md bg-[#00D9A3]/10 flex items-center justify-center">
          <Bot className="w-5 h-5 text-[#00D9A3]" />
        </div>
        {!agent.active && (
          <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 bg-white/5 px-2 py-1 rounded-full">
            Paused
          </span>
        )}
      </div>
      <h3 className="text-base font-bold text-white">{agent.name}</h3>
      <p className="text-xs text-slate-500 mt-0.5">Operated by {shortAddr(agent.operator)}</p>

      <div className="mt-4 flex items-baseline gap-1">
        <span className="text-xl font-bold text-white">${fmtUSD(agent.pricePerPeriod, decimals)}</span>
        <span className="text-xs text-slate-500">/ {fmtPeriod(agent.periodDuration)}</span>
      </div>

      <div className="mt-4 flex items-center gap-4 text-xs text-slate-400">
        <span className="flex items-center gap-1">
          <Users className="w-3.5 h-3.5" /> {agent.subscriberCount.toString()} subscribed
        </span>
        {completionRate !== null && (
          <span className="flex items-center gap-1 text-[#00D9A3]">
            <CheckCircle2 className="w-3.5 h-3.5" /> {completionRate}% delivered
          </span>
        )}
      </div>
    </button>
  );
}

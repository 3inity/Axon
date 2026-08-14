import { useState } from 'react';
import type { BrowserProvider } from 'ethers';
import { Bot, Loader2, Pause, Play, ArrowRight, PenLine } from 'lucide-react';
import { useAgents, type AgentInfo } from '@/hooks/useAgents';
import { useAssetDecimals } from '@/hooks/useAssetDecimals';
import { getMarketplace } from '@/lib/contracts';
import { MARKETPLACE_ADDRESS } from '@/lib/constants';
import { fmtUSD, shortAddr } from '@/lib/format';
import type { Toast } from '@/hooks/useToasts';

type Props = {
  provider: BrowserProvider | null;
  address: string | null;
  pushToast: (t: Omit<Toast, 'id'>) => number;
  updateToast: (id: number, patch: Partial<Toast>) => void;
  onSelect: (agent: AgentInfo) => void;
};

export function MyAgentsPanel({ provider, address, pushToast, updateToast, onSelect }: Props) {
  const [refreshKey, setRefreshKey] = useState(0);
  const { agents, loading } = useAgents(refreshKey);
  const decimals = useAssetDecimals();
  const bump = () => setRefreshKey((k) => k + 1);

  if (!address) {
    return (
      <div className="text-center py-16">
        <p className="text-sm text-slate-500">Connect your wallet to see agents you operate or attest for.</p>
      </div>
    );
  }

  const mine = agents.filter(
    (a) => a.operator.toLowerCase() === address.toLowerCase() || a.attestor.toLowerCase() === address.toLowerCase()
  );

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">My Agents</h1>
        <p className="text-sm text-slate-500 mt-1">Agents where your connected wallet is the operator or attestor.</p>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading…</p>
      ) : mine.length === 0 ? (
        <div className="text-center py-16">
          <Bot className="w-10 h-10 text-slate-700 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-300">No agents yet</p>
          <p className="text-xs text-slate-500 mt-1">List one from the "List an Agent" tab.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {mine.map((agent) => (
            <AgentRow
              key={agent.id}
              agent={agent}
              decimals={decimals}
              address={address}
              provider={provider}
              pushToast={pushToast}
              updateToast={updateToast}
              onAction={bump}
              onSelect={() => onSelect(agent)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function AgentRow({
  agent,
  decimals,
  address,
  provider,
  pushToast,
  updateToast,
  onAction,
  onSelect,
}: {
  agent: AgentInfo;
  decimals: number;
  address: string;
  provider: BrowserProvider | null;
  pushToast: (t: Omit<Toast, 'id'>) => number;
  updateToast: (id: number, patch: Partial<Toast>) => void;
  onAction: () => void;
  onSelect: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [editingAttestor, setEditingAttestor] = useState(false);
  const [newAttestor, setNewAttestor] = useState(agent.attestor);

  const isOperator = agent.operator.toLowerCase() === address.toLowerCase();
  const isAttestor = agent.attestor.toLowerCase() === address.toLowerCase();

  async function handleToggleActive() {
    if (!provider) return;
    setBusy(true);
    const id = pushToast({ status: 'pending', title: agent.active ? 'Pausing agent…' : 'Resuming agent…' });
    try {
      const signer = await provider.getSigner();
      const market = getMarketplace(signer, MARKETPLACE_ADDRESS as string);
      const tx = await market.setActive(agent.id, !agent.active);
      const receipt = await tx.wait();
      updateToast(id, { status: 'success', title: agent.active ? 'Paused' : 'Resumed', txHash: receipt.hash });
      onAction();
    } catch (e: any) {
      updateToast(id, { status: 'error', title: 'Failed', message: e?.shortMessage ?? e?.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleSetAttestor() {
    if (!provider || !/^0x[a-fA-F0-9]{40}$/.test(newAttestor.trim())) return;
    setBusy(true);
    const id = pushToast({ status: 'pending', title: 'Updating attestor…' });
    try {
      const signer = await provider.getSigner();
      const market = getMarketplace(signer, MARKETPLACE_ADDRESS as string);
      const tx = await market.setAttestor(agent.id, newAttestor.trim());
      const receipt = await tx.wait();
      updateToast(id, { status: 'success', title: 'Attestor updated', txHash: receipt.hash });
      setEditingAttestor(false);
      onAction();
    } catch (e: any) {
      updateToast(id, { status: 'error', title: 'Failed', message: e?.shortMessage ?? e?.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-lg border border-white/10 bg-[#12141A] p-5">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-md bg-[#00D9A3]/10 flex items-center justify-center shrink-0">
            <Bot className="w-5 h-5 text-[#00D9A3]" />
          </div>
          <div>
            <p className="text-sm font-bold text-white">{agent.name}</p>
            <p className="text-xs text-slate-500">
              {isOperator && <span className="mr-2 font-semibold text-slate-300">Operator</span>}
              {isAttestor && <span className="font-semibold text-slate-300">Attestor</span>}
            </p>
          </div>
        </div>
        <button
          onClick={onSelect}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#00D9A3] hover:text-[#33E6BB]"
        >
          Manage <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="mt-4 flex items-center gap-5 text-xs text-slate-500">
        <span>${fmtUSD(agent.pricePerPeriod, decimals)} / period</span>
        <span>{agent.subscriberCount.toString()} subscriptions</span>
        <span>{agent.completedPeriods.toString()} delivered</span>
        <span className={agent.active ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'}>
          {agent.active ? 'Active' : 'Paused'}
        </span>
      </div>

      {isOperator && (
        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-white/10 pt-4">
          <button
            onClick={handleToggleActive}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-white/15 hover:bg-white/5 disabled:opacity-40 text-xs font-semibold text-slate-300 transition-colors"
          >
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : agent.active ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {agent.active ? 'Pause' : 'Resume'}
          </button>

          {editingAttestor ? (
            <div className="flex items-center gap-2">
              <input
                value={newAttestor}
                onChange={(e) => setNewAttestor(e.target.value)}
                className="rounded-md border border-white/15 bg-white/[0.03] px-2.5 py-1.5 text-xs text-slate-100 w-64 focus:outline-none focus:ring-2 focus:ring-[#00D9A3]/40"
              />
              <button
                onClick={handleSetAttestor}
                disabled={busy}
                className="text-xs font-semibold text-[#00D9A3] disabled:opacity-40"
              >
                Save
              </button>
              <button onClick={() => setEditingAttestor(false)} className="text-xs text-slate-500">
                Cancel
              </button>
            </div>
          ) : (
            <button
              onClick={() => setEditingAttestor(true)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-200"
            >
              <PenLine className="w-3.5 h-3.5" /> Change attestor ({shortAddr(agent.attestor)})
            </button>
          )}
        </div>
      )}
    </div>
  );
}

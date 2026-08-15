import { useEffect, useMemo, useState } from 'react';
import type { BrowserProvider } from 'ethers';
import {
  ArrowLeft,
  Bot,
  Users,
  CheckCircle2,
  Loader2,
  Sparkles,
  ShieldCheck,
  Clock,
  RotateCcw,
  Send,
} from 'lucide-react';
import type { AgentInfo } from '@/hooks/useAgents';
import { useAgentSubscriptions } from '@/hooks/useAgentSubscriptions';
import { useAssetInfo } from '@/hooks/useAssetInfo';
import { useAssetDecimals } from '@/hooks/useAssetDecimals';
import { useAssetSymbol } from '@/hooks/useAssetSymbol';
import { getAsset, getMarketplace } from '@/lib/contracts';
import { MARKETPLACE_ADDRESS, ASSET_ADDRESS, canMintAsset } from '@/lib/constants';
import { fmtUSD, shortAddr, fmtDate } from '@/lib/format';
import { askAI } from '@/lib/ai';
import { fetchAgentInteractions, logAgentInteraction, type AgentInteraction } from '@/lib/supabase';
import type { Toast } from '@/hooks/useToasts';

type Props = {
  agent: AgentInfo;
  provider: BrowserProvider | null;
  address: string | null;
  isCorrectChain: boolean;
  onBack: () => void;
  pushToast: (t: Omit<Toast, 'id'>) => number;
  updateToast: (id: number, patch: Partial<Toast>) => void;
  onAction: () => void;
};

function fmtPeriod(seconds: bigint): string {
  const days = Number(seconds) / 86400;
  if (days >= 28 && days <= 31) return '1 month';
  if (days >= 1) return `${Math.round(days)} day${Math.round(days) === 1 ? '' : 's'}`;
  const hours = Number(seconds) / 3600;
  return `${Math.round(hours)}h`;
}

export function AgentPage({ agent, provider, address, isCorrectChain, onBack, pushToast, updateToast, onAction }: Props) {
  const [refreshKey, setRefreshKey] = useState(0);
  const decimals = useAssetDecimals();
  const bump = () => {
    setRefreshKey((k) => k + 1);
    onAction();
  };

  const { subscriptions } = useAgentSubscriptions(agent.id, refreshKey);

  const mySubs = useMemo(
    () => subscriptions.filter((s) => address && s.subscriber.toLowerCase() === address.toLowerCase()),
    [subscriptions, address]
  );
  const hasActiveSub = mySubs.some((s) => s.status === 'Active');
  const latestActiveSubId = mySubs.find((s) => s.status === 'Active')?.id ?? null;

  const isAttestor = Boolean(address && agent.attestor.toLowerCase() === address.toLowerCase());
  const isOperator = Boolean(address && agent.operator.toLowerCase() === address.toLowerCase());
  const pendingForAttestor = subscriptions.filter((s) => s.status === 'Active');

  return (
    <div className="space-y-6">
      <button onClick={onBack} className="flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-white">
        <ArrowLeft className="w-4 h-4" /> Back to marketplace
      </button>

      <div className="rounded-lg border border-white/10 bg-[#12141A] p-6">
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-[#00D9A3]/10 flex items-center justify-center shrink-0">
              <Bot className="w-6 h-6 text-[#00D9A3]" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">{agent.name}</h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Operator {shortAddr(agent.operator)} · Attestor {shortAddr(agent.attestor)}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold text-white">${fmtUSD(agent.pricePerPeriod, decimals)}</p>
            <p className="text-xs text-slate-500">per {fmtPeriod(agent.periodDuration)}</p>
          </div>
        </div>

        <div className="mt-5 flex items-center gap-5 text-xs text-slate-400 border-t border-white/10 pt-4">
          <span className="flex items-center gap-1">
            <Users className="w-3.5 h-3.5" /> {agent.subscriberCount.toString()} subscriptions
          </span>
          <span className="flex items-center gap-1 text-[#00D9A3]">
            <CheckCircle2 className="w-3.5 h-3.5" /> {agent.completedPeriods.toString()} confirmed deliveries
          </span>
          <span className="flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5" /> ${fmtUSD(agent.totalRevenue, decimals)} paid out
          </span>
          {!agent.active && <span className="text-amber-400 font-semibold">Paused by operator</span>}
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <SubscribeCard
          agent={agent}
          decimals={decimals}
          provider={provider}
          address={address}
          isCorrectChain={isCorrectChain}
          pushToast={pushToast}
          updateToast={updateToast}
          onAction={bump}
        />
        <YourSubscriptions
          subs={mySubs}
          decimals={decimals}
          provider={provider}
          address={address}
          pushToast={pushToast}
          updateToast={updateToast}
          onAction={bump}
        />
      </div>

      <AskAgentCard
        agent={agent}
        address={address}
        hasActiveSub={hasActiveSub}
        subscriptionId={latestActiveSubId}
        refreshKey={refreshKey}
      />

      {isAttestor && (
        <AttestorQueue
          agent={agent}
          subs={pendingForAttestor}
          decimals={decimals}
          provider={provider}
          pushToast={pushToast}
          updateToast={updateToast}
          onAction={bump}
        />
      )}

      {isOperator && !isAttestor && (
        <p className="text-xs text-slate-500 text-center">
          You operate this agent. Manage its attestor or pause it from the "My Agents" tab.
        </p>
      )}
    </div>
  );
}

function SubscribeCard({
  agent,
  decimals,
  provider,
  address,
  isCorrectChain,
  pushToast,
  updateToast,
  onAction,
}: {
  agent: AgentInfo;
  decimals: number;
  provider: BrowserProvider | null;
  address: string | null;
  isCorrectChain: boolean;
  pushToast: (t: Omit<Toast, 'id'>) => number;
  updateToast: (id: number, patch: Partial<Toast>) => void;
  onAction: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const symbol = useAssetSymbol();
  const { balance, allowance, reload } = useAssetInfo(ASSET_ADDRESS, address, MARKETPLACE_ADDRESS, 0);

  const needsApproval = allowance < agent.pricePerPeriod;
  const insufficientBalance = address !== null && balance < agent.pricePerPeriod;

  async function handleMint() {
    if (!provider || !ASSET_ADDRESS || !address) return;
    setBusy(true);
    const id = pushToast({ status: 'pending', title: `Minting test ${symbol}…` });
    try {
      const signer = await provider.getSigner();
      const asset = getAsset(signer, ASSET_ADDRESS);
      const tx = await asset.mint(address, agent.pricePerPeriod * 10n);
      const receipt = await tx.wait();
      updateToast(id, { status: 'success', title: `Minted test ${symbol}`, txHash: receipt.hash });
      reload();
    } catch (e: any) {
      updateToast(id, { status: 'error', title: 'Mint failed', message: e?.shortMessage ?? e?.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleApprove() {
    if (!provider || !ASSET_ADDRESS) return;
    setBusy(true);
    const id = pushToast({ status: 'pending', title: `Approving ${symbol}…` });
    try {
      const signer = await provider.getSigner();
      const asset = getAsset(signer, ASSET_ADDRESS);
      const tx = await asset.approve(MARKETPLACE_ADDRESS, agent.pricePerPeriod);
      const receipt = await tx.wait();
      updateToast(id, { status: 'success', title: 'Approved', txHash: receipt.hash });
      reload();
      onAction();
    } catch (e: any) {
      updateToast(id, { status: 'error', title: 'Approval failed', message: e?.shortMessage ?? e?.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleSubscribe() {
    if (!provider) return;
    setBusy(true);
    const id = pushToast({ status: 'pending', title: 'Subscribing…' });
    try {
      const signer = await provider.getSigner();
      const market = getMarketplace(signer, MARKETPLACE_ADDRESS as string);
      const tx = await market.subscribe(agent.id);
      const receipt = await tx.wait();
      updateToast(id, { status: 'success', title: 'Subscribed', message: 'Payment is now in escrow.', txHash: receipt.hash });
      reload();
      onAction();
    } catch (e: any) {
      updateToast(id, { status: 'error', title: 'Subscribe failed', message: e?.shortMessage ?? e?.message });
    } finally {
      setBusy(false);
    }
  }

  const disabled = !address || !isCorrectChain || busy || !agent.active || insufficientBalance;

  return (
    <div className="rounded-lg border border-white/10 bg-[#12141A] p-6">
      <div className="flex items-center gap-2 mb-4">
        <ShieldCheck className="w-4 h-4 text-[#00D9A3]" />
        <h3 className="text-sm font-bold text-white">Subscribe</h3>
      </div>
      <p className="text-sm text-slate-400">
        Pay <span className="font-semibold text-white">${fmtUSD(agent.pricePerPeriod, decimals)}</span> {symbol} into escrow
        for one period. Released to the operator once the attestor confirms delivery — refundable automatically if
        they don't.
      </p>

      {address && (
        <p className="text-xs text-slate-500 mt-3">Your {symbol} balance: ${fmtUSD(balance, decimals)}</p>
      )}

      {insufficientBalance && canMintAsset && (
        <button
          onClick={handleMint}
          disabled={busy}
          className="w-full mt-4 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md border border-white/15 hover:bg-white/5 disabled:opacity-40 text-slate-200 text-sm font-semibold transition-colors"
        >
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
          Get test {symbol}
        </button>
      )}
      {insufficientBalance && !canMintAsset && (
        <p className="text-xs text-slate-500 mt-3">
          Insufficient balance — bridge or swap into real USDT on BOT Chain to subscribe.
        </p>
      )}

      {!insufficientBalance && needsApproval ? (
        <button
          onClick={handleApprove}
          disabled={disabled}
          className="w-full mt-4 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md border border-white/15 hover:bg-white/5 disabled:opacity-40 disabled:cursor-not-allowed text-slate-200 text-sm font-semibold transition-colors"
        >
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
          Approve {symbol}
        </button>
      ) : !insufficientBalance ? (
        <button
          onClick={handleSubscribe}
          disabled={disabled}
          className="w-full mt-4 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-[#00D9A3] hover:bg-[#33E6BB] disabled:opacity-40 disabled:cursor-not-allowed text-[#05110D] text-sm font-semibold transition-colors"
        >
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
          Subscribe
        </button>
      ) : null}

      {!agent.active && <p className="text-xs text-amber-400 mt-2">This agent is paused and not accepting new subscriptions.</p>}
      {!address && <p className="text-xs text-slate-500 mt-3 text-center">Connect your wallet to subscribe.</p>}
    </div>
  );
}

function YourSubscriptions({
  subs,
  decimals,
  provider,
  address,
  pushToast,
  updateToast,
  onAction,
}: {
  subs: ReturnType<typeof useAgentSubscriptions>['subscriptions'];
  decimals: number;
  provider: BrowserProvider | null;
  address: string | null;
  pushToast: (t: Omit<Toast, 'id'>) => number;
  updateToast: (id: number, patch: Partial<Toast>) => void;
  onAction: () => void;
}) {
  const [busyId, setBusyId] = useState<number | null>(null);

  async function handleRefund(subId: number) {
    if (!provider) return;
    setBusyId(subId);
    const id = pushToast({ status: 'pending', title: 'Claiming refund…' });
    try {
      const signer = await provider.getSigner();
      const market = getMarketplace(signer, MARKETPLACE_ADDRESS as string);
      const tx = await market.claimRefund(subId);
      const receipt = await tx.wait();
      updateToast(id, { status: 'success', title: 'Refunded', txHash: receipt.hash });
      onAction();
    } catch (e: any) {
      updateToast(id, { status: 'error', title: 'Refund failed', message: e?.shortMessage ?? e?.message });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="rounded-lg border border-white/10 bg-[#12141A] p-6">
      <h3 className="text-sm font-bold text-white mb-4">Your subscriptions to this agent</h3>
      {!address ? (
        <p className="text-sm text-slate-500">Connect your wallet to see your subscriptions.</p>
      ) : subs.length === 0 ? (
        <p className="text-sm text-slate-500">You haven't subscribed to this agent yet.</p>
      ) : (
        <div className="space-y-2.5">
          {subs.map((s) => {
            const refundEligible = s.status === 'Active' && Date.now() / 1000 > Number(s.deadline);
            return (
              <div key={s.id} className="flex items-center justify-between rounded-md border border-white/10 px-3.5 py-2.5">
                <div>
                  <p className="text-sm font-semibold text-slate-200">#{s.id} · ${fmtUSD(s.amount, decimals)}</p>
                  <p className="text-xs text-slate-500">Purchased {fmtDate(s.purchasedAt)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={s.status} />
                  {refundEligible && (
                    <button
                      onClick={() => handleRefund(s.id)}
                      disabled={busyId === s.id}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-rose-400 hover:text-rose-300 disabled:opacity-40"
                    >
                      {busyId === s.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <RotateCcw className="w-3 h-3" />}
                      Claim refund
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles =
    status === 'Completed'
      ? 'bg-emerald-500/10 text-emerald-400'
      : status === 'Refunded'
        ? 'bg-white/5 text-slate-400'
        : 'bg-amber-500/10 text-amber-400';
  return <span className={`text-[10px] font-semibold uppercase tracking-wide px-2 py-1 rounded-full ${styles}`}>{status}</span>;
}

function AskAgentCard({
  agent,
  address,
  hasActiveSub,
  subscriptionId,
  refreshKey,
}: {
  agent: AgentInfo;
  address: string | null;
  hasActiveSub: boolean;
  subscriptionId: number | null;
  refreshKey: number;
}) {
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<AgentInteraction[]>([]);

  useEffect(() => {
    fetchAgentInteractions(agent.id).then(setHistory);
  }, [agent.id, refreshKey]);

  async function handleAsk() {
    if (!question.trim() || !address) return;
    setAsking(true);
    setError(null);
    setAnswer(null);
    try {
      const system = `You are "${agent.name}", an AI agent listed on the Axon marketplace. Answer the subscriber's question directly and usefully in a few sentences. Be concrete and avoid disclaimers about being an AI unless directly relevant.`;
      const result = await askAI(question.trim(), system);
      setAnswer(result);
      await logAgentInteraction({
        agent_id: agent.id,
        subscription_id: subscriptionId,
        wallet_address: address,
        question: question.trim(),
        answer: result,
      });
      setHistory(await fetchAgentInteractions(agent.id));
      setQuestion('');
    } catch (e: any) {
      setError(e?.message ?? 'Something went wrong asking the agent.');
    } finally {
      setAsking(false);
    }
  }

  return (
    <div className="rounded-lg border border-white/10 bg-[#12141A] p-6">
      <div className="flex items-center gap-2 mb-1">
        <Sparkles className="w-4 h-4 text-[#00D9A3]" />
        <h3 className="text-sm font-bold text-white">Ask {agent.name}</h3>
      </div>
      <p className="text-xs text-slate-500 mb-4">
        A real, live AI call — not a canned response. Every question and answer is logged below for anyone to verify.
      </p>

      {!address ? (
        <p className="text-sm text-slate-500">Connect your wallet to ask this agent a question.</p>
      ) : !hasActiveSub ? (
        <p className="text-sm text-slate-500">Subscribe above to unlock asking this agent questions.</p>
      ) : (
        <div className="space-y-3">
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            rows={3}
            placeholder={`Ask ${agent.name} anything within its scope…`}
            className="w-full rounded-md border border-white/15 bg-white/[0.03] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#00D9A3]/40 focus:border-[#00D9A3] resize-none"
          />
          <button
            onClick={handleAsk}
            disabled={asking || !question.trim()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#00D9A3] hover:bg-[#33E6BB] disabled:opacity-40 text-[#05110D] text-sm font-semibold transition-colors"
          >
            {asking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Ask
          </button>

          {error && <p className="text-xs text-rose-400">{error}</p>}
          {answer && (
            <div className="rounded-md bg-[#00D9A3]/[0.06] border border-[#00D9A3]/20 p-4">
              <p className="text-xs font-semibold text-[#00D9A3] mb-1">{agent.name} says:</p>
              <p className="text-sm text-slate-200 whitespace-pre-wrap">{answer}</p>
            </div>
          )}
        </div>
      )}

      {history.length > 0 && (
        <div className="mt-6 border-t border-white/10 pt-4">
          <p className="text-xs font-semibold text-slate-500 mb-3">Recent public interaction log</p>
          <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
            {history.map((h) => (
              <div key={h.id} className="text-xs">
                <p className="text-slate-600">{shortAddr(h.wallet_address)} · {new Date(h.created_at).toLocaleString()}</p>
                <p className="text-slate-300 font-medium mt-0.5">Q: {h.question}</p>
                <p className="text-slate-500 mt-0.5">A: {h.answer}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function AttestorQueue({
  agent,
  subs,
  decimals,
  provider,
  pushToast,
  updateToast,
  onAction,
}: {
  agent: AgentInfo;
  subs: ReturnType<typeof useAgentSubscriptions>['subscriptions'];
  decimals: number;
  provider: BrowserProvider | null;
  pushToast: (t: Omit<Toast, 'id'>) => number;
  updateToast: (id: number, patch: Partial<Toast>) => void;
  onAction: () => void;
}) {
  const [busyId, setBusyId] = useState<number | null>(null);

  async function handleComplete(subId: number) {
    if (!provider) return;
    setBusyId(subId);
    const id = pushToast({ status: 'pending', title: 'Confirming delivery…' });
    try {
      const signer = await provider.getSigner();
      const market = getMarketplace(signer, MARKETPLACE_ADDRESS as string);
      const tx = await market.completeSubscription(subId);
      const receipt = await tx.wait();
      updateToast(id, { status: 'success', title: 'Delivery confirmed', message: 'Escrow released to the operator.', txHash: receipt.hash });
      onAction();
    } catch (e: any) {
      updateToast(id, { status: 'error', title: 'Confirmation failed', message: e?.shortMessage ?? e?.message });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="rounded-lg border border-[#00D9A3]/20 bg-[#00D9A3]/[0.05] p-6">
      <div className="flex items-center gap-2 mb-1">
        <ShieldCheck className="w-4 h-4 text-[#00D9A3]" />
        <h3 className="text-sm font-bold text-white">Attestor tools — {agent.name}</h3>
      </div>
      <p className="text-xs text-slate-400 mb-4">
        You're the attestor for this agent. Confirm a subscription once its period's work has been delivered to release
        escrow to the operator.
      </p>
      {subs.length === 0 ? (
        <p className="text-sm text-slate-500">No subscriptions awaiting confirmation.</p>
      ) : (
        <div className="space-y-2.5">
          {subs.map((s) => (
            <div key={s.id} className="flex items-center justify-between rounded-md bg-[#12141A] border border-white/10 px-3.5 py-2.5">
              <div>
                <p className="text-sm font-semibold text-slate-200">#{s.id} · {shortAddr(s.subscriber)} · ${fmtUSD(s.amount, decimals)}</p>
                <p className="text-xs text-slate-500 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Refundable after {fmtDate(s.deadline)}
                </p>
              </div>
              <button
                onClick={() => handleComplete(s.id)}
                disabled={busyId === s.id}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#00D9A3] hover:bg-[#33E6BB] disabled:opacity-40 text-[#05110D] text-xs font-semibold transition-colors"
              >
                {busyId === s.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                Confirm delivery
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

import { useState, type FormEvent } from 'react';
import type { BrowserProvider } from 'ethers';
import { Loader2, PlusCircle, CheckCircle2 } from 'lucide-react';
import { getMarketplace } from '@/lib/contracts';
import { MARKETPLACE_ADDRESS, contractsConfigured } from '@/lib/constants';
import { toWei } from '@/lib/format';
import { useAssetDecimals } from '@/hooks/useAssetDecimals';
import { useAssetSymbol } from '@/hooks/useAssetSymbol';
import type { Toast } from '@/hooks/useToasts';

type Props = {
  provider: BrowserProvider | null;
  address: string | null;
  isCorrectChain: boolean;
  pushToast: (t: Omit<Toast, 'id'>) => number;
  updateToast: (id: number, patch: Partial<Toast>) => void;
  onRegistered: () => void;
};

const PERIOD_PRESETS = [
  { label: '1 day', seconds: 24 * 60 * 60 },
  { label: '7 days', seconds: 7 * 24 * 60 * 60 },
  { label: '30 days', seconds: 30 * 24 * 60 * 60 },
];

export function RegisterAgentForm({ provider, address, isCorrectChain, pushToast, updateToast, onRegistered }: Props) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [periodSeconds, setPeriodSeconds] = useState(PERIOD_PRESETS[1].seconds);
  const [attestor, setAttestor] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const decimals = useAssetDecimals();
  const symbol = useAssetSymbol();

  const priceWei = safeParse(price, decimals);
  const disabled =
    !provider || !address || !isCorrectChain || busy || !name.trim() || !priceWei || priceWei === 0n || !isAddress(attestor);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (disabled || !provider || !priceWei) return;
    setBusy(true);
    const id = pushToast({ status: 'pending', title: 'Registering agent…' });
    try {
      const signer = await provider.getSigner();
      const market = getMarketplace(signer, MARKETPLACE_ADDRESS as string);
      const tx = await market.registerAgent(name.trim(), description.trim(), priceWei, periodSeconds, attestor.trim());
      const receipt = await tx.wait();
      updateToast(id, { status: 'success', title: 'Agent registered', txHash: receipt.hash });
      setDone(true);
      setName('');
      setDescription('');
      setPrice('');
      setAttestor('');
      onRegistered();
    } catch (e: any) {
      updateToast(id, { status: 'error', title: 'Registration failed', message: e?.shortMessage ?? e?.message });
    } finally {
      setBusy(false);
    }
  }

  if (!contractsConfigured) {
    return (
      <div className="text-center py-16">
        <p className="text-sm text-slate-500">Contract addresses aren't configured yet.</p>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">List an Agent</h1>
        <p className="text-sm text-slate-500 mt-1">
          Anyone with a wallet can list an agent — no approval needed. The market decides which agents earn trust
          through their on-chain completion rate.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="rounded-lg border border-white/10 bg-[#12141A] p-6 space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-400 mb-1.5">Agent name</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Signal Bot"
            className="w-full rounded-md border border-white/15 bg-white/[0.03] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#00D9A3]/40 focus:border-[#00D9A3]"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-400 mb-1.5">Description (stored on-chain as metadata)</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            placeholder="What does this agent do?"
            className="w-full rounded-md border border-white/15 bg-white/[0.03] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#00D9A3]/40 focus:border-[#00D9A3] resize-none"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">Price per period ({symbol})</label>
            <input
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="100"
              inputMode="decimal"
              className="w-full rounded-md border border-white/15 bg-white/[0.03] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#00D9A3]/40 focus:border-[#00D9A3]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">Period length</label>
            <select
              value={periodSeconds}
              onChange={(e) => setPeriodSeconds(Number(e.target.value))}
              className="w-full rounded-md border border-white/15 bg-white/[0.03] px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#00D9A3]/40 focus:border-[#00D9A3]"
            >
              {PERIOD_PRESETS.map((p) => (
                <option key={p.seconds} value={p.seconds} className="bg-[#12141A]">
                  {p.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-400 mb-1.5">Attestor address</label>
          <input
            value={attestor}
            onChange={(e) => setAttestor(e.target.value)}
            placeholder="0x… (often your own wallet to start)"
            className="w-full rounded-md border border-white/15 bg-white/[0.03] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#00D9A3]/40 focus:border-[#00D9A3]"
          />
          <p className="text-xs text-slate-500 mt-1">
            The wallet that confirms delivery for this agent's subscriptions. You can change it later.
          </p>
        </div>

        <button
          type="submit"
          disabled={disabled}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-[#00D9A3] hover:bg-[#33E6BB] disabled:opacity-40 disabled:cursor-not-allowed text-[#05110D] text-sm font-semibold transition-colors"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <PlusCircle className="w-4 h-4" />}
          Register Agent
        </button>

        {!address && <p className="text-xs text-slate-500 text-center">Connect your wallet to list an agent.</p>}
        {done && (
          <p className="flex items-center justify-center gap-1.5 text-xs font-semibold text-emerald-400">
            <CheckCircle2 className="w-3.5 h-3.5" /> Listed — find it in the Marketplace tab.
          </p>
        )}
      </form>
    </div>
  );
}

function safeParse(input: string, decimals: number): bigint | null {
  if (!input || !input.trim()) return null;
  try {
    return toWei(input, decimals);
  } catch {
    return null;
  }
}

function isAddress(input: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(input.trim());
}

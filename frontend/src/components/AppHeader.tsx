import { useEffect, useRef, useState } from 'react';
import { Bot, ChevronDown, AlertTriangle, Loader2, Copy, LogOut, Check, Wallet, LayoutGrid, PlusCircle, Briefcase, ArrowLeft } from 'lucide-react';
import { shortAddr } from '@/lib/format';
import { CHAIN } from '@/lib/constants';
import type { useWallet } from '@/hooks/useWallet';

export type Tab = 'marketplace' | 'register' | 'mine';

type Props = {
  wallet: ReturnType<typeof useWallet>;
  tab: Tab;
  setTab: (t: Tab) => void;
  onBackToSite: () => void;
};

export function AppHeader({ wallet, tab, setTab, onBackToSite }: Props) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0A0B0F]/90 backdrop-blur-xl">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <button onClick={onBackToSite} className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-[#00D9A3] flex items-center justify-center shrink-0">
              <Bot className="w-[18px] h-[18px] text-[#05110D]" />
            </div>
            <span className="text-base font-bold text-white tracking-tight">Axon</span>
          </button>

          <nav className="hidden sm:flex items-center gap-1">
            <NavTab active={tab === 'marketplace'} icon={LayoutGrid} onClick={() => setTab('marketplace')}>
              Marketplace
            </NavTab>
            <NavTab active={tab === 'register'} icon={PlusCircle} onClick={() => setTab('register')}>
              List an Agent
            </NavTab>
            <NavTab active={tab === 'mine'} icon={Briefcase} onClick={() => setTab('mine')}>
              My Agents
            </NavTab>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={onBackToSite}
            className="hidden sm:flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-200 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to site
          </button>

          {wallet.address && !wallet.isCorrectChain && (
            <button
              onClick={wallet.switchChain}
              className="flex items-center gap-2 px-3 py-2 rounded-md bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-semibold hover:bg-amber-500/15 transition-colors"
            >
              <AlertTriangle className="w-4 h-4" />
              Switch to {CHAIN.chainName}
            </button>
          )}

          {wallet.address ? (
            <WalletMenu address={wallet.address} onDisconnect={wallet.disconnect} />
          ) : (
            <button
              onClick={wallet.connect}
              disabled={wallet.connecting}
              className="flex items-center gap-2 px-4 py-2 rounded-md bg-[#00D9A3] hover:bg-[#33E6BB] text-[#05110D] text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {wallet.connecting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Connecting…
                </>
              ) : (
                <>
                  <Wallet className="w-4 h-4" /> Connect Wallet
                </>
              )}
            </button>
          )}
        </div>
      </div>

      <nav className="sm:hidden flex items-center gap-1 px-4 pb-2 overflow-x-auto">
        <NavTab active={tab === 'marketplace'} icon={LayoutGrid} onClick={() => setTab('marketplace')}>
          Marketplace
        </NavTab>
        <NavTab active={tab === 'register'} icon={PlusCircle} onClick={() => setTab('register')}>
          List an Agent
        </NavTab>
        <NavTab active={tab === 'mine'} icon={Briefcase} onClick={() => setTab('mine')}>
          My Agents
        </NavTab>
      </nav>
    </header>
  );
}

function WalletMenu({ address, onDisconnect }: { address: string; onDisconnect: () => void }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  async function handleCopy() {
    await navigator.clipboard.writeText(address);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 px-3.5 py-2 rounded-md bg-white/[0.04] border border-white/10 hover:bg-white/[0.08] transition-colors"
      >
        <div className="w-2 h-2 rounded-full bg-[#00D9A3]" />
        <span className="text-sm font-medium text-slate-200">{shortAddr(address)}</span>
        <ChevronDown className={`w-3.5 h-3.5 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-48 rounded-md border border-white/10 bg-[#12141A] shadow-xl py-1.5 z-50">
          <button
            onClick={handleCopy}
            className="w-full flex items-center gap-2 px-3.5 py-2 text-sm text-slate-200 hover:bg-white/5 transition-colors text-left"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#00D9A3]" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
            {copied ? 'Copied' : 'Copy Address'}
          </button>
          <button
            onClick={() => {
              setOpen(false);
              onDisconnect();
            }}
            title="Clears this app's connection. Some wallets also fully revoke site access; others may reconnect silently unless you remove Axon from the wallet's own connected-sites list."
            className="w-full flex items-center gap-2 px-3.5 py-2 text-sm text-rose-400 hover:bg-rose-500/10 transition-colors text-left"
          >
            <LogOut className="w-3.5 h-3.5" /> Disconnect
          </button>
        </div>
      )}
    </div>
  );
}

function NavTab({
  active,
  icon: Icon,
  onClick,
  children,
}: {
  active: boolean;
  icon: typeof LayoutGrid;
  onClick: () => void;
  children: import('react').ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 px-3 py-2 rounded-md text-sm font-semibold whitespace-nowrap transition-colors ${
        active ? 'bg-[#00D9A3]/10 text-[#00D9A3]' : 'text-slate-500 hover:text-slate-200 hover:bg-white/5'
      }`}
    >
      <Icon className="w-4 h-4" /> {children}
    </button>
  );
}

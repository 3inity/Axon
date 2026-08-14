import { Bot } from 'lucide-react';
import { EXPLORER_BASE, CHAIN, CHAIN_ID_DEC } from '@/lib/constants';

export function Footer() {
  return (
    <footer className="bg-[#0A0B0F] py-10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-[#00D9A3] flex items-center justify-center">
            <Bot className="w-3.5 h-3.5 text-[#0A0B0F]" />
          </div>
          <span className="text-sm font-semibold text-white">Axon</span>
          <span className="text-xs text-slate-500 ml-2">On-chain AI agent marketplace on BOT Chain</span>
        </div>
        <div className="flex items-center gap-5 text-xs text-slate-400">
          <a href="#how-it-works" className="hover:text-white transition-colors">
            How It Works
          </a>
          <a href="#about" className="hover:text-white transition-colors">
            About
          </a>
          <a href="#contact" className="hover:text-white transition-colors">
            Contact
          </a>
          <a href={EXPLORER_BASE} target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">
            Block Explorer
          </a>
        </div>
      </div>
      <p className="text-center text-[11px] text-slate-600 mt-6">
        {CHAIN.chainName} · Chain ID {CHAIN_ID_DEC} · Demo build, not financial or professional advice
      </p>
    </footer>
  );
}

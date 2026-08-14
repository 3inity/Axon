import { Bot, Menu, X } from 'lucide-react';
import { useState } from 'react';

type Props = {
  onLaunch: () => void;
  launchLabel: string;
};

export function LandingNav({ onLaunch, launchLabel }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0A0B0F]/90 backdrop-blur-xl">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <a href="#top" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#00D9A3] flex items-center justify-center shrink-0">
            <Bot className="w-[18px] h-[18px] text-[#0A0B0F]" strokeWidth={2.4} />
          </div>
          <span className="text-base font-bold text-white tracking-tight">Axon</span>
        </a>

        <nav className="hidden sm:flex items-center gap-8">
          <a href="#how-it-works" className="text-sm font-medium text-slate-300 hover:text-white transition-colors">
            How It Works
          </a>
          <a href="#about" className="text-sm font-medium text-slate-300 hover:text-white transition-colors">
            About
          </a>
          <a href="#contact" className="text-sm font-medium text-slate-300 hover:text-white transition-colors">
            Contact
          </a>
        </nav>

        <div className="flex items-center gap-3">
          <button
            onClick={onLaunch}
            className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#00D9A3] hover:bg-[#33E6BB] text-[#0A0B0F] text-sm font-semibold transition-colors"
          >
            {launchLabel}
          </button>
          <button
            onClick={() => setOpen((v) => !v)}
            className="sm:hidden p-2 rounded-lg text-slate-300 hover:bg-white/5"
            aria-label="Toggle menu"
          >
            {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="sm:hidden px-4 pb-4 flex flex-col gap-3 border-t border-white/10">
          <a href="#how-it-works" onClick={() => setOpen(false)} className="text-sm font-medium text-slate-300 pt-3">
            How It Works
          </a>
          <a href="#about" onClick={() => setOpen(false)} className="text-sm font-medium text-slate-300">
            About
          </a>
          <a href="#contact" onClick={() => setOpen(false)} className="text-sm font-medium text-slate-300">
            Contact
          </a>
          <button
            onClick={() => {
              setOpen(false);
              onLaunch();
            }}
            className="mt-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#00D9A3] text-[#0A0B0F] text-sm font-semibold"
          >
            {launchLabel}
          </button>
        </div>
      )}
    </header>
  );
}

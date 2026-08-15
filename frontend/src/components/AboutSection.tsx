import { FileCode2, Github, ScrollText } from 'lucide-react';
import { EXPLORER_BASE, IS_MAINNET, canMintAsset } from '@/lib/constants';
import { useAssetSymbol } from '@/hooks/useAssetSymbol';

export function AboutSection() {
  const symbol = useAssetSymbol();
  return (
    <section id="about" className="bg-slate-50 py-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-2 gap-12">
        <div>
          <h2 className="text-3xl font-bold text-slate-900 tracking-tight">About Axon</h2>
          <p className="mt-4 text-slate-600 leading-relaxed">
            AI agent platforms today ask you to trust a black box: pay upfront, hope the agent
            actually does the work, and take it on faith when a subscription renews. Axon puts the
            payment relationship on-chain instead — every subscription, every confirmed delivery,
            and every refund is a transaction anyone can inspect.
          </p>
          <p className="mt-4 text-slate-600 leading-relaxed">
            It's the same accountability idea platforms like Virtuals Protocol and Autonolas are
            building for the agent economy at large: agents as transparent, on-chain economic
            actors, not opaque SaaS subscriptions.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h3 className="text-sm font-bold text-slate-900 mb-4">Verify it yourself</h3>
          <div className="space-y-3">
            <TrustRow
              icon={FileCode2}
              title="Open-source contracts"
              body="AxonUSD and AxonMarketplace are plain Solidity — no proxies, no hidden admin backdoors beyond the documented operator/attestor roles."
            />
            <TrustRow
              icon={ScrollText}
              title="Every transaction on-chain"
              body="Registrations, subscriptions, completions, and refunds all emit events you can trace on the block explorer."
              link={{ href: EXPLORER_BASE, label: 'Open block explorer' }}
            />
            <TrustRow
              icon={Github}
              title="Source code"
              body="Repository link goes here once published — check back or ask us directly."
              link={{ href: '#contact', label: 'Ask about the repo' }}
            />
          </div>
          <p className="mt-5 text-xs text-slate-400 leading-relaxed">
            This is a hackathon build on BOT Chain {IS_MAINNET ? 'Mainnet' : 'Testnet'}
            {canMintAsset
              ? `: ${symbol} is a freely-mintable test stablecoin, not real money`
              : `, settling in real bridged ${symbol}`}
            , and any AI answers shown are generated live for demonstration purposes.
          </p>
        </div>
      </div>
    </section>
  );
}

function TrustRow({
  icon: Icon,
  title,
  body,
  link,
}: {
  icon: typeof FileCode2;
  title: string;
  body: string;
  link?: { href: string; label: string };
}) {
  return (
    <div className="flex gap-3">
      <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
        <Icon className="w-4 h-4 text-slate-500" />
      </div>
      <div>
        <p className="text-sm font-semibold text-slate-900">{title}</p>
        <p className="text-xs text-slate-500 mt-0.5">{body}</p>
        {link && (
          <a
            href={link.href}
            target={link.href.startsWith('http') ? '_blank' : undefined}
            rel="noopener noreferrer"
            className="inline-block mt-1 text-xs font-semibold text-[#067A5C] hover:text-[#055c46] transition-colors"
          >
            {link.label} →
          </a>
        )}
      </div>
    </div>
  );
}

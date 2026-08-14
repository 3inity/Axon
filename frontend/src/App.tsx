import { useCallback, useMemo, useState } from 'react';
import { useWallet } from '@/hooks/useWallet';
import { useToasts } from '@/hooks/useToasts';
import type { AgentInfo } from '@/hooks/useAgents';
import { ToastContainer } from '@/components/Toasts';
import { LandingNav } from '@/components/LandingNav';
import { Hero } from '@/components/Hero';
import { HowItWorks } from '@/components/HowItWorks';
import { AboutSection } from '@/components/AboutSection';
import { ContactSection } from '@/components/ContactSection';
import { Footer } from '@/components/Footer';
import { AppHeader, type Tab } from '@/components/AppHeader';
import { Marketplace } from '@/components/Marketplace';
import { AgentPage } from '@/components/AgentPage';
import { RegisterAgentForm } from '@/components/RegisterAgentForm';
import { MyAgentsPanel } from '@/components/MyAgentsPanel';

type View = 'landing' | 'app';

export default function App() {
  const wallet = useWallet();
  const { toasts, push, update, dismiss } = useToasts();

  const [view, setView] = useState<View>('landing');
  const [tab, setTabRaw] = useState<Tab>('marketplace');
  const [selectedAgent, setSelectedAgent] = useState<AgentInfo | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const provider = useMemo(
    () => (wallet.address ? wallet.getProvider() : null),
    [wallet.address, wallet.chainId, wallet.getProvider]
  );

  const triggerRefresh = useCallback(() => setRefreshKey((k) => k + 1), []);

  function setTab(next: Tab) {
    if (next !== 'marketplace') setSelectedAgent(null);
    setTabRaw(next);
  }

  function handleLaunch() {
    setView('app');
    if (!wallet.address) wallet.connect();
  }

  function handleSelectAgent(agent: AgentInfo) {
    setSelectedAgent(agent);
    setTabRaw('marketplace');
  }

  if (view === 'app') {
    return (
      <div className="min-h-screen bg-[#0A0B0F] text-slate-100">
        <AppHeader wallet={wallet} tab={tab} setTab={setTab} onBackToSite={() => setView('landing')} />

        <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="animate-fade-in-up">
            {tab === 'marketplace' && !selectedAgent && (
              <Marketplace onSelect={handleSelectAgent} refreshKey={refreshKey} />
            )}
            {tab === 'marketplace' && selectedAgent && (
              <AgentPage
                agent={selectedAgent}
                provider={provider}
                address={wallet.address}
                isCorrectChain={wallet.isCorrectChain}
                onBack={() => setSelectedAgent(null)}
                onAction={triggerRefresh}
                pushToast={push}
                updateToast={update}
              />
            )}
            {tab === 'register' && (
              <RegisterAgentForm
                provider={provider}
                address={wallet.address}
                isCorrectChain={wallet.isCorrectChain}
                pushToast={push}
                updateToast={update}
                onRegistered={triggerRefresh}
              />
            )}
            {tab === 'mine' && (
              <MyAgentsPanel
                provider={provider}
                address={wallet.address}
                pushToast={push}
                updateToast={update}
                onSelect={handleSelectAgent}
              />
            )}
          </div>
        </main>

        <ToastContainer toasts={toasts} dismiss={dismiss} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      <LandingNav onLaunch={handleLaunch} launchLabel="Launch App" />
      <Hero onLaunch={handleLaunch} launchLabel="Launch App" />
      <HowItWorks />
      <AboutSection />
      <ContactSection />
      <Footer />

      <ToastContainer toasts={toasts} dismiss={dismiss} />
    </div>
  );
}

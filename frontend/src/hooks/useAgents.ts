import { useCallback, useEffect, useState } from 'react';
import { getReadProvider } from './useWallet';
import { getMarketplace } from '@/lib/contracts';
import { MARKETPLACE_ADDRESS, contractsConfigured } from '@/lib/constants';

export type AgentInfo = {
  id: number;
  operator: string;
  attestor: string;
  name: string;
  metadataURI: string;
  pricePerPeriod: bigint;
  periodDuration: bigint;
  subscriberCount: bigint;
  completedPeriods: bigint;
  totalRevenue: bigint;
  active: boolean;
};

/// Reads every registered agent directly from the AxonMarketplace contract
/// (agentCount + getAgent(i) for each id) — there's no off-chain directory
/// to keep in sync, the contract itself is the full agent list.
export function useAgents(refreshKey = 0) {
  const [agents, setAgents] = useState<AgentInfo[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!contractsConfigured) {
      setAgents([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const provider = getReadProvider();
      const market = getMarketplace(provider, MARKETPLACE_ADDRESS as string);
      const count = Number(await market.agentCount());
      const ids = Array.from({ length: count }, (_, i) => i);
      const results = await Promise.all(ids.map((id) => market.getAgent(id)));
      const parsed: AgentInfo[] = results.map((a: any, i: number) => ({
        id: i,
        operator: a.operator,
        attestor: a.attestor,
        name: a.name,
        metadataURI: a.metadataURI,
        pricePerPeriod: a.pricePerPeriod,
        periodDuration: a.periodDuration,
        subscriberCount: a.subscriberCount,
        completedPeriods: a.completedPeriods,
        totalRevenue: a.totalRevenue,
        active: a.active,
      }));
      setAgents(parsed.reverse()); // newest listings first
    } catch {
      setAgents([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  return { agents, loading, reload: load };
}

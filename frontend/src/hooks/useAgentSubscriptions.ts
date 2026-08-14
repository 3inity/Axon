import { useCallback, useEffect, useState } from 'react';
import { getReadProvider } from './useWallet';
import { getMarketplace } from '@/lib/contracts';
import { MARKETPLACE_ADDRESS, contractsConfigured, SUB_STATUS } from '@/lib/constants';

export type SubscriptionInfo = {
  id: number;
  agentId: number;
  subscriber: string;
  amount: bigint;
  purchasedAt: bigint;
  deadline: bigint;
  status: (typeof SUB_STATUS)[number];
};

/// All subscriptions ever bought for one agent, read straight from the
/// contract's Subscribed events (then getSubscription for current status —
/// events don't update after emission, so status has to come from a live
/// read). Used both for "your subscriptions to this agent" (filtered by
/// subscriber client-side) and for the attestor's confirm-delivery queue
/// (unfiltered).
export function useAgentSubscriptions(agentId: number | null, refreshKey = 0) {
  const [subscriptions, setSubscriptions] = useState<SubscriptionInfo[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!contractsConfigured || agentId === null) {
      setSubscriptions([]);
      return;
    }
    setLoading(true);
    try {
      const provider = getReadProvider();
      const market = getMarketplace(provider, MARKETPLACE_ADDRESS as string);
      const filter = market.filters.Subscribed(undefined, agentId);
      const events = await market.queryFilter(filter, 0, 'latest');
      const ids = events.map((e: any) => Number(e.args.subscriptionId));
      const results = await Promise.all(ids.map((id) => market.getSubscription(id)));
      const parsed: SubscriptionInfo[] = results
        .map((s: any, i: number) => ({
          id: ids[i],
          agentId: Number(s.agentId),
          subscriber: s.subscriber,
          amount: s.amount,
          purchasedAt: s.purchasedAt,
          deadline: s.deadline,
          status: SUB_STATUS[Number(s.status)],
        }))
        .sort((a, b) => b.id - a.id);
      setSubscriptions(parsed);
    } catch {
      setSubscriptions([]);
    } finally {
      setLoading(false);
    }
  }, [agentId]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  return { subscriptions, loading, reload: load };
}

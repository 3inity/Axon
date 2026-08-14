import { useCallback, useEffect, useState } from 'react';
import { getReadProvider } from './useWallet';
import { getAsset } from '@/lib/contracts';

export function useAssetInfo(
  assetAddress: string | undefined,
  owner: string | null,
  spender: string | undefined,
  refreshKey = 0
) {
  const [balance, setBalance] = useState(0n);
  const [allowance, setAllowance] = useState(0n);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!assetAddress || !owner || !spender) {
      setBalance(0n);
      setAllowance(0n);
      return;
    }
    setLoading(true);
    try {
      const provider = getReadProvider();
      const asset = getAsset(provider, assetAddress);
      const [bal, allow] = await Promise.all([asset.balanceOf(owner), asset.allowance(owner, spender)]);
      setBalance(bal);
      setAllowance(allow);
    } catch {
      setBalance(0n);
      setAllowance(0n);
    } finally {
      setLoading(false);
    }
  }, [assetAddress, owner, spender]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  return { balance, allowance, loading, reload: load };
}

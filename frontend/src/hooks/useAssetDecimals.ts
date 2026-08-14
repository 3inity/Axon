import { useEffect, useState } from 'react';
import { getReadProvider } from './useWallet';
import { getAsset } from '@/lib/contracts';
import { ASSET_ADDRESS } from '@/lib/constants';

// The marketplace has a single global settlement asset (unlike Botfolio's
// per-pool or Meridian's per-product tokens), so its decimals only need to
// be read once per page load — cached at module scope rather than
// re-fetched by every component that displays an amount.
let cached: number | null = null;

export function useAssetDecimals() {
  const [decimals, setDecimals] = useState(cached ?? 18);

  useEffect(() => {
    if (cached !== null || !ASSET_ADDRESS) return;
    let cancelled = false;
    (async () => {
      try {
        const provider = getReadProvider();
        const asset = getAsset(provider, ASSET_ADDRESS);
        const d = Number(await asset.decimals());
        cached = d;
        if (!cancelled) setDecimals(d);
      } catch {
        // leave the 18 default on failure
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return decimals;
}

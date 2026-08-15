import { useEffect, useState } from 'react';
import { getReadProvider } from './useWallet';
import { getAsset } from '@/lib/contracts';
import { ASSET_ADDRESS, KNOWN_TOKEN_SYMBOLS } from '@/lib/constants';

// Mirrors useAssetDecimals: the marketplace has a single global settlement
// asset, so its symbol only needs to be read once per page load — cached
// at module scope. Checks the known-address lookup first (real USDT can
// misbehave on a live symbol() call) before falling back to a live call,
// then finally to a generic default if both are unavailable.
let cached: string | null = null;

export function useAssetSymbol() {
  const [symbol, setSymbol] = useState(cached ?? 'aUSD');

  useEffect(() => {
    if (cached !== null || !ASSET_ADDRESS) return;
    const known = KNOWN_TOKEN_SYMBOLS[ASSET_ADDRESS.toLowerCase()];
    if (known) {
      cached = known;
      setSymbol(known);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const provider = getReadProvider();
        const asset = getAsset(provider, ASSET_ADDRESS!);
        const s = await asset.symbol();
        cached = s;
        if (!cancelled) setSymbol(s);
      } catch {
        // leave the 'aUSD' default on failure
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return symbol;
}

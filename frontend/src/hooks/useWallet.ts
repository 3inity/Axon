import { useCallback, useEffect, useState } from 'react';
import { BrowserProvider, JsonRpcProvider } from 'ethers';
import { CHAIN, CHAIN_ID_DEC } from '@/lib/constants';

export type WalletState = {
  address: string | null;
  chainId: number | null;
  isCorrectChain: boolean;
  connecting: boolean;
  error: string | null;
};

export function useWallet() {
  const [address, setAddress] = useState<string | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ethereum = (window as any).ethereum;

  const refreshChain = useCallback(async () => {
    if (!ethereum) return;
    try {
      const hex = await ethereum.request({ method: 'eth_chainId' });
      setChainId(parseInt(hex, 16));
    } catch {
      /* ignore */
    }
  }, [ethereum]);

  const connect = useCallback(async () => {
    if (!ethereum) {
      setError('No browser wallet found. Please install MetaMask, Rabby, or a similar wallet extension.');
      return;
    }
    setConnecting(true);
    setError(null);
    try {
      const accounts: string[] = await ethereum.request({ method: 'eth_requestAccounts' });
      setAddress(accounts[0] ?? null);
      await refreshChain();
    } catch (e: any) {
      setError(e?.message ?? 'Failed to connect wallet.');
    } finally {
      setConnecting(false);
    }
  }, [ethereum, refreshChain]);

  const switchChain = useCallback(async () => {
    if (!ethereum) return;
    setError(null);
    try {
      await ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: CHAIN.chainId }],
      });
    } catch (switchError: any) {
      if (switchError?.code === 4902 || switchError?.code === -32603) {
        try {
          await ethereum.request({ method: 'wallet_addEthereumChain', params: [CHAIN] });
        } catch (addErr: any) {
          setError(addErr?.message ?? 'Failed to add BOT Chain network.');
        }
      } else {
        setError(switchError?.message ?? 'Failed to switch network.');
      }
    }
  }, [ethereum]);

  const disconnect = useCallback(async () => {
    if (ethereum?.request) {
      try {
        await ethereum.request({ method: 'wallet_revokePermissions', params: [{ eth_accounts: {} }] });
      } catch {
        /* not supported by this wallet — fall through and clear local state anyway */
      }
    }
    setAddress(null);
  }, [ethereum]);

  useEffect(() => {
    if (!ethereum) return;

    const handleAccounts = (accounts: string[]) => setAddress(accounts[0] ?? null);
    const handleChain = (hex: string) => setChainId(parseInt(hex, 16));

    ethereum.on('accountsChanged', handleAccounts);
    ethereum.on('chainChanged', handleChain);

    ethereum
      .request({ method: 'eth_accounts' })
      .then((accounts: string[]) => {
        if (accounts.length > 0) {
          setAddress(accounts[0]);
          refreshChain();
        }
      })
      .catch(() => {});

    return () => {
      ethereum.removeListener('accountsChanged', handleAccounts);
      ethereum.removeListener('chainChanged', handleChain);
    };
  }, [ethereum, refreshChain]);

  const isCorrectChain = chainId === CHAIN_ID_DEC;

  const getProvider = useCallback((): BrowserProvider | null => {
    if (!ethereum) return null;
    return new BrowserProvider(ethereum);
  }, [ethereum]);

  return {
    address,
    chainId,
    isCorrectChain,
    connecting,
    error,
    connect,
    switchChain,
    disconnect,
    getProvider,
  };
}

/// A read-only provider so the agent list can render for anyone, wallet or
/// not.
let sharedReadProvider: JsonRpcProvider | null = null;
export function getReadProvider(): JsonRpcProvider {
  if (!sharedReadProvider) {
    sharedReadProvider = new JsonRpcProvider(CHAIN.rpcUrls[0], CHAIN_ID_DEC);
  }
  return sharedReadProvider;
}

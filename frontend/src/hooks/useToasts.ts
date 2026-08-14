import { useCallback, useState } from 'react';
import { EXPLORER_BASE } from '@/lib/constants';

export type TxStatus = 'pending' | 'success' | 'error';
export type Toast = {
  id: number;
  status: TxStatus;
  title: string;
  message?: string;
  txHash?: string;
};

let nextId = 1;

export function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((t) => t.filter((x) => x.id !== id));
  }, []);

  const push = useCallback((t: Omit<Toast, 'id'>) => {
    const id = nextId++;
    setToasts((prev) => [...prev, { ...t, id }]);
    if (t.status === 'success' || t.status === 'error') {
      setTimeout(() => {
        setToasts((prev) => prev.filter((x) => x.id !== id));
      }, 8000);
    }
    return id;
  }, []);

  const update = useCallback((id: number, patch: Partial<Toast>) => {
    setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  }, []);

  return { toasts, push, update, dismiss };
}

export function txLink(hash?: string): string | null {
  if (!hash) return null;
  return `${EXPLORER_BASE}/tx/${hash}`;
}

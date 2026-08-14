import { useEffect, useState } from 'react';
import { CheckCircle2, XCircle, Loader2, X, ExternalLink } from 'lucide-react';
import type { Toast } from '@/hooks/useToasts';
import { txLink } from '@/hooks/useToasts';

export function ToastContainer({ toasts, dismiss }: { toasts: Toast[]; dismiss: (id: number) => void }) {
  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-3 w-[380px] max-w-[calc(100vw-3rem)]">
      {toasts.map((t) => (
        <ToastCard key={t.id} toast={t} dismiss={dismiss} />
      ))}
    </div>
  );
}

function ToastCard({ toast, dismiss }: { toast: Toast; dismiss: (id: number) => void }) {
  const [progress, setProgress] = useState(100);

  useEffect(() => {
    if (toast.status === 'pending') return;
    const duration = 8000;
    const start = Date.now();
    const interval = setInterval(() => {
      const elapsed = Date.now() - start;
      setProgress(Math.max(0, 100 - (elapsed / duration) * 100));
      if (elapsed >= duration) clearInterval(interval);
    }, 50);
    return () => clearInterval(interval);
  }, [toast.status]);

  const icon =
    toast.status === 'pending' ? (
      <Loader2 className="w-5 h-5 text-amber-500 animate-spin shrink-0" />
    ) : toast.status === 'success' ? (
      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
    ) : (
      <XCircle className="w-5 h-5 text-rose-500 shrink-0" />
    );

  const border =
    toast.status === 'pending'
      ? 'border-amber-200'
      : toast.status === 'success'
        ? 'border-emerald-200'
        : 'border-rose-200';

  return (
    <div
      className={`relative overflow-hidden rounded-xl border ${border} bg-white/95 backdrop-blur-xl shadow-xl shadow-slate-900/10 px-4 py-3.5 transition-all duration-300`}
    >
      <div className="flex items-start gap-3">
        {icon}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-slate-900">{toast.title}</p>
          {toast.message && <p className="text-xs text-slate-500 mt-0.5 break-words">{toast.message}</p>}
          {toast.txHash && txLink(toast.txHash) && (
            <a
              href={txLink(toast.txHash)!}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-[#067A5C] hover:text-[#055c46] mt-1.5 transition-colors"
            >
              View on Explorer <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
        <button onClick={() => dismiss(toast.id)} className="text-slate-400 hover:text-slate-600 transition-colors shrink-0">
          <X className="w-4 h-4" />
        </button>
      </div>
      {toast.status !== 'pending' && (
        <div
          className="absolute bottom-0 left-0 h-0.5 transition-all duration-75"
          style={{
            width: `${progress}%`,
            backgroundColor: toast.status === 'success' ? '#10b981' : toast.status === 'error' ? '#f43f5e' : '#f59e0b',
          }}
        />
      )}
    </div>
  );
}

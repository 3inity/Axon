import { formatEther, parseEther } from 'ethers';

export function shortAddr(addr?: string | null): string {
  if (!addr) return '';
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

export function fmtUSD(wei: bigint, maxFrac = 2): string {
  const s = formatEther(wei);
  const [whole, frac] = s.split('.');
  const withCommas = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  if (!frac) return withCommas;
  return `${withCommas}.${frac.slice(0, maxFrac).padEnd(maxFrac, '0')}`;
}

export function fmtPct(bps: number, digits = 2): string {
  return `${(bps / 100).toFixed(digits)}%`;
}

export function toWei(input: string): bigint {
  return parseEther(input || '0');
}

export function fmtDate(epochSeconds: bigint | number): string {
  const n = typeof epochSeconds === 'bigint' ? Number(epochSeconds) : epochSeconds;
  if (!n) return '—';
  return new Date(n * 1000).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function timeSince(epochSeconds: bigint | number): string {
  const n = typeof epochSeconds === 'bigint' ? Number(epochSeconds) : epochSeconds;
  if (!n) return 'never';
  const diffMs = Date.now() - n * 1000;
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

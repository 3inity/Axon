import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabaseConfigured = Boolean(url && anonKey);

export const supabase = supabaseConfigured ? createClient(url as string, anonKey as string) : null;

/// One logged Q&A with an agent — the transparency trail that proves an
/// agent actually did something, not just collected a subscription fee.
/// `agent_id`/`subscription_id` are the on-chain uint256 ids (stored as
/// text since Postgres numeric/bigint can't safely hold a full uint256,
/// though in practice these ids stay small).
export type AgentInteraction = {
  id: string;
  agent_id: string;
  subscription_id: string | null;
  wallet_address: string;
  question: string;
  answer: string;
  created_at: string;
};

export async function fetchAgentInteractions(agentId: string | number): Promise<AgentInteraction[]> {
  if (!supabase) return [];
  const { data } = await supabase
    .from('agent_interactions')
    .select('*')
    .eq('agent_id', String(agentId))
    .order('created_at', { ascending: false })
    .limit(50);
  return (data as AgentInteraction[]) ?? [];
}

export async function logAgentInteraction(row: {
  agent_id: string | number;
  subscription_id: string | number | null;
  wallet_address: string;
  question: string;
  answer: string;
}): Promise<void> {
  if (!supabase) return;
  await supabase.from('agent_interactions').insert({
    agent_id: String(row.agent_id),
    subscription_id: row.subscription_id === null ? null : String(row.subscription_id),
    wallet_address: row.wallet_address.toLowerCase(),
    question: row.question,
    answer: row.answer,
  });
}

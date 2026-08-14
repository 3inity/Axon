-- Axon: the AI-interaction transparency log.
--
-- Everything about agents themselves (name, price, operator, attestor,
-- subscriber counts, completion counts) already lives on-chain in the
-- AxonMarketplace contract — there's no separate "agents" directory table
-- here the way Meridian needs one for its independently-deployed vaults.
-- The one thing that genuinely needs off-chain storage is the record of
-- real AI question/answer exchanges, since that's not something a smart
-- contract can hold cheaply.
--
-- Safe to run in the SAME Supabase project you already use for
-- Botfolio/Meridian — this only adds one new table and doesn't touch
-- anything else.
--
-- After running this, also deploy the shared AI edge function once (see
-- supabase/functions/ai-respond/index.ts for exact commands) and set its
-- two secrets: ANTHROPIC_API_KEY and ANTHROPIC_MODEL.

create table if not exists agent_interactions (
  id              uuid primary key default gen_random_uuid(),
  agent_id        text not null,
  subscription_id text,
  wallet_address  text not null,
  question        text not null,
  answer          text not null,
  created_at      timestamptz not null default now()
);

alter table agent_interactions enable row level security;

-- Axon has no accounts/whitelist system — it's fully permissionless
-- on-chain (anyone with a wallet can subscribe), so the interaction log
-- is public read/insert too. This is a demo transparency log, not a
-- private inbox.
drop policy if exists "agent_interactions_public_read" on agent_interactions;
create policy "agent_interactions_public_read" on agent_interactions
  for select using (true);

drop policy if exists "agent_interactions_public_insert" on agent_interactions;
create policy "agent_interactions_public_insert" on agent_interactions
  for insert with check (
    length(question) > 0 and length(question) <= 2000
    and length(answer) > 0 and length(answer) <= 8000
  );

grant usage on schema public to anon, authenticated;
grant select, insert on table agent_interactions to anon, authenticated;

create index if not exists agent_interactions_agent_id_idx on agent_interactions (agent_id, created_at desc);

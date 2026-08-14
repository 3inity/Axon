import { supabase, supabaseConfigured } from '@/lib/supabase';

/// Calls the shared `ai-respond` Supabase Edge Function — the same
/// function any project (Axon now, others later) reuses for a real AI
/// call, instead of every project wiring up its own AI integration. See
/// supabase/functions/ai-respond/index.ts for the function itself and
/// deploy instructions.
export async function askAI(prompt: string, system?: string): Promise<string> {
  if (!supabaseConfigured || !supabase) {
    throw new Error('AI backend is not configured yet — connect Supabase first (see README).');
  }
  const { data, error } = await supabase.functions.invoke('ai-respond', {
    body: { prompt, system },
  });
  if (error) {
    // supabase-js's default error.message is a generic "Edge Function
    // returned a non-2xx status code" — the actual reason is in the
    // response body, reachable via error.context (a Response object) on
    // FunctionsHttpError. Try to pull that out so failures are debuggable
    // in the UI instead of just in server-side logs.
    let message = error.message || 'AI request failed.';
    const context = (error as { context?: Response }).context;
    if (context && typeof context.json === 'function') {
      try {
        const body = await context.json();
        if (body?.error) message = body.error;
      } catch {
        // context wasn't JSON — fall back to the generic message above.
      }
    }
    throw new Error(message);
  }
  if (data?.error) throw new Error(data.error as string);
  return (data?.answer as string) ?? '';
}

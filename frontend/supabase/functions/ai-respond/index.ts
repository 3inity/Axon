// Shared, reusable AI-calling edge function.
//
// This is deliberately generic and not Axon-specific: any project (Axon
// today, Veris or a future project later) that wants a real, live AI
// answer just calls this same function with a different `system` prompt —
// nobody has to write a new AI integration or stand up a new server per
// project. Deploy it once to your Supabase project, set the secret once,
// and every frontend pointed at that project can use it.
//
// Why this exists as a server-side function instead of calling the model
// provider directly from the browser: an API key placed in frontend code
// (even in a Vite .env) ships inside the JS bundle anyone can view. Keeping
// the call here means the key lives only as a Supabase secret, never in
// anything public.
//
// Currently wired to the Gemini API (free tier, no card required) — swap
// to Claude later (e.g. once submission is accepted) by uncommenting the
// ANTHROPIC block below and commenting out the GEMINI block; the external
// contract (`{system?, prompt, maxTokens?} -> {answer}`) never changes, so
// no caller anywhere needs to be touched.
//
// Deploy (from the folder containing supabase/):
//   supabase functions deploy ai-respond
//   supabase secrets set GEMINI_API_KEY=AQ...your-key
//   supabase secrets set GEMINI_MODEL=gemini-3.6-flash   (2.5-series models are retired for new keys)
//
// Call from any frontend using the JS client already pointed at this
// Supabase project:
//   const { data, error } = await supabase.functions.invoke('ai-respond', {
//     body: { system: '...', prompt: '...' },
//   });
//   // data.answer is the model's reply

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS_HEADERS });

  // --- GEMINI (active) ---
  const apiKey = Deno.env.get("GEMINI_API_KEY");
  const model = Deno.env.get("GEMINI_MODEL") || "gemini-3.6-flash";
  if (!apiKey) {
    return json(
      {
        error:
          "AI is not configured on the server yet — set the GEMINI_API_KEY secret on this Supabase project.",
      },
      500
    );
  }

  let body: { system?: string; prompt?: string; maxTokens?: number };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Request body must be JSON." }, 400);
  }

  const { system, prompt, maxTokens } = body;
  if (!prompt || typeof prompt !== "string") {
    return json({ error: "Missing 'prompt' string in request body." }, 400);
  }

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const headers = { "content-type": "application/json", "x-goog-api-key": apiKey };
    const baseGenerationConfig = { maxOutputTokens: typeof maxTokens === "number" ? maxTokens : 600 };

    // 2.5+ "flash" models think by default and can silently spend the whole
    // maxOutputTokens budget on invisible reasoning tokens, leaving nothing
    // left for the actual answer text — that's exactly what an empty
    // response with no error usually means. Try with thinking disabled
    // first; not every model version accepts that field (some reject it
    // with a 400), so fall back to a plain request without it.
    let res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
        generationConfig: { ...baseGenerationConfig, thinkingConfig: { thinkingBudget: 0 } },
      }),
    });
    if (res.status === 400) {
      const rejectionText = await res.text();
      console.warn("ai-respond: Gemini rejected thinkingConfig, retrying without it:", rejectionText);
      res = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
          generationConfig: baseGenerationConfig,
        }),
      });
    }

    if (!res.ok) {
      const text = await res.text();
      console.error(`Gemini API error (${res.status}):`, text);
      return json({ error: `Gemini API error (${res.status}): ${text}` }, 502);
    }

    const data = await res.json();
    const answer = (data.candidates?.[0]?.content?.parts ?? [])
      .map((part: { text?: string }) => part.text ?? "")
      .join("")
      .trim();

    if (!answer) {
      const finishReason = data.candidates?.[0]?.finishReason ?? "unknown";
      console.error("ai-respond: empty answer from Gemini, finishReason:", finishReason, JSON.stringify(data).slice(0, 500));
      return json({ answer: `(empty response — finishReason: ${finishReason})` });
    }

    return json({ answer });
  } catch (e) {
    console.error("ai-respond threw:", e);
    return json({ error: String((e as Error)?.message ?? e) }, 500);
  }

  // --- ANTHROPIC (swap back in later — uncomment this block and comment
  // out the GEMINI block above; also switch the secret names back to
  // ANTHROPIC_API_KEY / ANTHROPIC_MODEL) ---
  //
  // const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  // const model = Deno.env.get("ANTHROPIC_MODEL");
  // if (!apiKey || !model) {
  //   return json({ error: "Set ANTHROPIC_API_KEY and ANTHROPIC_MODEL secrets." }, 500);
  // }
  // ... (body parsing identical to above) ...
  // const res = await fetch("https://api.anthropic.com/v1/messages", {
  //   method: "POST",
  //   headers: {
  //     "content-type": "application/json",
  //     "x-api-key": apiKey,
  //     "anthropic-version": "2023-06-01",
  //   },
  //   body: JSON.stringify({
  //     model,
  //     max_tokens: typeof maxTokens === "number" ? maxTokens : 600,
  //     ...(system ? { system } : {}),
  //     messages: [{ role: "user", content: prompt }],
  //   }),
  // });
  // const data = await res.json();
  // const answer = (data.content ?? []).map((b: { text?: string }) => b.text ?? "").join("").trim();
  // return json({ answer });
});

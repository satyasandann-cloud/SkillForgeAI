const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, X-Client-Info, Apikey",
};
const base = "https://generativelanguage.googleapis.com/v1beta";
let cached = "";
type Message = { role: "user" | "assistant"; content: string };
type Model = { name: string; supportedGenerationMethods: string[] };

Deno.serve(async (req) => {
  const fail = (status: number, error: string) =>
    Response.json({ error }, { status, headers: cors });
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return fail(405, "POST required");
  const authorization = req.headers.get("Authorization");
  if (!authorization) return fail(401, "Sign in first");
  try {
    const auth = await fetch(Deno.env.get("SUPABASE_URL") + "/auth/v1/user", {
      headers: { authorization, apikey: Deno.env.get("SUPABASE_ANON_KEY")! },
      signal: AbortSignal.timeout(6000),
    });
    if (!auth.ok || !(await auth.json()).id) return fail(401, "Sign in first");
    const { messages } = await req.json().catch(() => ({}));
    if (
      !Array.isArray(messages) ||
      !messages.length ||
      messages.length > 12 ||
      messages.some(
        (m: Message) =>
          !m ||
          !["user", "assistant"].includes(m.role) ||
          typeof m.content !== "string" ||
          !m.content.trim() ||
          m.content.length > 6000,
      ) ||
      messages.at(-1).role !== "user"
    )
      return fail(400, "Invalid messages");
    const key = Deno.env.get("GEMINI_API_KEY");
    if (!key) return fail(503, "Coach unavailable");
    const headers = {
      "x-goog-api-key": key,
      "Content-Type": "application/json",
    };
    const body = JSON.stringify({
      contents: messages.map((m: Message) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      })),
      systemInstruction: {
        parts: [
          {
            text: "You coach students preparing for interviews and placements. Give concise, practical career guidance in plain text, with concrete tasks, examples and a way to measure progress. Never claim access to user records. For a requested JSON roadmap respond with only the requested JSON.",
          },
        ],
      },
      generationConfig: { temperature: 0.45, maxOutputTokens: 3000 },
    });
    const tried = new Set<string>();
    for (let attempt = 0; attempt < 3; attempt++) {
      if (!cached) {
        const catalog = await fetch(base + "/models?pageSize=1000", {
          headers,
          signal: AbortSignal.timeout(8000),
        });
        if (!catalog.ok) return fail(503, "Model discovery unavailable");
        const models: Model[] = (await catalog.json()).models || [];
        cached = models
          .filter(
            (m) =>
              /^models\/gemini-\d+(?:\.\d+)?-flash(?:-lite)?$/.test(m.name) &&
              m.supportedGenerationMethods?.includes("generateContent"),
          )
          .map((m) => m.name)
          .filter(name => !tried.has(name))
          .sort((a,b) => Number(b.endsWith("-lite")) - Number(a.endsWith("-lite")) ||
            b.localeCompare(a,"en",{numeric:true}))[0];
        if (!cached) return fail(503, "No supported Flash model");
      }
      const model = cached;
      const response = await fetch(base + "/" + model + ":generateContent", {
        method: "POST",
        headers,
        body,
        signal: AbortSignal.timeout(12000),
      }).catch(() => null);
      if (!response || [404, 500, 502, 503, 504].includes(response.status)) {
        tried.add(model);
        cached = "";
        continue;
      }
      if (!response.ok)
        return fail(
          response.status === 429 ? 429 : 502,
          "Coach provider returned " + response.status,
        );
      const parts =
        (await response.json()).candidates?.[0]?.content?.parts || [];
      const answer = parts
        .filter((p: { thought?: boolean }) => !p.thought)
        .map((p: { text: string }) => p.text)
        .join("")
        .trim();
      if (answer)
        return new Response(answer, {
          headers: { ...cors, "Content-Type": "text/plain; charset=utf-8" },
        });
      break;
    }
    return fail(502, "Try rephrasing your question");
  } catch {
    return fail(503, "Please retry later");
  }
});

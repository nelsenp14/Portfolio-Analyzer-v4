const ipCalls = new Map();
let globalCalls = 0;
let resetDay = new Date().toDateString();
export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const today = new Date().toDateString();
  if (today !== resetDay) { ipCalls.clear(); globalCalls = 0; resetDay = today; }
  const ip = req.headers["x-forwarded-for"]?.split(",")[0] || "unknown";
  const count = ipCalls.get(ip) || 0;
  if (globalCalls >= 500) return res.status(429).json({ error: "Daily limit reached.", remaining: 0 });
  if (count >= 10) return res.status(429).json({ error: "You've used your 10 free calls today.", remaining: 0 });
  ipCalls.set(ip, count + 1); globalCalls++;
  try {
    const { messages, system, mode } = req.body;
    const body = { model: "claude-sonnet-4-20250514", max_tokens: mode === "search" ? 1000 : 2048, messages };
    if (system) body.system = system;
    if (mode === "search") body.tools = [{ type: "web_search_20250305", name: "web_search" }];
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify(body),
    });
    const data = await r.json();
    if (!r.ok) return res.status(r.status).json({ error: data.error?.message || "API error" });
    res.json({ content: data.content, remaining: 10 - count - 1 });
  } catch (e) { res.status(500).json({ error: e.message }); }
}

// Golosa · Cloud Function: interpreta la intención de búsqueda con IA.
// La IA SOLO devuelve palabras relacionadas; los productos, precios y existencias
// los consulta la app en Firebase. Así no puede inventar nada.
// Despliegue:  firebase functions:secrets:set ANTHROPIC_API_KEY  &&  firebase deploy --only functions
const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const admin = require("firebase-admin");
admin.initializeApp();
const KEY = defineSecret("ANTHROPIC_API_KEY");
const PER_IP_HOUR = 60, GLOBAL_DAY = 3000; // control de consumo y costos

async function underLimit(ip) {
  const db = admin.firestore(), now = new Date();
  const h = now.toISOString().slice(0, 13), d = now.toISOString().slice(0, 10);
  const a = db.doc(`aiUsage/ip_${ip.replace(/[^\w]/g, "_")}_${h}`), b = db.doc(`aiUsage/day_${d}`);
  return db.runTransaction(async (t) => {
    const [x, y] = await Promise.all([t.get(a), t.get(b)]);
    const cx = (x.data() || {}).n || 0, cy = (y.data() || {}).n || 0;
    if (cx >= PER_IP_HOUR || cy >= GLOBAL_DAY) return false;
    t.set(a, { n: cx + 1 }); t.set(b, { n: cy + 1 });
    return true;
  });
}

exports.aiSearchIntent = onRequest({ secrets: [KEY], cors: true, region: "us-central1", maxInstances: 5 }, async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST" });
  const q = String((req.body || {}).q || "").trim().slice(0, 120);
  if (q.length < 2) return res.json({ terms: [] });
  try {
    const ip = (req.headers["x-forwarded-for"] || req.ip || "x").toString().split(",")[0].trim();
    if (!(await underLimit(ip))) return res.status(429).json({ terms: [] });
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": KEY.value(), "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: "claude-haiku-5-5", max_tokens: 120,
        system: "Eres el buscador de Golosa, app de compras, comida y entregas en Honduras. El usuario escribe una búsqueda informal (sinónimos, errores, expresiones naturales). Responde SOLO JSON: {\"terms\":[hasta 8 palabras sueltas en español que nombren productos o categorías que el usuario podría querer, incluyendo la palabra corregida]}. No inventes marcas ni precios.",
        messages: [{ role: "user", content: q }],
      }),
    });
    const j = await r.json();
    const txt = ((j.content || [])[0] || {}).text || "{}";
    const parsed = JSON.parse(txt.slice(txt.indexOf("{"), txt.lastIndexOf("}") + 1));
    const terms = (parsed.terms || []).map((t) => String(t).slice(0, 30)).filter(Boolean).slice(0, 8);
    res.json({ terms });
  } catch (e) { res.json({ terms: [] }); }
});

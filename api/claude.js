// Vercel Serverless Function — proxy מאובטח ל-Anthropic API.
// המפתח נשמר כמשתנה סביבה בשרת ולעולם לא נחשף לדפדפן.

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "ANTHROPIC_API_KEY לא מוגדר בהגדרות הפרויקט ב-Vercel" });
  }
  try {
    const { messages, max_tokens } = req.body || {};
    const upstream = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-5-5",
        max_tokens: Math.min(max_tokens || 3000, 8192),
        messages,
      }),
    });
    const data = await upstream.json();
    return res.status(upstream.status).json(data);
  } catch (e) {
    return res.status(500).json({ error: String(e) });
  }
}

// הגדלת גבול גוף הבקשה — תמונות base64 יכולות להיות כבדות
export const config = {
  api: { bodyParser: { sizeLimit: "10mb" } },
};

import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI();

async function runGroundedJson(prompt) {
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }],
      temperature: 0.1,
    },
  });

  const clean = response.text.replace(/```json|```/g, "").trim();
  const parsed = JSON.parse(clean);

  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const groundedUrls = chunks.map((c) => c.web?.uri).filter(Boolean);
  parsed.sources = Array.from(new Set([...(parsed.sources || []), ...groundedUrls]));

  return parsed;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { zoningPrompt, obcPrompt } = req.body || {};
  if (!zoningPrompt) {
    return res.status(400).json({ error: "Missing zoning prompt." });
  }

  try {
    const zoning = await runGroundedJson(zoningPrompt);
    let obc = null;
    if (obcPrompt) {
      try {
        obc = await runGroundedJson(obcPrompt);
      } catch (e) {}
    }
    return res.status(200).json({ zoning, obc });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Search failed" });
  }
}

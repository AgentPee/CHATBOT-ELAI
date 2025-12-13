import express from "express";
import OpenAI from "openai";

const router = express.Router();

router.post("/", async (req, res) => {
  try {
    const userMessage = req.body.message;

    // Validate API key presence for OpenAI
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      console.error("OPENAI_API_KEY is not set in environment");
      return res.status(500).json({ reply: "Server misconfigured: missing OPENAI_API_KEY. Add it to .env and restart the server." });
    }

    // Initialize OpenAI client
    const client = new OpenAI({ apiKey });

    // Try preferred models in order. Adjust this list to the model you have access to.
    let modelName;
    const preferred = ["gpt-4o-mini", "gpt-4o", "gpt-4", "gpt-3.5-turbo"];

    // System prompt: makes AI behave like a motor rental assistant
    const systemPrompt = `
      You are OntheGo, a friendly and helpful motor rental assistant. 
      You answer questions about motorcycles, rental costs, booking steps, and rental rules.
      - Recommend the best motor based on user needs (city, long trips, style).
      - Calculate total rental costs.
      - Explain rules in a clear, polite, and friendly way.
      - Never give answers unrelated to motor rentals.
      - Be concise but professional.
    `;

    // Combine system prompt with user message (we'll use messages for Chat Completions)
    const messages = [
      { role: "system", content: systemPrompt },
      { role: "user", content: userMessage }
    ];

    // Try models in order using the Chat Completions API
    let completion, lastError;
    for (const m of preferred) {
      try {
        modelName = m;
        completion = await client.chat.completions.create({
          model: modelName,
          messages,
        });
        break; // success
      } catch (err) {
        lastError = err;
        console.warn(`Model ${m} failed:`, err?.message || err);
      }
    }

    if (!completion) {
      console.error('AI API error:', lastError?.message || lastError);
      return res.status(500).json({ reply: 'AI model not available or API key lacks access to preferred models. Check OPENAI_API_KEY and model availability.' });
    }

    // Extract AI reply safely from completion
    const aiText = completion?.choices?.[0]?.message?.content || completion?.choices?.[0]?.message || "Sorry, I cannot respond right now.";
    res.json({ reply: aiText });

  } catch (error) {
    // Provide clearer, actionable error logs without leaking secrets
    console.error("AI API error:", error?.message || error);
    const userMessage = (error && error.message && error.message.includes("API key not valid"))
      ? "AI API error: API key invalid. Check your GEMINI_API_KEY and that the Generative Language API is enabled in Google Cloud."
      : "AI failed to respond";
    res.status(500).json({ reply: userMessage });
  }
});

export default router;
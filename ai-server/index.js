export default {
  async fetch(request, env) {
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Content-Type": "application/json"
    };

    const json = (data, status = 200) =>
      new Response(JSON.stringify(data), {
        status,
        headers: cors
      });

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: cors });
    }

    if (request.method === "GET") {
      return json({
        success: true,
        app: "ROYAL INDIA AI",
        status: "Gemini Ready"
      });
    }

    if (request.method !== "POST") {
      return json({ error: "Method not allowed" }, 405);
    }

    try {
      if (!env.GEMINI_API_KEY) {
        return json({ error: "Gemini API key missing" }, 500);
      }

      const body = await request.json();

      const message = body.message || "इस फसल की फोटो की जाँच करें।";
      const imageBase64 = body.imageBase64;
      const mimeType = body.mimeType;

      if (!imageBase64 || !mimeType) {
        return json({ error: "फसल की फोटो नहीं मिली" }, 400);
      }

      if (!["image/jpeg", "image/png", "image/webp"].includes(mimeType)) {
        return json({ error: "फोटो का format सही नहीं है" }, 400);
      }

      if (imageBase64.length > 12 * 1024 * 1024) {
        return json({ error: "फोटो बहुत बड़ी है। छोटी फोटो चुनें।" }, 413);
      }

      const geminiResponse = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": env.GEMINI_API_KEY
          },
          body: JSON.stringify({
            contents: [{
              parts: [
                {
                  inline_data: {
                    mime_type: mimeType,
                    data: imageBase64
                  }
                },
                {
                  text: message +
                    "\nहिंदी में संभावित रोग, लक्षण, कारण, बचाव और सुरक्षित उपाय बताइए। पहचान निश्चित न हो तो स्पष्ट बताइए।"
                }
              ]
            }]
          })
        }
      );

      const result = await geminiResponse.json();

      if (!geminiResponse.ok) {
        return json({
          error: result.error?.message || "Gemini API में समस्या आई"
        }, geminiResponse.status);
      }

      const reply = result.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("\n")
        .trim();

      if (!reply) {
        return json({ error: "Gemini से जवाब नहीं मिला" }, 502);
      }

      return json({
        success: true,
        reply: reply
      });

    } catch (error) {
      return json({
        error: error.message || "Server में समस्या आई"
      }, 500);
    }
  }
};

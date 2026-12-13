import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { ChatGoogleGenerativeAI } from "npm:@langchain/google-genai@0.1.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "text/event-stream",
  "Cache-Control": "no-cache",
  "Connection": "keep-alive",
};

let cachedData: any[] | null = null;

async function loadData() {
  if (cachedData) {
    console.log("✅ Using cached data");
    return cachedData;
  }

  console.log("📥 Loading embeddings (37MB)...");
  const res = await fetch(
      "https://idntqisxqolohgyjvfiy.supabase.co/storage/v1/object/sign/data/embeddings.json?token=eyJraWQiOiJzdG9yYWdlLXVybC1zaWduaW5nLWtleV9mYjQzMmExZS03NWUzLTQxMDgtYjg0YS02MjYxZDIxMWJlZjkiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJkYXRhL2VtYmVkZGluZ3MuanNvbiIsImlhdCI6MTc2MjE4MTc3MiwiZXhwIjoxNzkzNzE3NzcyfQ.UuMxMsHZvtPeMMWFTfTJIZ56v4nnebHhkpiauunrbtU"
  );

  if (!res.ok) throw new Error("Failed to fetch embeddings");
  cachedData = await res.json();
  console.log(`✅ Loaded ${cachedData.length} chunks`);
  return cachedData;
}

function isCasualMessage(message: string): boolean {
  const casual = message.toLowerCase().trim();
  const casualPatterns = [
    /^(hi|hello|hey|hola|namaste|good morning|good afternoon|good evening)$/,
    /^(how are you|what's up|sup|wassup)$/,
    /^(thanks|thank you|bye|goodbye|ok|okay)$/,
    /^(nice|cool|great|awesome|wow)$/,
  ];
  return casualPatterns.some(pattern => pattern.test(casual));
}

function search(query: string, data: any[], k = 5) {
  const keywords = query.toLowerCase().split(' ').filter(w => w.length > 2);

  const scored = data.map(item => {
    const content = item.content.toLowerCase();
    let score = 0;
    keywords.forEach(keyword => {
      if (content.includes(keyword)) score += 2;
      if (content.includes(keyword.substring(0, 4))) score += 0.5;
    });
    return { item, score };
  });

  return scored
      .filter(x => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, k)
      .map(x => x.item);
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { messages } = await req.json();
    if (!messages || messages.length === 0) {
      return new Response(
          JSON.stringify({ error: "No messages" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const currentMessage = messages[messages.length - 1].content;
    console.log("💬 Received:", currentMessage);

    const GOOGLE_GEMINI_API_KEY = Deno.env.get("GOOGLE_GEMINI_API_KEY");
    if (!GOOGLE_GEMINI_API_KEY) throw new Error("API key not set");

    const chatModel = new ChatGoogleGenerativeAI({
      apiKey: GOOGLE_GEMINI_API_KEY,
      model: "models/gemini-1.5-pro",
      temperature: 0.7,
    });

    let answerText = "";

    // Handle casual messages
    if (isCasualMessage(currentMessage)) {
      console.log("😊 Casual message detected");

      const casualPrompt = `You are a friendly Indian legal assistant. Respond warmly to: "${currentMessage}"
Keep it brief and friendly.`;

      const response = await chatModel.invoke(casualPrompt);
      answerText = response.content.toString();

      console.log("📝 Answer generated (casual):", answerText.substring(0, 100) + "...");
    } else {
      // Handle legal questions
      console.log("⚖️ Legal question detected");
      console.log("📥 Loading legal database...");
      const data = await loadData();

      console.log("🔍 Searching for relevant sections...");
      const relevantChunks = search(currentMessage, data, 5);
      console.log(`✅ Found ${relevantChunks.length} relevant sections`);

      if (relevantChunks.length === 0) {
        const noResultPrompt = `You are an Indian legal assistant. The user asked: "${currentMessage}"

You specialize in Indian Penal Code and Constitution. Politely explain that and suggest they ask about specific sections.`;

        const response = await chatModel.invoke(noResultPrompt);
        answerText = response.content.toString();

        console.log("📝 Answer generated (no results):", answerText.substring(0, 100) + "...");
      } else {
        const context = relevantChunks.map(c => c.content).join('\n\n');
        console.log(`📄 Context length: ${context.length} characters`);

        const legalPrompt = `You are an Indian legal assistant. Answer based ONLY on this context:

${context}

Question: ${currentMessage}

Answer clearly and cite sections. If not in context, say so.`;

        console.log("🤖 Generating answer...");
        const response = await chatModel.invoke(legalPrompt);
        answerText = response.content.toString();

        console.log("📝 Answer generated (legal):", answerText.substring(0, 100) + "...");
        console.log(`📊 Full answer length: ${answerText.length} characters`);
      }
    }

    // ✅ Stream the response in OpenAI-compatible format
    console.log("🚀 Starting stream...");
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          const words = answerText.split(" ");
          console.log(`📤 Streaming ${words.length} words...`);

          for (let i = 0; i < words.length; i++) {
            const word = words[i];
            const chunk = {
              choices: [{
                delta: { content: word + " " },
              }],
            };

            controller.enqueue(encoder.encode(`data: ${JSON.stringify(chunk)}\n\n`));

            // Log progress every 10 words
            if (i % 10 === 0) {
              console.log(`📤 Streamed ${i}/${words.length} words...`);
            }

            await new Promise(resolve => setTimeout(resolve, 30));
          }

          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
          console.log("✅ Stream completed successfully!");
          controller.close();
        } catch (error) {
          console.error("❌ Streaming error:", error);
          controller.error(error);
        }
      },
    });

    return new Response(stream, { headers: corsHeaders });

  } catch (error) {
    console.error("❌ Error:", error);
    return new Response(
        JSON.stringify({
          error: error instanceof Error ? error.message : "Unknown error"
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
    );
  }
});
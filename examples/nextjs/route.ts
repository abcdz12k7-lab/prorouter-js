// Next.js App Router: app/api/chat/route.ts
// Keep API keys server-side. Never import the SDK into a "use client" component.
import { NextRequest } from "next/server";
import { ProRouter } from "prorouter";

export async function POST(req: NextRequest) {
  const { prompt } = await req.json();
  const client = new ProRouter({ apiKey: process.env.PROROUTER_API_KEY });

  const completion = await client.chat.completions.create({
    model: process.env.PROROUTER_MODEL ?? "deepseek-v4.1-flash",
    messages: [{ role: "user", content: String(prompt ?? "Hello") }],
    max_tokens: 300,
  });

  return Response.json({ reply: completion.choices[0]?.message.content ?? "" });
}

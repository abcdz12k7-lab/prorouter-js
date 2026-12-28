// Typed example. Compile with: npx tsc --module nodenext --target es2022 basic-chat.ts
// From an installed package use: import { ProRouter, ChatCompletion } from "prorouter";
import { ProRouter, type ChatCompletion } from "../../dist/index.js";

async function main(): Promise<void> {
  const client = new ProRouter({ apiKey: process.env.PROROUTER_API_KEY });
  const model = process.env.PROROUTER_MODEL ?? "deepseek-v4.1-flash";

  const completion: ChatCompletion = await client.chat.completions.create({
    model,
    messages: [{ role: "user", content: "Give me one fact about TCP." }],
    max_tokens: 120,
  });

  console.log(completion.choices[0]?.message.content ?? "(no content)");
}

void main();

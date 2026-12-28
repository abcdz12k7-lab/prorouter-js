// Streaming chat completion. Requires PROROUTER_API_KEY.
import { ProRouter } from "../../dist/index.js";

const client = new ProRouter({ apiKey: process.env.PROROUTER_API_KEY });
const model = process.env.PROROUTER_MODEL ?? "deepseek-v4.1-flash";

const stream = await client.chat.completions.create({
  model,
  messages: [{ role: "user", content: "Write a haiku about APIs." }],
  stream: true,
});

for await (const chunk of stream) {
  process.stdout.write(chunk.choices[0]?.delta.content ?? "");
}
process.stdout.write("\n");

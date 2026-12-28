// Basic chat completion (Node 20+). Requires PROROUTER_API_KEY.
// From an installed package use: import { ProRouter } from "prorouter";
import { ProRouter } from "../../dist/index.js";

const client = new ProRouter({ apiKey: process.env.PROROUTER_API_KEY });
const model = process.env.PROROUTER_MODEL ?? "deepseek-v4.1-flash";

const completion = await client.chat.completions.create({
  model,
  messages: [
    { role: "system", content: "You are a concise assistant." },
    { role: "user", content: "Explain HTTP keep-alive in one sentence." },
  ],
});

console.log(completion.choices[0]?.message.content);
console.log("usage:", completion.usage);

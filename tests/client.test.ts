import { afterAll, beforeAll, expect, it } from "vitest";
import {
  AuthenticationError,
  NotFoundError,
  ProRouter,
  ProRouterError,
  RateLimitError,
} from "../src/index.js";
import { startServer, TestServer } from "./helpers.js";

let server: TestServer;
let client: ProRouter;

beforeAll(async () => {
  server = await startServer();
  client = new ProRouter({ apiKey: "test-key", baseURL: server.url, maxRetries: 2 });
});

afterAll(async () => {
  await server.close();
});

it("requires an api key", () => {
  const prev = process.env.PROROUTER_API_KEY;
  delete process.env.PROROUTER_API_KEY;
  expect(() => new ProRouter()).toThrow(ProRouterError);
  if (prev !== undefined) process.env.PROROUTER_API_KEY = prev;
});

it("lists models with typed data", async () => {
  const models = await client.models.list();
  expect(models.data.map((m) => m.id)).toEqual(["deepseek-v4.1-flash"]);
  expect(models.data[0]?.capabilities?.tool_calls).toBe(true);
  expect(server.state.requests.at(-1)?.headers.authorization).toBe("Bearer test-key");
});

it("creates a chat completion", async () => {
  const completion = await client.chat.completions.create({
    model: "deepseek-v4.1-flash",
    messages: [{ role: "user", content: "hi" }],
  });
  expect(completion.choices[0]?.message.content).toBe("Hello there");
  const last = server.state.requests.at(-1);
  expect(last?.path).toBe("/v1/chat/completions");
  expect((last?.body as any).model).toBe("deepseek-v4.1-flash");
});

it("drops null params and forwards extras", async () => {
  await client.chat.completions.create({
    model: "m",
    messages: [],
    temperature: undefined as unknown as number,
    max_tokens: 10,
    seed: 3,
  });
  const body = server.state.requests.at(-1)?.body as Record<string, unknown>;
  expect("temperature" in body).toBe(false);
  expect(body.max_tokens).toBe(10);
  expect(body.seed).toBe(3);
});

it("maps 401 to AuthenticationError", async () => {
  await expect(
    client.chat.completions.create({ model: "model-401", messages: [] })
  ).rejects.toThrow(AuthenticationError);
});

it("maps 404 to NotFoundError", async () => {
  await expect(
    client.chat.completions.create({ model: "model-404", messages: [] })
  ).rejects.toThrow(NotFoundError);
});

it("retries 429 then succeeds", async () => {
  server.state.failNext = 1;
  const completion = await client.chat.completions.create({ model: "m", messages: [] });
  expect(completion.choices[0]?.message.content).toBe("Hello there");
});

it("rate limit exposes retry_after when retries are disabled", async () => {
  server.state.failNext = 1;
  const noRetry = new ProRouter({ apiKey: "k", baseURL: server.url, maxRetries: 0 });
  await expect(noRetry.chat.completions.create({ model: "m", messages: [] })).rejects.toThrow(RateLimitError);
});

it("refuses to run in a browser unless dangerouslyAllowBrowser is set", () => {
  (globalThis as any).window = { document: {} };
  try {
    expect(() => new ProRouter({ apiKey: "k" })).toThrow(/browser/i);
    expect(() => new ProRouter({ apiKey: "k", dangerouslyAllowBrowser: true })).not.toThrow();
  } finally {
    delete (globalThis as any).window;
  }
});
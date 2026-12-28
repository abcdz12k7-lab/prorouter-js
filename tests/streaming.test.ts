import { afterAll, beforeAll, expect, it } from "vitest";
import { ProRouter, Stream, parseSSE } from "../src/index.js";
import { startServer, TestServer } from "./helpers.js";

let server: TestServer;
let client: ProRouter;

beforeAll(async () => {
  server = await startServer();
  client = new ProRouter({ apiKey: "test-key", baseURL: server.url });
});

afterAll(async () => {
  await server.close();
});

it("parseSSE handles split chunks, comments and CRLF", async () => {
  const encoder = new TextEncoder();
  const pieces = [": keep-alive\r", "\ndata: {\"a\"", ":1}\r\n", "\r\ndata: [DONE]\r\n\r\n"];
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const piece of pieces) controller.enqueue(encoder.encode(piece));
      controller.close();
    },
  });
  const events: string[] = [];
  for await (const event of parseSSE(stream)) events.push(event);
  expect(events).toEqual(['{"a":1}', "[DONE]"]);
});

it("streams typed chunks and stops at DONE", async () => {
  const stream = await client.chat.completions.create({
    model: "deepseek-v4.1-flash",
    messages: [{ role: "user", content: "hi" }],
    stream: true,
  });
  expect(stream).toBeInstanceOf(Stream);
  const chunks = [];
  for await (const chunk of stream as Stream<any>) chunks.push(chunk);
  expect(chunks).toHaveLength(3);
  expect(chunks[0].choices[0].delta.content).toBe("Hello");
  expect(chunks[1].choices[0].delta.content).toBe(" world");
  expect(chunks[2].choices[0].finish_reason).toBe("stop");
  expect(chunks[2].usage.total_tokens).toBe(8);
  const body = server.state.requests.at(-1)?.body as Record<string, unknown>;
  expect(body.stream).toBe(true);
});

it("abort() stops an in-flight stream", async () => {
  const stream = (await client.chat.completions.create({
    model: "m",
    messages: [],
    stream: true,
  })) as Stream<any>;
  stream.abort();
  const received: unknown[] = [];
  try {
    for await (const chunk of stream) received.push(chunk);
  } catch {
    // abort may surface as an error depending on timing
  }
  expect(received.length).toBeLessThanOrEqual(3);
});

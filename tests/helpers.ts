/** Local HTTP test server that mimics the ProRouter API (no network). */
import { createServer, IncomingMessage, Server, ServerResponse } from "node:http";
import { AddressInfo } from "node:net";

export interface TestServer {
  url: string;
  close: () => Promise<void>;
  state: { requests: Array<{ path: string; body: any; headers: Record<string, unknown> }>; failNext: number };
}

export const CHAT_OK = {
  id: "chatcmpl-1",
  object: "chat.completion",
  created: 1767000000,
  model: "deepseek-v4.1-flash",
  choices: [{ index: 0, message: { role: "assistant", content: "Hello there" }, finish_reason: "stop" }],
  usage: { prompt_tokens: 5, completion_tokens: 3, total_tokens: 8 },
};

export const SSE =
  'data: {"id":"c1","model":"m","choices":[{"index":0,"delta":{"role":"assistant","content":"Hello"}}]}\n\n' +
  'data: {"id":"c1","model":"m","choices":[{"index":0,"delta":{"content":" world"},"finish_reason":null}]}\n\n' +
  'data: {"id":"c1","model":"m","choices":[{"index":0,"delta":{},"finish_reason":"stop"}],"usage":{"total_tokens":8}}\n\n' +
  "data: [DONE]\n\n";

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (c) => (data += c));
    req.on("end", () => resolve(data));
    req.on("error", reject);
  });
}

export async function startServer(): Promise<TestServer> {
  const state: TestServer["state"] = { requests: [], failNext: 0 };
  const server: Server = createServer(async (req, res) => {
    const raw = await readBody(req);
    let body: any = null;
    try {
      body = raw ? JSON.parse(raw) : null;
    } catch {
      body = raw;
    }
    state.requests.push({ path: req.url ?? "", body, headers: req.headers as Record<string, unknown> });

    if (req.url === "/v1/models") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ object: "list", data: [{ id: "deepseek-v4.1-flash", context_window: 1048576, capabilities: { tool_calls: true, streaming: true } }] }));
      return;
    }
    if (req.url === "/v1/chat/completions") {
      const model = typeof body?.model === "string" ? body.model : "";
      if (model === "model-401") {
        res.writeHead(401, { "content-type": "application/json", "x-request-id": "req_1" });
        res.end(JSON.stringify({ error: { code: "invalid_api_key", message: "Invalid API key provided.", request_id: "req_1" } }));
        return;
      }
      if (model === "model-404") {
        res.writeHead(404, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: { code: "model_not_found", message: "no such model" } }));
        return;
      }
      if (state.failNext > 0) {
        state.failNext -= 1;
        res.writeHead(429, { "content-type": "application/json", "retry-after": "0" });
        res.end(JSON.stringify({ error: { code: "rate_limited", message: "slow down" } }));
        return;
      }
      if (body?.stream === true) {
        res.writeHead(200, { "content-type": "text/event-stream" });
        res.end(SSE);
        return;
      }
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify(CHAT_OK));
      return;
    }
    res.writeHead(404, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: { message: "not found" } }));
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as AddressInfo).port;
  return {
    url: "http://127.0.0.1:" + port + "/v1",
    close: () => new Promise((resolve) => server.close(() => resolve())),
    state,
  };
}
# prorouter — Official JavaScript/TypeScript Client for ProRouter

> **Official SDK** maintained by **ProRouter / Aixphonic** ([prorouter.in](https://www.prorouter.in/)). ProRouter is an OpenAI- and Anthropic-compatible multi-model AI gateway.

A zero-runtime-dependency, fully typed client for the ProRouter API: chat completions, streaming, tool calling, model discovery, timeouts, abort support, and safe retries.

## Features

- ESM + CJS builds with bundled TypeScript declarations
- `client.chat.completions.create(...)` — non-streaming or `stream: true`
- `Stream<T>` async-iterable with `abort()` for cancellation
- Typed request/response interfaces; unknown API fields pass through
- Automatic retries (408/409/429/5xx and network errors) with exponential backoff, jitter, and `Retry-After`
- Per-request timeouts via `AbortController`; combine with your own `AbortSignal`
- Browser guard: refuses to run in the browser unless you opt in (keys must stay server-side)
- Node 20+ (global `fetch`), edge runtimes, and Bun/Deno-compatible fetch

## Installation

```bash
npm install prorouter
# or
pnpm add prorouter
```

> The npm name `prorouter` is reserved for this project, but **no npm release has been published yet**. Until the first release, install from source (`npm install && npm run build`, then import `./dist/index.js`). Do not `npm install prorouter` from npm until this README is updated with a verified release.

## Quickstart

```ts
import { ProRouter } from "prorouter";

const client = new ProRouter({ apiKey: process.env.PROROUTER_API_KEY });

const completion = await client.chat.completions.create({
  model: "deepseek-v4.1-flash",
  messages: [{ role: "user", content: "Hello!" }],
});

console.log(completion.choices[0]?.message.content);
```

## Streaming and cancellation

```ts
const stream = await client.chat.completions.create({
  model: "deepseek-v4.1-flash",
  messages: [{ role: "user", content: "Write a haiku." }],
  stream: true,
});

for await (const chunk of stream) {
  process.stdout.write(chunk.choices[0]?.delta.content ?? "");
}

// stream.abort(); // cancel at any time
```

## Tool calling

Pass `tools` and `tool_choice`; the response contains `message.tool_calls` with `function.name` and `function.arguments` (JSON string). Execute them and send the results back as `role: "tool"` messages.

## Configuration

| Option | Default | Notes |
| --- | --- | --- |
| `apiKey` | `process.env.PROROUTER_API_KEY` | Required |
| `baseURL` | `process.env.PROROUTER_BASE_URL` or `https://www.prorouter.in/v1` | Trailing slashes are stripped |
| `timeout` | `60000` ms | Per-request; enforced with `AbortController` |
| `maxRetries` | `2` | `0` disables retries |
| `defaultHeaders` | — | Merged into every request |
| `fetch` | global `fetch` | Bring your own (tests, proxies, mocks) |
| `dangerouslyAllowBrowser` | `false` | Opt-in only; never ship keys to browsers |

Per-call options: `{ headers, signal, timeout }`.

## Error handling

```ts
import { ProRouterError, AuthenticationError, RateLimitError } from "prorouter";

try {
  await client.chat.completions.create({ model: "m", messages: [] });
} catch (err) {
  if (err instanceof AuthenticationError) console.error(err.request_id, err.code);
  else if (err instanceof RateLimitError) console.error("retry after", err.retry_after, "s");
  else if (err instanceof ProRouterError) throw err;
}
```

## Examples

- [`examples/nodejs/basic-chat.mjs`](examples/nodejs/basic-chat.mjs)
- [`examples/streaming/basic-stream.mjs`](examples/streaming/basic-stream.mjs)
- [`examples/typescript/basic-chat.ts`](examples/typescript/basic-chat.ts)
- [`examples/nextjs/route.ts`](examples/nextjs/route.ts) — server-side Next.js route handler

Local development: `npm install && npm run build`, then `node examples/nodejs/basic-chat.mjs` with `PROROUTER_API_KEY` set.

## Scripts

```bash
npm run typecheck   # tsc --noEmit (strict)
npm test            # vitest: 12 tests against a local mock server
npm run build       # tsup: ESM + CJS + .d.ts into dist/
```

## Limitations

- Model capabilities vary by route — check `client.models.list()` and the [model catalog](https://www.prorouter.in/models).
- Retries re-send POST requests; set `maxRetries: 0` if your workload must not retry.
- The Anthropic-compatible `/v1/messages` bridge is not implemented here; use the Anthropic SDK with `base_url: "https://www.prorouter.in"` for Claude Code-style clients.

## Documentation

- ProRouter API docs: https://www.prorouter.in/docs
- Model catalog: https://www.prorouter.in/models

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Security issues: [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE) © 2026 Aixphonic.

## Maintainer

ProRouter / Aixphonic — https://www.prorouter.in/ · https://www.aixphonic.com/
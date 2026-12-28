/** Server-sent events streaming helpers. */
import type { ChatCompletionChunk } from "./types.js";

const DONE = "[DONE]";

/**
 * Parse an SSE byte stream into `data:` payloads.
 * Handles split chunks, multi-line data, comments and CRLF endings.
 */
export async function* parseSSE(stream: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const decoder = new TextDecoder();
  const reader = stream.getReader();
  let buffer = "";
  let dataLines: string[] = [];
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let idx: number;
      while ((idx = buffer.indexOf("\n")) !== -1) {
        const line = buffer.slice(0, idx).replace(/\r$/, "");
        buffer = buffer.slice(idx + 1);
        if (line === "") {
          if (dataLines.length) {
            yield dataLines.join("\n");
            dataLines = [];
          }
        } else if (line.startsWith("data:")) {
          dataLines.push(line.startsWith("data: ") ? line.slice(6) : line.slice(5).trimStart());
        }
        // ignore comments, event:, id:, retry:
      }
    }
    if (dataLines.length) yield dataLines.join("\n");
  } finally {
    reader.releaseLock();
  }
}

/**
 * An iterable stream of {@link ChatCompletionChunk}.
 *
 * ```ts
 * const stream = await client.chat.completions.create({ ..., stream: true });
 * for await (const chunk of stream) { ... }
 * ```
 */
export class Stream<T> implements AsyncIterable<T> {
  private readonly response: Response;
  private readonly controller: AbortController;
  private iterator: AsyncGenerator<T> | null = null;

  constructor(response: Response, controller: AbortController) {
    this.response = response;
    this.controller = controller;
  }

  /** Abort the underlying request (no further chunks are read). */
  abort(): void {
    this.controller.abort();
  }

  private build(): AsyncGenerator<T> {
    const body = this.response.body;
    if (!body) throw new Error("Streaming response has no body.");
    const self = this;
    return (async function* () {
      try {
        for await (const payload of parseSSE(body)) {
          if (payload.trim() === DONE) return;
          try {
            yield JSON.parse(payload) as T;
          } catch {
            // ignore malformed keep-alive payloads
          }
        }
      } finally {
        self.controller.abort();
      }
    })();
  }

  [Symbol.asyncIterator](): AsyncGenerator<T> {
    if (!this.iterator) this.iterator = this.build();
    return this.iterator;
  }
}

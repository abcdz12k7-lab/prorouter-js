/** ProRouter client (sync-looking async API, fetch-based, zero runtime deps). */
import {
  APIConnectionError,
  APIError,
  APIResponseError,
  APITimeoutError,
  APIUserAbortError,
  errorForStatus,
  ProRouterError,
} from "./errors.js";
import { Stream } from "./streaming.js";
import type {
  ChatCompletion,
  ChatCompletionChunk,
  ChatCompletionCreateParams,
  ModelList,
} from "./types.js";
import { DEFAULT_BASE_URL, DEFAULT_MAX_RETRIES, DEFAULT_TIMEOUT_MS } from "./types.js";

export interface ProRouterClientOptions {
  /** API key; falls back to process.env.PROROUTER_API_KEY. */
  apiKey?: string;
  /** API base URL; falls back to process.env.PROROUTER_BASE_URL, then the default. */
  baseURL?: string;
  timeout?: number;
  maxRetries?: number;
  defaultHeaders?: Record<string, string>;
  /** Custom fetch implementation (tests, proxies). */
  fetch?: typeof fetch;
  /** Set to true to allow use in a browser bundle. Unsafe: keys would ship to clients. */
  dangerouslyAllowBrowser?: boolean;
}

export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
  timeout?: number;
}

const RETRYABLE_STATUSES = new Set([408, 409, 429]);

function env(name: string): string | undefined {
  const g = globalThis as Record<string, unknown>;
  const processEnv = (g.process as { env?: Record<string, string | undefined> } | undefined)?.env;
  return processEnv?.[name];
}

function parseRetryAfter(value: string | null): number | null {
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds);
  const date = Date.parse(value);
  if (Number.isNaN(date)) return null;
  return Math.max(0, (date - Date.now()) / 1000);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function backoffDelay(attempt: number, retryAfter: number | null): number {
  let delay = Math.min(0.5 * 2 ** attempt, 8000) + Math.random() * 400;
  if (retryAfter !== null) delay = Math.max(delay, Math.min(retryAfter, 30_000));
  return delay;
}

interface CompletionsResource {
  create(params: ChatCompletionCreateParams & { stream: true }, options?: RequestOptions): Promise<Stream<ChatCompletionChunk>>;
  create(params: ChatCompletionCreateParams & { stream?: false }, options?: RequestOptions): Promise<ChatCompletion>;
  create(params: ChatCompletionCreateParams, options?: RequestOptions): Promise<ChatCompletion | Stream<ChatCompletionChunk>>;
}

interface ChatResource {
  completions: CompletionsResource;
}

interface ModelsResource {
  list(options?: RequestOptions): Promise<ModelList>;
}

export class ProRouter {
  readonly apiKey: string;
  readonly baseURL: string;
  readonly timeout: number;
  readonly maxRetries: number;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof fetch;
  readonly chat: ChatResource;
  readonly models: ModelsResource;

  constructor(options: ProRouterClientOptions = {}) {
    const apiKey = (options.apiKey ?? env("PROROUTER_API_KEY") ?? "").trim();
    if (!apiKey) {
      throw new ProRouterError("No API key provided. Pass apiKey or set PROROUTER_API_KEY.");
    }
    const isBrowser = typeof window !== "undefined" && typeof window.document !== "undefined";
    if (isBrowser && options.dangerouslyAllowBrowser !== true) {
      throw new ProRouterError(
        "It looks like you are running the ProRouter SDK in a browser. " +
          "API keys must not be exposed in client-side code; call the API from your server " +
          "or set dangerouslyAllowBrowser: true if you understand the risk."
      );
    }
    this.apiKey = apiKey;
    this.baseURL = (options.baseURL ?? env("PROROUTER_BASE_URL") ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.timeout = options.timeout ?? DEFAULT_TIMEOUT_MS;
    this.maxRetries = Math.max(0, options.maxRetries ?? DEFAULT_MAX_RETRIES);
    this.defaultHeaders = { ...options.defaultHeaders };
    this.fetchImpl = options.fetch ?? globalThis.fetch.bind(globalThis);
    this.chat = {
      completions: {
        create: ((params: ChatCompletionCreateParams, options?: RequestOptions) =>
          this.createCompletion(params, options)) as CompletionsResource["create"],
      },
    };
    this.models = { list: (opts?: RequestOptions) => this.listModels(opts) };
  }

  private headers(extra?: Record<string, string>, accept?: string): Record<string, string> {
    return {
      Authorization: "Bearer " + this.apiKey,
      "Content-Type": "application/json",
      Accept: accept ?? "application/json",
      ...this.defaultHeaders,
      ...extra,
    };
  }
  private async errorFromResponse(response: Response): Promise<APIError> {
    let body: unknown = null;
    let message = "HTTP " + response.status;
    let code: string | null = null;
    let type: string | null = null;
    let requestId = response.headers.get("x-request-id");
    try {
      body = await response.json();
      const err = (body as { error?: unknown }).error;
      if (typeof err === "string") message = err;
      else if (err && typeof err === "object") {
        const e = err as Record<string, unknown>;
        if (typeof e.message === "string") message = e.message;
        if (typeof e.code === "string") code = e.code;
        if (typeof e.type === "string") type = e.type;
        if (typeof e.request_id === "string") requestId = e.request_id;
      }
    } catch {
      body = null;
    }
    const Ctor = errorForStatus(response.status);
    return new Ctor(message, {
      status: response.status,
      code,
      type,
      requestId,
      body,
      retryAfter: parseRetryAfter(response.headers.get("retry-after")),
    });
  }

  /** Perform a JSON request with safe retries; returns the parsed body. */
  async requestJSON<T>(method: string, path: string, body?: unknown, options: RequestOptions = {}): Promise<T> {
    const url = this.baseURL + path;
    const headers = this.headers(options.headers);
    let attempt = 0;
    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), options.timeout ?? this.timeout);
      const onAbort = () => controller.abort();
      options.signal?.addEventListener("abort", onAbort);
      try {
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
        if (response.ok) {
          try {
            return (await response.json()) as T;
          } catch (cause) {
            throw new APIResponseError("ProRouter returned a non-JSON response (status " + response.status + ").");
          }
        }
        const retryable = RETRYABLE_STATUSES.has(response.status) || response.status >= 500;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = parseRetryAfter(response.headers.get("retry-after"));
          await sleep(backoffDelay(attempt, retryAfter));
          attempt += 1;
          continue;
        }
        throw await this.errorFromResponse(response);
      } catch (err) {
        if (err instanceof APIError || err instanceof APIResponseError || err instanceof APIUserAbortError) throw err;
        if (options.signal?.aborted) throw new APIUserAbortError();
        if (attempt >= this.maxRetries) {
          const isAbort = err instanceof Error && err.name === "AbortError";
          if (isAbort) throw new APITimeoutError("Request timed out after " + (options.timeout ?? this.timeout) + "ms.");
          throw new APIConnectionError(err instanceof Error ? err.message : String(err));
        }
        await sleep(backoffDelay(attempt, null));
        attempt += 1;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
  }

  /** Streaming request: returns the raw Response plus its abort controller. */
  private async requestResponse(method: string, path: string, body: unknown, options: RequestOptions = {}) {
    const url = this.baseURL + path;
    const headers = this.headers(options.headers, "text/event-stream");
    let attempt = 0;
    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), options.timeout ?? this.timeout);
      const onAbort = () => controller.abort();
      options.signal?.addEventListener("abort", onAbort);
      try {
        const response = await this.fetchImpl(url, { method, headers, body: JSON.stringify(body), signal: controller.signal });
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
        if (response.ok) return { response, controller };
        if ((RETRYABLE_STATUSES.has(response.status) || response.status >= 500) && attempt < this.maxRetries) {
          await sleep(backoffDelay(attempt, parseRetryAfter(response.headers.get("retry-after"))));
          attempt += 1;
          continue;
        }
        throw await this.errorFromResponse(response);
      } catch (err) {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
        if (err instanceof APIError || err instanceof APIResponseError || err instanceof APIUserAbortError) throw err;
        if (options.signal?.aborted) throw new APIUserAbortError();
        if (attempt >= this.maxRetries) {
          if (err instanceof Error && err.name === "AbortError") throw new APITimeoutError("Streaming request timed out.");
          throw new APIConnectionError(err instanceof Error ? err.message : String(err));
        }
        await sleep(backoffDelay(attempt, null));
        attempt += 1;
      }
    }
  }

  private async createCompletion(
    params: ChatCompletionCreateParams,
    options: RequestOptions = {}
  ): Promise<ChatCompletion | Stream<ChatCompletionChunk>> {
    const { stream, ...rest } = params;
    if (stream === true) {
      const { response, controller } = await this.requestResponse(
        "POST",
        "/chat/completions",
        { ...rest, stream: true },
        options
      );
      return new Stream<ChatCompletionChunk>(response, controller);
    }
    return await this.requestJSON<ChatCompletion>("POST", "/chat/completions", rest, options);
  }

  private async listModels(options: RequestOptions = {}): Promise<ModelList> {
    return await this.requestJSON<ModelList>("GET", "/models", undefined, options);
  }
}
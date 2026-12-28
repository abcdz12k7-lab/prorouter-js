/**
 * Official JavaScript and TypeScript client for the ProRouter AI gateway.
 *
 * ```ts
 * import { ProRouter } from "prorouter";
 *
 * const client = new ProRouter({ apiKey: process.env.PROROUTER_API_KEY });
 * const completion = await client.chat.completions.create({
 *   model: "deepseek-v4.1-flash",
 *   messages: [{ role: "user", content: "Hello!" }],
 * });
 * console.log(completion.choices[0]?.message.content);
 * ```
 */
export { ProRouter } from "./client.js";
export type { ProRouterClientOptions, RequestOptions } from "./client.js";
export { Stream, parseSSE } from "./streaming.js";
export { findModel, supports, describeModel } from "./models.js";
export {
  ProRouterError,
  APIConnectionError,
  APITimeoutError,
  APIUserAbortError,
  APIResponseError,
  APIError,
  BadRequestError,
  AuthenticationError,
  PermissionDeniedError,
  NotFoundError,
  ConflictError,
  UnprocessableEntityError,
  RateLimitError,
  InternalServerError,
} from "./errors.js";
export type { APIErrorInit } from "./errors.js";
export type {
  Role,
  MessageParam,
  ToolDefinition,
  FunctionCall,
  ToolCall,
  Usage,
  ChatCompletionMessage,
  Choice,
  ChatCompletion,
  ChunkDelta,
  ChunkChoice,
  ChatCompletionChunk,
  ModelCapabilities,
  Model,
  ModelList,
  ChatCompletionCreateParams,
} from "./types.js";
export { DEFAULT_BASE_URL, DEFAULT_TIMEOUT_MS, DEFAULT_MAX_RETRIES } from "./types.js";

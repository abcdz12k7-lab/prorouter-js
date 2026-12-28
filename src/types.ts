/** Request and response type definitions for the ProRouter SDK. */

export const DEFAULT_BASE_URL = "https://www.prorouter.in/v1";
export const DEFAULT_TIMEOUT_MS = 60_000;
export const DEFAULT_MAX_RETRIES = 2;

export type Role = "system" | "user" | "assistant" | "tool" | "developer";

export interface MessageParam {
  role: Role;
  content:
    | string
    | Array<{ type: string; text?: string; [key: string]: unknown }>
    | null;
  name?: string;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
  [key: string]: unknown;
}

export interface ToolDefinition {
  type: "function";
  function: {
    name: string;
    description?: string;
    parameters?: Record<string, unknown>;
    [key: string]: unknown;
  };
}

export interface FunctionCall {
  name: string;
  arguments: string;
}

export interface ToolCall {
  id?: string | null;
  type?: string;
  index?: number;
  function: FunctionCall;
}

export interface Usage {
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens?: number;
  [key: string]: unknown;
}

export interface ChatCompletionMessage {
  role: Role | string;
  content?: string | null;
  reasoning_content?: string | null;
  tool_calls?: ToolCall[];
  name?: string | null;
  [key: string]: unknown;
}

export interface Choice {
  index: number;
  message: ChatCompletionMessage;
  finish_reason?: string | null;
}

export interface ChatCompletion {
  id?: string | null;
  object?: string;
  created?: number;
  model?: string;
  choices: Choice[];
  usage?: Usage | null;
  [key: string]: unknown;
}

export interface ChunkDelta {
  role?: Role | string;
  content?: string | null;
  reasoning_content?: string | null;
  tool_calls?: ToolCall[];
}

export interface ChunkChoice {
  index: number;
  delta: ChunkDelta;
  finish_reason?: string | null;
}

export interface ChatCompletionChunk {
  id?: string | null;
  object?: string;
  created?: number;
  model?: string;
  choices: ChunkChoice[];
  usage?: Usage | null;
  [key: string]: unknown;
}

export interface ModelCapabilities {
  tool_calls?: boolean;
  function_calling?: boolean;
  streaming?: boolean;
  reasoning?: boolean;
  vision?: boolean;
  structured_outputs?: boolean;
}

export interface Model {
  id: string;
  object?: string;
  created?: number;
  owned_by?: string;
  name?: string;
  context_window?: number;
  max_output_tokens?: number;
  supported_parameters?: string[];
  capabilities?: ModelCapabilities;
  [key: string]: unknown;
}

export interface ModelList {
  object?: string;
  data: Model[];
}

export interface ChatCompletionCreateParams {
  model: string;
  messages: MessageParam[];
  stream?: boolean;
  temperature?: number;
  top_p?: number;
  max_tokens?: number;
  max_completion_tokens?: number;
  stop?: string | string[];
  tools?: ToolDefinition[];
  tool_choice?: "auto" | "none" | "required" | Record<string, unknown>;
  response_format?: { type: string; json_schema?: Record<string, unknown> };
  seed?: number;
  [key: string]: unknown;
}

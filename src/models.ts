/** Model helpers for working with `client.models.list()` results. */
import type { Model, ModelList } from "./types.js";

/** Return a model by id, or `undefined` if the gateway does not list it. */
export function findModel(list: ModelList, id: string): Model | undefined {
  return list.data.find((model) => model.id === id);
}

/** True when the model declares a capability as enabled. */
export function supports(model: Model, capability: keyof NonNullable<Model["capabilities"]>): boolean {
  return model.capabilities?.[capability] === true;
}

/** Human-readable one-liner, e.g. `deepseek-v4.1-flash (1048576 ctx, tools)` . */
export function describeModel(model: Model): string {
  const parts: string[] = [];
  if (model.context_window) parts.push(model.context_window + " ctx");
  if (model.capabilities?.tool_calls) parts.push("tools");
  if (model.capabilities?.reasoning) parts.push("reasoning");
  if (model.capabilities?.vision) parts.push("vision");
  return model.id + (parts.length ? " (" + parts.join(", ") + ")" : "");
}

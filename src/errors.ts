/** Exception hierarchy for the ProRouter SDK. */

export class ProRouterError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class APIConnectionError extends ProRouterError {
  request_id?: string | null;
  constructor(message = "Connection error.", requestId?: string | null) {
    super(message);
    this.request_id = requestId ?? null;
  }
}

export class APITimeoutError extends APIConnectionError {
  constructor(message = "Request timed out.", requestId?: string | null) {
    super(message, requestId);
  }
}

export class APIUserAbortError extends ProRouterError {
  constructor(message = "Request was aborted.") {
    super(message);
  }
}

export class APIResponseError extends ProRouterError {
  constructor(message: string) {
    super(message);
  }
}

export interface APIErrorInit {
  status?: number;
  code?: string | null;
  type?: string | null;
  requestId?: string | null;
  body?: unknown;
  retryAfter?: number | null;
}

export class APIError extends ProRouterError {
  status?: number;
  code: string | null;
  type: string | null;
  request_id: string | null;
  body: unknown;
  retry_after: number | null;

  constructor(message: string, init: APIErrorInit = {}) {
    super(message);
    this.status = init.status;
    this.code = init.code ?? null;
    this.type = init.type ?? null;
    this.request_id = init.requestId ?? null;
    this.body = init.body;
    this.retry_after = init.retryAfter ?? null;
  }
}

export class BadRequestError extends APIError {}
export class AuthenticationError extends APIError {}
export class PermissionDeniedError extends APIError {}
export class NotFoundError extends APIError {}
export class ConflictError extends APIError {}
export class UnprocessableEntityError extends APIError {}
export class RateLimitError extends APIError {}
export class InternalServerError extends APIError {}

const STATUS_MAP: Record<number, new (message: string, init?: APIErrorInit) => APIError> = {
  400: BadRequestError,
  401: AuthenticationError,
  403: PermissionDeniedError,
  404: NotFoundError,
  409: ConflictError,
  422: UnprocessableEntityError,
  429: RateLimitError,
};

/** Return the error class matching an HTTP status code. */
export function errorForStatus(status: number): new (message: string, init?: APIErrorInit) => APIError {
  if (STATUS_MAP[status]) return STATUS_MAP[status];
  if (status >= 500) return InternalServerError;
  return APIError;
}

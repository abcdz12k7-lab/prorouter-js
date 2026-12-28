# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.1.0] - 2026-12-28

### Added

- Initial release of the official JavaScript/TypeScript client for the
  ProRouter AI gateway.
- `ProRouter` client with `chat.completions.create()` (streaming and
  non-streaming) and `models.list()`.
- `Stream<T>` async iterable with `abort()`, plus a standalone `parseSSE`
  helper.
- Typed request/response interfaces (`ChatCompletion`, `ChatCompletionChunk`,
  `Model`, `ToolCall`, ...) with pass-through of unknown fields.
- Error hierarchy with HTTP status mapping, `request_id`, and `retry_after`.
- Safe retries with exponential backoff and jitter on 408/409/429/5xx and
  network errors; `Retry-After` respected.
- Browser guard that refuses to expose keys in client-side bundles.
- 12 offline tests (local mock HTTP server), strict `tsc`, ESM + CJS build.

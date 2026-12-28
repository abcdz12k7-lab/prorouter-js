# Contributing

Thanks for helping improve the official ProRouter JavaScript/TypeScript client.

## Setup

```bash
git clone https://github.com/abcdz12k7-lab/prorouter-js.git
cd prorouter-js
npm install
```

## Checks

```bash
npm run typecheck   # strict tsc
npm test            # vitest against the local mock server (no network)
npm run build       # ESM + CJS + declarations
```

## Guidelines

- Keep the SDK at zero runtime dependencies.
- Never commit API keys, `.env` files, or real request/response payloads.
- Tests must run offline: extend the mock server in `tests/helpers.ts`.
- Public API changes need docs updates and a `CHANGELOG.md` entry.
- Follow the existing error hierarchy; do not throw plain `Error` from the SDK surface.

## Pull requests

Use the PR template; describe the change, tests run, and confirm no secrets are included.

## Conduct and security

- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)
- [SECURITY.md](SECURITY.md)

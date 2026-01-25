# Contributing

Thanks for your interest in improving `mcp-bitrix24`! This repo is open to contributions.

## Quick Start

1. Fork the repo and clone your fork.
2. Install deps:

```bash
npm install
```

3. Build:

```bash
npm run build
```

## Project Structure

- `src/mcp/` — MCP protocol, transport, server
- `src/adapters/` — MCP tools → domain mapping (validation, mapping)
- `src/domain/` — entities, services, ports (no infra)
- `src/infrastructure/` — Bitrix24 REST client

## How to Add a New Tool

1. **Define domain port** (if needed)
   - Update `src/domain/ports/BitrixGateway.ts`

2. **Implement in infrastructure**
   - Add method in `src/infrastructure/bitrix/BitrixClient.ts`
   - Parse/validate Bitrix responses and throw `DomainError` on invalid data

3. **Expose in domain service**
   - Add method to the appropriate service in `src/domain/services/`

4. **Create MCP tool adapter**
   - Add a file in `src/adapters/tools/`
   - Validate input with `zod`
   - Map domain errors via `mapDomainError`

5. **Register tool**
   - Update `src/cli.ts` to register the tool

## Error Handling

- Use `DomainError` for domain/infra errors
- MCP tools should map domain errors via `mapDomainError`
- For input validation, throw `McpError` with `invalidParams`

## Coding Guidelines

- TypeScript, ESM, Node >= 18
- Keep domain layer free of MCP/HTTP details
- Avoid business logic in MCP tools
- Prefer small, testable methods
- Use ASCII in files unless there is a reason for Unicode

## Commits

- Use concise commit messages (e.g. `feat: add task history tool`)
- Keep changes scoped per commit

## Publishing

- Releases are published on GitHub with tags like `v1.2.3`
- CI reads the release tag and publishes to npm automatically

## Questions / Ideas

Open an issue or a PR with details and expected behavior.

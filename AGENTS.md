# Contributing to @eternl/message-encryption

This library must build and test in a standalone checkout using public dependencies.
Keep the five root exports and the encoded message format compatible. Use the pinned pnpm version and Node.js 24.

- Run `pnpm install --frozen-lockfile`, `pnpm build`, `pnpm typecheck`, `pnpm test`, `pnpm llms:check` and `pnpm test:package`.
- Generate the index with `pnpm llms:generate` and keep package metadata and licensing consistent with Apache-2.0.
- Add a package-owned Changeset for publish-impacting changes. Keep the changelog specific to this library.
- Use two-space indentation, single quotes and semicolon-free TypeScript. Preserve the surrounding alignment.
- Commit verified changes with at least two sentences describing their scope. Publication is a human-only step.

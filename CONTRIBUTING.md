# Contributing to ala-ts

Thanks for helping. Bug reports, fixes, type corrections and new ALA endpoints are all welcome.

## Before you start

- For a bug, open an issue with the call you made, what you expected and what came back. A failing request URL helps most.
- For a new endpoint or an API change, open an issue first so we can agree on the shape before you write it. The package is at 0.x, so API changes are possible, but we'd rather make them on purpose.
- Security problems go through [SECURITY.md](./SECURITY.md), not a public issue.

## Setting up

You need Node 20 or later (CI uses 22, see `.nvmrc`) and [pnpm](https://pnpm.io/).

```sh
pnpm install
pnpm typecheck
pnpm test             # unit tests, no network
pnpm build
pnpm lint:package     # publint and are-the-types-wrong on the built package
```

## How the code is laid out

- `src/` holds the framework-free core: one file per ALA endpoint, with its fetch function, types and constants. `src/index.ts` re-exports them.
- `src/react/` holds the TanStack Query hooks, one file per hook. They call the core functions and add nothing ALA-specific of their own.
- `src/queryKeys.ts` holds every query key, so the core and the hooks agree.
- `contract/` is the live type check. It isn't shipped and the unit tests don't run it.
- `plugins/ala-ts/` is the Claude Code plugin, and `.claude-plugin/marketplace.json` lists it. Its skill (`skills/ala-ts/SKILL.md` and `reference.md`) describes the public API, so update it in the same PR when you add, rename or change the defaults of an export. It isn't shipped to npm. `claude plugin validate .` checks the manifests.

## Guidelines

- **Types follow ALA, not the docs.** If ALA can leave a field out, make it optional. If it can send `null`, allow `null`. When you add or change a type, run `pnpm test:contract` (it makes a few small live requests) and check the report in `contract/out/report.md`.
- **Every fetch function takes `{ signal }`** and passes it to `fetch`, and every hook passes TanStack Query's signal through.
- **Every query that can return more than one taxon takes a `kingdom`.**
- **No network in unit tests.** Mock `fetch` with `vi.spyOn(globalThis, "fetch")`.
- **No app-specific code or data.** This package covers ALA's public services only.
- Relative imports end in `.js`, as Node's ESM resolution needs.

## Pull requests

1. Branch from `main` and keep each PR to one change.
2. Add or update tests for what you changed.
3. If the change affects people who use the package, add a changeset:

   ```sh
   pnpm changeset
   ```

   Pick `patch` for fixes, `minor` for new features or breaking changes while we're at 0.x, and write one or two plain sentences for the changelog.
4. Make sure `pnpm typecheck`, `pnpm test`, `pnpm build` and `pnpm lint:package` all pass. CI runs the same checks.

Maintainers review, merge and release. Releases go out through the Release workflow with npm provenance; see [Releasing](./README.md#releasing).

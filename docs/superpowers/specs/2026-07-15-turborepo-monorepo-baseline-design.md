# Turborepo Monorepo Baseline Design

## Objective

Turn the generated Yarn workspace into a maintainable Turborepo monorepo that can support continued Next.js and NestJS development. Preserve every existing file under `docs/` and add new documentation without replacing the current project documents.

## Scope

The baseline covers task orchestration, workspace dependency boundaries, independently built shared packages, reusable TypeScript conventions, local development, environment handling, linting, type checking, testing, and production builds. It does not add product features, a database, authentication, deployment infrastructure, or observability providers.

## Repository Architecture

The repository keeps Yarn 4 as the package and workspace manager. Turborepo becomes the task graph, cache, and parallel execution layer.

```text
fullstack-saas-lab/
├── apps/
│   ├── web/       # Next.js; consumes config, shared, and ui
│   └── api/       # NestJS; consumes config and shared
├── packages/
│   ├── config/    # Public business configuration shared by web and api
│   ├── shared/    # Platform-neutral types, schemas, constants, and utilities
│   └── ui/        # React presentation components consumed by web
├── docs/          # Existing project documents remain in place
├── turbo.json
└── package.json
```

Although all packages belong to the repository's shared layer, package dependencies remain capability-based. `config` and `shared` are consumed by both applications. `ui` is a reusable frontend package and is consumed only by `web`; the API must not depend on React.

## Package Boundaries

### `@fullstack-saas-lab/config`

Contains business-visible configuration such as pagination defaults, supported locales, limits, status mappings, and feature-rule defaults. Because the package is bundled into the browser, it must never contain secrets, database connection data, private service URLs, JWT keys, or server-only environment access.

### `@fullstack-saas-lab/shared`

Contains platform-neutral TypeScript types, schemas, enums, constants, and pure utilities. It must not import Next.js, NestJS, React, browser globals, or Node-only modules. This keeps the same exports safe in both browser and server runtimes.

### `@fullstack-saas-lab/ui`

Contains reusable React components. React and React DOM are peer dependencies so the Web application owns the runtime versions. The package may depend on `config` and `shared`, but those packages must not depend on `ui`.

## Package Build Contract

Each package has its own `src`, `dist`, `package.json`, and TypeScript configuration. The maintained `tsdown` library bundler produces `dist/index.mjs`, `dist/index.cjs`, declaration files, and source maps. Package exports use this exact contract:

```json
{
  "main": "./dist/index.cjs",
  "module": "./dist/index.mjs",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.mjs",
      "require": "./dist/index.cjs"
    }
  }
}
```

Package TypeScript uses `module: ESNext` and `moduleResolution: Bundler`; `ui` additionally uses `jsx: react-jsx`. The tsdown configuration keeps React, React DOM, and workspace dependencies external so the consumer resolves a single runtime copy. `ui` declares React and React DOM as peer dependencies. Applications must not import another workspace's `src` directory.

Workspace dependencies use the `workspace:*` protocol. These dependency declarations give Turborepo the graph needed to build packages before their application consumers.

Generated `dist` directories are ignored by Git and cached by Turborepo.

## Task Model

The root exposes consistent commands:

- `yarn dev`: run persistent development tasks for Web, API, and watched shared packages.
- `yarn build`: build dependencies before consumers and cache outputs.
- `yarn lint`: run non-mutating lint checks.
- `yarn lint:fix`: apply lint fixes explicitly.
- `yarn typecheck`: check every workspace without emitting application code.
- `yarn test`: run unit tests.
- `yarn test:e2e`: run API end-to-end tests separately.
- `yarn format` and `yarn format:check`: apply or verify formatting.
- `yarn clean`: remove generated outputs through workspace-owned clean tasks and Turbo cache cleanup.
- `yarn check:boundaries`: enforce workspace dependency and import boundaries.
- `yarn smoke:dev`: verify clean-checkout package bootstrapping and application readiness with bounded cleanup.
- `yarn verify:cache`: run two production builds and verify the second is served by Turbo's local cache.

Turborepo declares build outputs for `dist/**` and `.next/**`. Development and watch tasks are persistent and uncached. Lint, type checking, and tests depend on upstream package builds where package exports require generated declarations or JavaScript.

To make a clean checkout deterministic, the root development command first runs a one-time build of all packages, then starts package watchers and the two application servers through Turbo. A checkout with no `packages/*/dist` directories must therefore reach the watch/server phase without unresolved package entry points. `scripts/smoke-dev.mjs` removes only ignored build outputs, spawns `yarn dev`, waits up to 60 seconds for package bootstrap completion plus successful HTTP responses from Web port 3000 and API port 3001, then terminates the entire child-process group in both success and failure paths. Missing readiness, premature process exit, or cleanup failure produces a non-zero exit.

## Local Development and Networking

Next.js runs on port 3000. NestJS defaults to port 3001. The API exposes a global `/api` prefix and enables CORS for the configured Web origin. The Web application uses a rewrite so browser requests to `/api/*` can remain same-origin during local development. These changes are part of the baseline because the generated applications otherwise compete for port 3000 and cannot form a usable local full-stack development loop.

Configuration is documented through committed `.env.example` files. Real `.env*` files remain ignored. Nest environment values are loaded and validated at startup. Shared `config` remains static, public business configuration and does not replace application environment handling.

## TypeScript and Tooling Configuration

The root provides shared base settings, while each runtime keeps the module settings appropriate to its toolchain:

- Next.js keeps bundler-oriented resolution and no emit.
- NestJS keeps Node-compatible resolution, decorators, and build output.
- Shared runtime packages use the tsdown build contract.

The root configuration must not force browser-oriented module resolution onto NestJS. ESLint commands are non-mutating by default, and formatting fixes are separate from validation.

## Error Handling and Safety

Nest startup awaits `bootstrap` through an explicit rejection handler so startup failures produce a non-zero exit and no floating-promise lint warning. Environment validation fails fast with actionable messages. Broader API hardening such as global DTO behavior, graceful shutdown, and health endpoints remains follow-up work rather than part of this monorepo baseline.

No shared browser-consumable package may read secrets. Public and private configuration remain structurally separate.

## Verification Strategy

Configuration behavior is validated through executable workspace checks before implementation, then rerun after changes. Small package exports are consumed by both applications so build and type checks prove the workspace boundaries. The final gate is:

1. `yarn install --immutable` exits zero without unresolved peer dependency warnings;
2. `yarn lint` exits zero without modifying files;
3. `yarn typecheck` exits zero;
4. `yarn test` exits zero;
5. `yarn test:e2e --runInBand` exits zero in the normal Node development environment;
6. `yarn build` exits zero and creates all three package `dist` directories, the API `dist`, and the Web `.next` output;
7. `yarn turbo run build --dry=json` exits zero and reports package build tasks as dependencies of their application consumers;
8. `yarn verify:cache` exits zero after asserting the second of two unchanged builds reports all five workspace build tasks as cache hits;
9. `yarn smoke:dev` exits zero after proving package bootstrap and both application readiness checks within 60 seconds;
10. `yarn check:boundaries` exits zero;
11. the implementation begins by writing sorted `find docs -print` output to `/tmp/fullstack-saas-lab-docs-before.txt`; a final sorted inventory must contain every line from that snapshot, and `git diff --name-status -- docs` must contain no deleted or renamed paths.

The tracked documentation baseline that must remain present is:

```text
docs/00-roadmap.md
docs/01-requirements.md
docs/02-api-design.md
docs/03-database-design.md
docs/04-auth-permission.md
docs/05-deployment.md
docs/06-observability.md
docs/07-ai-assistant.md
```

`scripts/check-boundaries.mjs` is the executable dependency-boundary gate. It exits nonzero unless both application manifests declare `config` and `shared` as runtime dependencies using `workspace:*`, only the Web manifest depends on `ui`, and the API has no React or React DOM dependency. It scans first-party TypeScript/JavaScript sources and exits nonzero for cross-workspace `src` imports, React/React DOM imports in API, Node built-in imports in browser-consumable packages, or direct environment access in those packages. Root `lint`, `typecheck`, and CI verification invoke this gate so the rules cannot silently drift.

External font fetching is removed from the Web build so production builds do not depend on Google Fonts network availability.

## Non-goals

- No product-domain implementation beyond small package examples that prove the boundaries.
- No migration to pnpm or npm.
- No remote Turbo cache configuration.
- No Docker, Kubernetes, database, authentication, or cloud deployment implementation.
- No global API validation policy, graceful shutdown policy, or health endpoint.
- No deletion or replacement of existing files under `docs/`.

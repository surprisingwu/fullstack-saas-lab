# Turborepo Monorepo Baseline Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Convert the generated Yarn workspace into a maintainable Turborepo repository with independently built shared packages, deterministic local development, enforceable boundaries, and repeatable quality gates.

**Architecture:** Yarn 4 remains responsible for dependency and workspace linking while Turborepo owns the task graph and cache. `config` and `shared` are dual-runtime packages consumed by Web and API, `ui` is a React package consumed by Web, and every package builds ESM/CJS/type declarations into its own `dist` using the maintained tsdown bundler.

**Tech Stack:** Yarn 4, Turborepo, TypeScript 5.9, tsdown, Next.js 16, React 19, NestJS 11, Jest 30, Node test runner, ESLint 9, Prettier 3.

---

## File Map

**Root orchestration and policy**

- Modify `package.json`: Turbo-backed commands, root tooling dependencies, Node engine.
- Create `turbo.json`: task dependencies, outputs, environment inputs, persistence.
- Modify `tsconfig.json`: safe common TypeScript baseline without browser-only module rules.
- Create `eslint.config.mjs`: package-source linting and restricted imports.
- Create `.prettierrc.json` and `.prettierignore`: deterministic formatting policy.
- Modify `.gitignore`: safe environment and generated-output ignores.
- Create `.env.example`: documented root development defaults.

**Executable architecture checks**

- Create `scripts/lib/boundaries.mjs`: manifest and source-boundary validation.
- Create `scripts/check-boundaries.mjs`: boundary-check CLI.
- Create `scripts/check-boundaries.test.mjs`: Node tests for valid and invalid repository fixtures.
- Create `scripts/lib/dev-smoke.mjs` and `scripts/dev-smoke.test.mjs`: tested startup/readiness/cleanup behavior.
- Create `scripts/lib/turbo-cache.mjs` and `scripts/turbo-cache.test.mjs`: tested cache-summary verification.
- Create `scripts/smoke-dev.mjs`: bounded clean-checkout development startup check.
- Create `scripts/verify-turbo-cache.mjs`: two-build local-cache assertion.

**Shared runtime packages**

- Replace each `packages/*/package.json` with a complete package contract.
- Create each `packages/*/tsconfig.json` and native ESM `tsdown.config.mjs`.
- Create `packages/config/src/index.ts`, `packages/shared/src/index.ts`, and `packages/ui/src/index.tsx`.
- Create public-output tests under each `packages/*/test/`.

**Applications**

- Modify Web/API manifests to use `workspace:*` dependencies and consistent scripts.
- Modify Web/API TypeScript configuration to extend the root baseline.
- Modify `apps/web/next.config.ts` for the local API rewrite.
- Modify Web layout/page styles to remove network font fetching and prove package consumption.
- Create API environment validation and tests.
- Modify Nest bootstrap/module/controller/service and tests for ports, prefix, CORS, and shared package consumption.
- Add application `.env.example` files.

**Documentation**

- Update the approved design document from unmaintained tsup to maintained tsdown.
- Preserve every pre-implementation path under `docs/`; do not delete or rename any existing document.

## Locked Implementation Contract

The following choices are final so implementation does not require tool or API design decisions.

### Root scripts

`package.json` uses these exact scripts:

```json
{
  "scripts": {
    "dev": "yarn build:packages && turbo run dev",
    "build:packages": "turbo run build --filter='./packages/*'",
    "build": "turbo run build",
    "lint": "yarn check:boundaries && turbo run lint",
    "lint:fix": "turbo run lint:fix",
    "typecheck": "yarn check:boundaries && turbo run typecheck",
    "test": "node --test scripts/*.test.mjs && turbo run test",
    "test:e2e": "turbo run test:e2e --filter=api -- --runInBand",
    "format": "prettier --write .",
    "format:check": "prettier --check .",
    "clean": "turbo run clean && rimraf .turbo",
    "check:boundaries": "node scripts/check-boundaries.mjs",
    "smoke:dev": "node scripts/smoke-dev.mjs",
    "verify:cache": "node scripts/verify-turbo-cache.mjs"
  }
}
```

The root development dependencies are `turbo`, `tsdown`, `concurrently`, `eslint`, `@eslint/js`, `typescript-eslint`, `globals`, `prettier`, `rimraf`, and `typescript`. The root declares `engines.node: "^22.13.0 || >=24.0.0"`, matching the strictest active root tool requirement. tsdown stays on the latest compatible 0.21 release line.

### Turbo graph

`turbo.json` uses this exact shape:

```json
{
  "$schema": "https://turborepo.dev/schema.json",
  "ui": "stream",
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**", ".next/**", "!.next/cache/**"]
    },
    "dev": {
      "dependsOn": ["^build"],
      "cache": false,
      "persistent": true,
      "interruptible": true
    },
    "lint": { "dependsOn": ["^build"], "outputs": [] },
    "lint:fix": { "cache": false, "outputs": [] },
    "typecheck": { "dependsOn": ["^build"], "outputs": [] },
    "test": { "dependsOn": ["build"], "outputs": [] },
    "test:e2e": { "dependsOn": ["build"], "cache": false, "outputs": [] },
    "clean": { "cache": false },
    "web#build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**", ".next/**", "!.next/cache/**"],
      "env": ["API_INTERNAL_URL"],
      "inputs": ["$TURBO_DEFAULT$", ".env*", "$TURBO_ROOT$/.env*"]
    },
    "web#dev": {
      "dependsOn": ["^build"],
      "cache": false,
      "persistent": true,
      "interruptible": true,
      "env": ["API_INTERNAL_URL"],
      "inputs": ["$TURBO_DEFAULT$", ".env*", "$TURBO_ROOT$/.env*"]
    },
    "api#dev": {
      "dependsOn": ["^build"],
      "cache": false,
      "persistent": true,
      "interruptible": true,
      "env": ["PORT", "WEB_ORIGIN"],
      "inputs": ["$TURBO_DEFAULT$", ".env*", "$TURBO_ROOT$/.env*"]
    },
    "api#test:e2e": {
      "dependsOn": ["build"],
      "cache": false,
      "outputs": [],
      "env": ["PORT", "WEB_ORIGIN"],
      "inputs": ["$TURBO_DEFAULT$", ".env*", "$TURBO_ROOT$/.env*"]
    }
  }
}
```

### Package artifact contract

All three package manifests expose exactly:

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
  },
  "files": ["dist"],
  "sideEffects": false
}
```

Their scripts are exact:

```json
{
  "build": "tsdown --config-loader native && tsc -p tsconfig.build.json",
  "dev": "concurrently -k \"tsdown --config-loader native --watch --no-clean\" \"tsc -p tsconfig.build.json --watch --preserveWatchOutput\"",
  "lint": "eslint src test",
  "lint:fix": "eslint src test --fix",
  "typecheck": "tsc --noEmit",
  "test": "node --test test/*.test.mjs",
  "clean": "rimraf dist"
}
```

`tsdown.config.mjs` is identical except for the UI entry extension. Native ESM config avoids tsdown's optional TypeScript config-loader peer on supported Node versions:

```ts
import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm", "cjs"],
  outDir: "dist",
  fixedExtension: true,
  dts: false,
  sourcemap: true,
  clean: true,
  platform: "neutral",
  deps: { skipNodeModulesBundle: true }
});
```

UI uses `entry: ["src/index.tsx"]`. A separate `tsconfig.build.json` extends the package `tsconfig.json` and sets `noEmit: false`, `emitDeclarationOnly: true`, `declaration: true`, `declarationMap: true`, `outDir: "dist"`. Running tsdown first guarantees its production clean step cannot delete TypeScript declarations. Development always follows the root package bootstrap build and overrides tsdown with `--no-clean`, preventing the JavaScript watcher from racing with or deleting declaration watcher output.

Every public-output test must assert all six files exist: `index.mjs`, `index.mjs.map`, `index.cjs`, `index.cjs.map`, `index.d.ts`, and `index.d.ts.map`; import ESM; load CJS through `createRequire`; and assert the manifest's `types`, `import`, and `require` targets. The UI test also asserts the CJS bundle does not contain an embedded React implementation and renders through the consumer's React runtime.

### Shared public APIs

`config/src/index.ts` exports a deeply readonly `PUBLIC_APP_CONFIG` with exactly `name: "Fullstack SaaS Lab"`, `defaultPageSize: 20`, and `supportedLocales: ["zh-CN", "en-US"]`.

`shared/src/index.ts` exports:

```ts
export interface SuccessResponse<T> {
  readonly success: true;
  readonly data: T;
}

export function createSuccessResponse<T>(data: T): SuccessResponse<T> {
  return { success: true, data };
}
```

`ui/src/index.tsx` exports a typed Button accepting standard button attributes, defaulting `type` to `"button"`, forwarding remaining props, and rendering children.

### Workspace dependencies

- Web dependencies: `config: workspace:*`, `shared: workspace:*`, `ui: workspace:*`.
- API dependencies: `config: workspace:*`, `shared: workspace:*`, `@nestjs/config`.
- UI peer dependencies: the same React and React DOM major versions used by Web; development dependencies contain React, React DOM, and their types for compilation/tests.
- Config and shared have no runtime dependencies.
- API keeps `ts-loader` and adds explicit `webpack` as a dev dependency, eliminating Yarn's existing peer warning without relying on a transitive Nest CLI dependency.

### Environment and application behavior

`apps/api/src/config/env.ts` exports `validateEnv(input)` returning `{ PORT, WEB_ORIGIN }`. Defaults are `3001` and `http://localhost:3000`; `PORT` must be an integer from 1 through 65535; `WEB_ORIGIN` must parse as an HTTP(S) URL. `ConfigModule.forRoot({ isGlobal: true, validate: validateEnv })` is the only environment loader.

Nest sets prefix `/api`, enables CORS for the validated Web origin, and uses `bootstrap().catch(...)` to log and set `process.exitCode = 1`. `GET /api` preserves `Hello World!`; `GET /api/meta` returns `createSuccessResponse({ name, defaultPageSize, supportedLocales })` from public config.

Next rewrites `/api/:path*` to `${API_INTERNAL_URL ?? "http://localhost:3001"}/api/:path*`, removes every `next/font/google` import, and uses the system font stack. The page imports all three packages only by package name.

### Boundary algorithm

`checkRepository(root)` reads both application manifests and recursively scans first-party `.ts`, `.tsx`, `.js`, `.mjs`, and `.cjs` files outside ignored output/vendor directories. It rejects:

- missing required workspace manifest dependencies;
- `ui`, `react`, or `react-dom` in API dependencies/devDependencies/peerDependencies;
- package-name subpaths matching `@fullstack-saas-lab/(config|shared|ui)/src(?:/|$)`;
- relative imports which, after resolution from the importing file, enter another workspace's `src` directory;
- `react`/`react-dom` imports in API source;
- `node:` built-ins or bare Node built-in specifiers in `config`, `shared`, or `ui`;
- `process.env`, `import.meta.env`, or `Bun.env` in `config`, `shared`, or `ui`.

Both root `lint` and root `typecheck` invoke this executable gate before Turbo, as shown in the locked scripts above.

### Smoke/cache safety contract

Smoke cleanup is restricted to this literal allowlist: `packages/config/dist`, `packages/shared/dist`, `packages/ui/dist`, `apps/api/dist`, `apps/web/.next`. The script must refuse a path whose resolved location escapes the repository root or is not on the allowlist. It never enumerates or removes generic ignored paths.

Testable helper modules use dependency injection:

- `runDevSmoke({ root, spawn, fetch, now, delay, timeoutMs })` owns startup, readiness polling, timeout, premature-exit detection, and process-group cleanup in `finally`.
- `parseTurboSummary(text)` returns `{ cached, total, failed }` from Turbo's summary line.
- `verifyTurboCache({ runBuild })` calls the injected build twice and requires `{ cached: 5, total: 5, failed: 0 }` on the second run.

Unit tests cover readiness success, timeout, premature exit, cleanup after success, cleanup after failure, rejected non-allowlisted cleanup, valid cache summary, malformed summary, and incorrect cache counts. CLI files only wire real child processes/fetch/time into these tested helpers.

### Task 1: Snapshot protected docs and create failing architecture checks

**Files:**
- Create: `/tmp/fullstack-saas-lab-docs-before.txt`
- Create: `scripts/check-boundaries.test.mjs`

- [ ] **Step 1: Snapshot every current docs path before implementation**

Run: `find docs -print | sort > /tmp/fullstack-saas-lab-docs-before.txt`

Expected: the snapshot contains the existing eight project documents plus `docs/superpowers`, the approved design, and this plan.

- [ ] **Step 2: Write Node tests for dependency and source boundaries**

Cover these independent behaviors with temporary fixtures:

- valid manifests and sources return no violations;
- Web missing `config`, `shared`, or `ui` is rejected;
- API missing `config`/`shared`, or depending on React/`ui`, is rejected;
- imports containing `packages/*/src` are rejected;
- React imports in API are rejected;
- Node built-ins or environment access in `config`/`shared`/`ui` are rejected;
- both package subpath and resolved relative cross-workspace `src` imports are rejected.

- [ ] **Step 3: Run the boundary tests and verify RED**

Run: `node --test scripts/check-boundaries.test.mjs`

Expected: FAIL because `scripts/lib/boundaries.mjs` does not exist.

- [ ] **Step 4: Commit the red tests**

```bash
git add scripts/check-boundaries.test.mjs
git commit -m "test: define monorepo boundary rules"
```

### Task 2: Implement boundary enforcement and root task contract

**Files:**
- Create: `scripts/lib/boundaries.mjs`
- Create: `scripts/check-boundaries.mjs`
- Modify: `package.json`
- Create: `turbo.json`
- Modify: `tsconfig.json`
- Create: `eslint.config.mjs`
- Create: `.prettierrc.json`
- Create: `.prettierignore`
- Modify: `.gitignore`
- Create: `.env.example`
- Modify: `yarn.lock`

- [ ] **Step 1: Implement the minimal boundary library and CLI**

Export a pure `checkRepository(root)` function returning violation strings. The CLI prints violations and exits one, or prints a success line and exits zero.

- [ ] **Step 2: Run the boundary tests and verify GREEN**

Run: `node --test scripts/check-boundaries.test.mjs`

Expected: all fixture tests PASS.

- [ ] **Step 3: Verify the current repository fails the new boundary gate**

Run: `node scripts/check-boundaries.mjs`

Expected: FAIL because application manifests do not yet declare the workspace packages.

- [ ] **Step 4: Add Turborepo and maintained package-build tooling**

Run: `yarn add -D turbo tsdown concurrently eslint @eslint/js typescript-eslint globals prettier rimraf`

Add `engines.node "^22.13.0 || >=24.0.0"` and root scripts for `dev`, `build:packages`, `build`, `lint`, `lint:fix`, `typecheck`, `test`, `test:e2e`, `format`, `format:check`, `clean`, `check:boundaries`, `smoke:dev`, and `verify:cache`.

- [ ] **Step 5: Configure Turbo's task graph**

Use the exact locked task schema, including task-specific Web/API `.env*` inputs and env keys. Do not use global passthrough, so shared packages never receive application environment values.

- [ ] **Step 6: Add safe shared TypeScript, lint, formatting, ignore, and env baselines**

Keep the root TypeScript config runtime-neutral. Ignore `.env*` while allowing `.env.example`, ignore all package `dist`, and retain the existing docs and worktree rules.

- [ ] **Step 7: Install immutably and inspect the task schema**

Run: `yarn install --immutable && yarn turbo run build --dry=json`

Expected: install and Turbo schema parsing exit zero. The pre-existing webpack peer warning may remain until Task 5.

- [ ] **Step 8: Commit root orchestration**

```bash
git add package.json yarn.lock turbo.json tsconfig.json eslint.config.mjs .prettierrc.json .prettierignore .gitignore .env.example scripts
git commit -m "build: add turborepo task orchestration"
```

### Task 3: Build the shared config package with TDD

**Files:**
- Modify: `packages/config/package.json`
- Create: `packages/config/tsconfig.json`
- Create: `packages/config/tsdown.config.ts`
- Create: `packages/config/test/public-api.test.mjs`
- Create: `packages/config/src/index.ts`

- [ ] **Step 1: Write a failing public-output test**

The test dynamically imports `../dist/index.mjs` and asserts immutable public defaults for app name, default page size, and supported locales.

- [ ] **Step 2: Run the test and verify RED**

Run: `node --test packages/config/test/public-api.test.mjs`

Expected: FAIL because `dist/index.mjs` does not exist.

- [ ] **Step 3: Implement package metadata, build config, and minimal public configuration**

Use the locked manifest, TypeScript declaration build, and tsdown contract above without variation.

- [ ] **Step 4: Build and verify GREEN**

Run: `yarn workspace @fullstack-saas-lab/config build && yarn workspace @fullstack-saas-lab/config test`

Expected: the six locked artifacts exist; ESM import, CJS require, manifest targets, and public API assertions all pass.

- [ ] **Step 5: Commit config package**

```bash
git add packages/config
git commit -m "feat: build shared business config package"
```

### Task 4: Build shared utilities and UI packages with TDD

**Files:**
- Modify/Create: `packages/shared/package.json`, `tsconfig.json`, `tsdown.config.ts`, `test/public-api.test.mjs`, `src/index.ts`
- Modify/Create: `packages/ui/package.json`, `tsconfig.json`, `tsdown.config.ts`, `test/public-api.test.mjs`, `src/index.tsx`

- [ ] **Step 1: Write failing public-output tests**

`shared` asserts that `createSuccessResponse(data)` returns the typed success envelope. `ui` renders an exported Button with React DOM server and asserts its label and button type.

- [ ] **Step 2: Run both tests and verify RED**

Run: `node --test packages/shared/test/public-api.test.mjs packages/ui/test/public-api.test.mjs`

Expected: FAIL because both dist entry points are missing.

- [ ] **Step 3: Implement `shared` with a platform-neutral public API**

Add a generic response type and pure success-response helper. Do not import Node, browser, React, Nest, or Next APIs.

- [ ] **Step 4: Implement `ui` with React peer dependencies**

Add the locked accessible Button component. Declare React/React DOM peer dependencies and development types. UI has no workspace dependency because this minimal component does not import config/shared. Keep all dependencies external through the locked tsdown setting.

- [ ] **Step 5: Build and verify GREEN**

Run: `yarn workspace @fullstack-saas-lab/shared build && yarn workspace @fullstack-saas-lab/ui build && node --test packages/shared/test/public-api.test.mjs packages/ui/test/public-api.test.mjs`

Expected: both packages build dual formats and both tests PASS.

- [ ] **Step 6: Run boundary checks**

Run: `node --test scripts/check-boundaries.test.mjs && node scripts/check-boundaries.mjs`

Expected: fixture tests pass; repository gate still fails only because apps are not wired yet.

- [ ] **Step 7: Commit shared packages**

```bash
git add packages/shared packages/ui yarn.lock
git commit -m "feat: build shared utilities and ui packages"
```

### Task 5: Wire and harden the Nest application with TDD

**Files:**
- Modify: `apps/api/package.json`
- Modify: `apps/api/tsconfig.json`
- Modify: `apps/api/eslint.config.mjs`
- Create: `apps/api/.env.example`
- Create: `apps/api/src/config/env.spec.ts`
- Create: `apps/api/src/config/env.ts`
- Modify: `apps/api/src/main.ts`
- Modify: `apps/api/src/app.module.ts`
- Modify: `apps/api/src/app.controller.ts`
- Modify: `apps/api/src/app.service.ts`
- Modify: `apps/api/src/app.controller.spec.ts`
- Modify: `apps/api/test/app.e2e-spec.ts`

- [ ] **Step 1: Write failing environment-validation tests**

Test default port 3001 and Web origin, valid overrides, and rejection of an invalid port/origin.

- [ ] **Step 2: Write failing controller/service tests for shared package consumption**

Specify a metadata response built from public config and `createSuccessResponse`, while preserving the generated hello behavior.

- [ ] **Step 3: Run focused tests and verify RED**

Run: `yarn workspace api test --runInBand`

Expected: FAIL because environment validation and metadata behavior do not exist.

- [ ] **Step 4: Add workspace and runtime dependencies**

Add `@fullstack-saas-lab/config` and `@fullstack-saas-lab/shared` with `workspace:*`, add `@nestjs/config`, add `dev`, `typecheck`, `lint:fix`, and `clean` scripts, make `lint` non-mutating, and add `webpack` explicitly to satisfy the retained `ts-loader` peer dependency.

- [ ] **Step 5: Implement validated configuration and bootstrap**

Default API to 3001, use `/api`, configure CORS from validated Web origin, and terminate startup through an explicit rejection handler. Load validated environment configuration globally.

- [ ] **Step 6: Implement metadata behavior and update E2E paths**

Consume both shared runtime packages through their public package names. Update E2E requests for the `/api` prefix.

- [ ] **Step 7: Verify GREEN**

Run: `yarn workspace api lint && yarn workspace api typecheck && yarn workspace api test --runInBand && yarn workspace api build`

Expected: all commands exit zero with no floating-promise warning.

- [ ] **Step 8: Commit API integration**

```bash
git add apps/api package.json yarn.lock
git commit -m "feat: integrate api with shared workspaces"
```

### Task 6: Wire the Next application and reusable UI

**Files:**
- Modify: `apps/web/package.json`
- Modify: `apps/web/tsconfig.json`
- Create: `apps/web/.env.example`
- Modify: `apps/web/next.config.ts`
- Modify: `apps/web/src/app/layout.tsx`
- Modify: `apps/web/src/app/page.tsx`
- Modify: `apps/web/src/app/globals.css`
- Create: `apps/web/test/workspace-integration.test.mjs`

- [ ] **Step 1: Write deterministic failing Web integration tests**

The static Node test asserts `page.tsx` imports config/shared/ui by package name, `next.config.ts` contains the exact API rewrite/default, and the Web source tree contains no `next/font/google` import.

- [ ] **Step 2: Run the Web integration test and verify RED**

Run: `node --test apps/web/test/workspace-integration.test.mjs`

Expected: FAIL on all three missing integration behaviors in the generated Web scaffold.

- [ ] **Step 3: Add workspace dependencies and standard scripts**

Add `config`, `shared`, and `ui` as `workspace:*`; use exact scripts `typecheck: tsc --noEmit`, `lint:fix: eslint --fix`, `test: node --test test/*.test.mjs`, and `clean: rimraf .next`.

- [ ] **Step 4: Implement local API rewrite and offline-safe layout**

Rewrite `/api/:path*` to the validated/default API origin. Remove `next/font/google` so builds do not require Google network access. Use a system font stack.

- [ ] **Step 5: Consume all three public package APIs from the page**

Render public application configuration, a success-envelope example, and the shared Button without importing package source paths.

- [ ] **Step 6: Verify GREEN**

Run: `yarn workspace web test && yarn workspace web lint && yarn workspace web typecheck && yarn workspace web build`

Expected: all commands exit zero without external font requests.

- [ ] **Step 7: Verify the repository boundary gate turns GREEN**

Run: `node scripts/check-boundaries.mjs`

Expected: PASS because both applications now declare and consume the allowed workspace packages.

- [ ] **Step 8: Commit Web integration**

```bash
git add apps/web package.json yarn.lock
git commit -m "feat: integrate web with shared workspaces"
```

### Task 7: Add deterministic development and cache smoke checks

**Files:**
- Create: `scripts/lib/dev-smoke.mjs`
- Create: `scripts/dev-smoke.test.mjs`
- Create: `scripts/lib/turbo-cache.mjs`
- Create: `scripts/turbo-cache.test.mjs`
- Create: `scripts/smoke-dev.mjs`
- Create: `scripts/verify-turbo-cache.mjs`
- Modify: `package.json`

- [ ] **Step 1: Write helper tests first**

Create the readiness/timeout/exit/cleanup/allowlist and cache parser/count tests listed in the locked safety contract.

- [ ] **Step 2: Run both suites and verify RED independently**

Run: `node --test scripts/dev-smoke.test.mjs`

Expected: FAIL because `scripts/lib/dev-smoke.mjs` does not exist.

Run: `node --test scripts/turbo-cache.test.mjs`

Expected: FAIL because `scripts/lib/turbo-cache.mjs` does not exist.

- [ ] **Step 3: Implement bounded development smoke check**

Remove only ignored generated outputs, spawn `yarn dev` as a child process group, wait up to 60 seconds for package bootstrap plus HTTP 200 responses from Web and API, and always terminate children. Preserve captured logs on failure.

- [ ] **Step 4: Implement deterministic cache verification**

Run `turbo run build` twice with stream output. Assert the second unchanged run reports five cached workspace build tasks and zero failures.

- [ ] **Step 5: Verify helper tests GREEN**

Run: `node --test scripts/dev-smoke.test.mjs scripts/turbo-cache.test.mjs`

Expected: every safety and parsing test passes.

- [ ] **Step 6: Verify cache and task graph with machine assertions**

Create a Node assertion in the cache test/CLI that parses `yarn turbo run build --dry=json` and requires the Web dependencies `config`, `shared`, `ui`, and API dependencies `config`, `shared`, each through their build task. Run: `yarn verify:cache`.

Expected: graph assertion exits zero and the second build reports exactly five of five cached, zero failed.

- [ ] **Step 7: Verify development startup in a port-capable environment**

Run: `yarn smoke:dev`

Expected: package bootstrap completes, Web and API return HTTP 200, all child processes are terminated, exit zero.

- [ ] **Step 8: Commit smoke tooling**

```bash
git add scripts package.json
git commit -m "test: add monorepo smoke verification"
```

### Task 8: Full verification and documentation preservation

**Files:**
- Modify: `docs/superpowers/specs/2026-07-15-turborepo-monorepo-baseline-design.md`
- Modify: `docs/superpowers/plans/2026-07-16-turborepo-monorepo-baseline.md` only to mark completed checkboxes if desired

- [ ] **Step 1: Run immutable installation and peer validation**

Run: `yarn install --immutable && yarn explain peer-requirements > /tmp/fullstack-saas-lab-peers.txt && ! grep -q '✘' /tmp/fullstack-saas-lab-peers.txt`

Expected: install exits zero and no workspace-owned peer requirement is marked unmet.

- [ ] **Step 2: Run every quality gate**

Run: `yarn check:boundaries && yarn lint && yarn typecheck && yarn test && yarn build && node -e "const fs=require('node:fs'); for (const path of ['packages/config/dist','packages/shared/dist','packages/ui/dist','apps/api/dist','apps/web/.next']) if (!fs.existsSync(path)) throw new Error('Missing output: '+path)" && yarn verify:cache`

Expected: every command exits zero, with no lint errors or warnings.

- [ ] **Step 3: Run API E2E and development smoke checks**

Run: `yarn test:e2e && yarn smoke:dev`

Expected: both commands exit zero in the normal port-capable development environment.

- [ ] **Step 4: Prove docs preservation**

Run: `find docs -print | sort > /tmp/fullstack-saas-lab-docs-after.txt && comm -23 /tmp/fullstack-saas-lab-docs-before.txt /tmp/fullstack-saas-lab-docs-after.txt && git diff --name-status -- docs`

Expected: `comm` prints nothing. Additionally run `git diff --name-status -- docs | node -e "let s=''; process.stdin.on('data',d=>s+=d).on('end',()=>{if(/^(D|R)[0-9]*\t/m.test(s)){console.error(s);process.exit(1)}})"`; it must exit zero.

- [ ] **Step 5: Inspect final repository state**

Run: `git diff --check && git status --short && git log --oneline --decorate -10`

Expected: no whitespace errors; only intentional uncommitted plan-status edits, if any.

- [ ] **Step 6: Commit final documentation/tool adjustment**

```bash
git add docs package.json yarn.lock
git commit -m "docs: finalize turborepo maintenance baseline"
```

- [ ] **Step 7: Request final code review**

Use `superpowers:requesting-code-review` against the design, implementation plan, and complete branch diff. Resolve all high-confidence blocking findings, then rerun the complete quality gate before reporting completion.

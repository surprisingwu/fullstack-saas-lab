import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

import { checkRepository } from "./lib/boundaries.mjs";

const names = {
  config: "@fullstack-saas-lab/config",
  shared: "@fullstack-saas-lab/shared",
  ui: "@fullstack-saas-lab/ui",
};

async function createRepository({
  web = {},
  api = {},
  webDevDependencies = {},
  apiDevDependencies = {},
  sources = {},
} = {}) {
  const root = await mkdtemp(path.join(tmpdir(), "monorepo-boundaries-"));
  const manifests = {
    web: {
      name: "web",
      dependencies: {
        [names.config]: "workspace:*",
        [names.shared]: "workspace:*",
        [names.ui]: "workspace:*",
        ...web,
      },
      devDependencies: webDevDependencies,
    },
    api: {
      name: "api",
      dependencies: {
        [names.config]: "workspace:*",
        [names.shared]: "workspace:*",
        ...api,
      },
      devDependencies: apiDevDependencies,
    },
    config: { name: names.config },
    shared: { name: names.shared },
    ui: { name: names.ui },
  };

  for (const [workspace, manifest] of Object.entries(manifests)) {
    const base =
      workspace === "web" || workspace === "api" ? "apps" : "packages";
    await mkdir(path.join(root, base, workspace, "src"), { recursive: true });
    await writeFile(
      path.join(root, base, workspace, "package.json"),
      JSON.stringify(manifest),
    );
    await writeFile(
      path.join(root, base, workspace, "src/index.ts"),
      sources[workspace] ?? "export {};\n",
    );
    if (base === "packages") {
      await mkdir(path.join(root, base, workspace, "test"), {
        recursive: true,
      });
      await writeFile(
        path.join(root, base, workspace, "test/public-api.test.mjs"),
        'import assert from "node:assert/strict";\nassert.ok(true);\n',
      );
    }
  }

  return root;
}

async function withRepository(options, assertion) {
  const root = await createRepository(options);
  try {
    await assertion(await checkRepository(root));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

test("accepts the intended workspace dependency graph", async () => {
  await withRepository({}, (violations) => assert.deepEqual(violations, []));
});

test("requires application workspace dependencies", async () => {
  await withRepository({ web: { [names.ui]: undefined } }, (violations) =>
    assert.ok(
      violations.some((item) =>
        item.includes(`web must depend on ${names.ui}`),
      ),
    ),
  );
});

test("requires runtime workspace dependencies with the workspace protocol", async () => {
  await withRepository({ web: { [names.ui]: "^1.0.0" } }, (violations) =>
    assert.ok(
      violations.some((item) =>
        item.includes(`web must depend on ${names.ui} via workspace:*`),
      ),
    ),
  );
  await withRepository(
    {
      api: { [names.shared]: undefined },
      apiDevDependencies: { [names.shared]: "workspace:*" },
    },
    (violations) =>
      assert.ok(
        violations.some((item) =>
          item.includes(`api must depend on ${names.shared} via workspace:*`),
        ),
      ),
  );
});

test("rejects frontend dependencies in the API", async () => {
  await withRepository(
    { api: { react: "19", [names.ui]: "workspace:*" } },
    (violations) => {
      assert.ok(
        violations.some((item) =>
          item.includes("api must not depend on react"),
        ),
      );
      assert.ok(
        violations.some((item) =>
          item.includes(`api must not depend on ${names.ui}`),
        ),
      );
    },
  );
});

test("rejects package-name and relative cross-workspace source imports", async () => {
  await withRepository(
    {
      sources: {
        web: `import "@fullstack-saas-lab/shared/src/private";\nimport "../../../packages/config/src/index";\n`,
      },
    },
    (violations) =>
      assert.equal(
        violations.filter((item) => item.includes("workspace src")).length,
        2,
      ),
  );
});

test("rejects React imports in API source", async () => {
  await withRepository(
    { sources: { api: `import React from "react";\n` } },
    (violations) =>
      assert.ok(
        violations.some((item) =>
          item.includes("api source must not import react"),
        ),
      ),
  );
});

test("rejects react-dom imports in API source", async () => {
  await withRepository(
    { sources: { api: `import "react-dom/server";\n` } },
    (violations) =>
      assert.ok(
        violations.some((item) =>
          item.includes("api source must not import react-dom"),
        ),
      ),
  );
});

test("rejects Node built-ins and environment access in browser packages", async () => {
  for (const workspace of ["config", "shared", "ui"]) {
    await withRepository(
      {
        sources: {
          [workspace]: `import "node:fs";\nconsole.log(process.env.SECRET, import.meta.env, Bun.env);\n`,
        },
      },
      (violations) => {
        assert.ok(violations.some((item) => item.includes("Node built-in")));
        assert.ok(
          violations.some((item) => item.includes("environment access")),
        );
      },
    );
  }
});

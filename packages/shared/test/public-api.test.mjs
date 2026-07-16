import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const artifacts = [
  "index.mjs",
  "index.mjs.map",
  "index.cjs",
  "index.cjs.map",
  "index.d.ts",
  "index.d.ts.map",
];

test("publishes the complete dual-format artifact contract", async () => {
  await Promise.all(
    artifacts.map((file) =>
      access(new URL(`../dist/${file}`, import.meta.url)),
    ),
  );
  const manifest = JSON.parse(
    await readFile(new URL("../package.json", import.meta.url), "utf8"),
  );
  assert.deepEqual(manifest.exports["."], {
    types: "./dist/index.d.ts",
    import: "./dist/index.mjs",
    require: "./dist/index.cjs",
  });
});

test("creates the same success response through ESM and CJS", async () => {
  const esm = await import("../dist/index.mjs");
  const cjs = require("../dist/index.cjs");
  assert.deepEqual(esm.createSuccessResponse({ id: 1 }), {
    success: true,
    data: { id: 1 },
  });
  assert.deepEqual(cjs.createSuccessResponse("ok"), {
    success: true,
    data: "ok",
  });
});

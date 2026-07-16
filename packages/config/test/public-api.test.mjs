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
  assert.equal(manifest.exports["."].types, "./dist/index.d.ts");
  assert.equal(manifest.exports["."].import, "./dist/index.mjs");
  assert.equal(manifest.exports["."].require, "./dist/index.cjs");
});

test("exports immutable public business defaults through ESM and CJS", async () => {
  const esm = await import("../dist/index.mjs");
  const cjs = require("../dist/index.cjs");
  const expected = {
    name: "Fullstack SaaS Lab",
    defaultPageSize: 20,
    supportedLocales: ["zh-CN", "en-US"],
  };
  assert.deepEqual(esm.PUBLIC_APP_CONFIG, expected);
  assert.deepEqual(cjs.PUBLIC_APP_CONFIG, expected);
  assert.ok(Object.isFrozen(esm.PUBLIC_APP_CONFIG));
});

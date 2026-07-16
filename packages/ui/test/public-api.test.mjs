import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const require = createRequire(import.meta.url);
const artifacts = [
  "index.mjs",
  "index.mjs.map",
  "index.cjs",
  "index.cjs.map",
  "index.d.ts",
  "index.d.ts.map",
];

test("publishes dual formats without embedding React", async () => {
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
  const cjsBundle = await readFile(
    new URL("../dist/index.cjs", import.meta.url),
    "utf8",
  );
  assert.match(cjsBundle, /require\(["']react\/jsx-runtime["']\)/);
  assert.doesNotMatch(cjsBundle, /react\.production|minified React error/i);
});

test("renders the Button through ESM and CJS", async () => {
  const esm = await import("../dist/index.mjs");
  const cjs = require("../dist/index.cjs");
  assert.equal(
    renderToStaticMarkup(React.createElement(esm.Button, null, "Save")),
    '<button type="button">Save</button>',
  );
  assert.equal(
    renderToStaticMarkup(
      React.createElement(cjs.Button, { type: "submit" }, "Send"),
    ),
    '<button type="submit">Send</button>',
  );
});

import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("the home page consumes all shared packages by public name", async () => {
  const page = await readFile(path.join(root, "src/app/page.tsx"), "utf8");
  for (const name of ["config", "shared", "ui"]) {
    assert.match(page, new RegExp(`from ["']@fullstack-saas-lab/${name}["']`));
  }
});

test("Next proxies same-origin API requests to the API service", async () => {
  const config = await readFile(path.join(root, "next.config.ts"), "utf8");
  assert.match(config, /API_INTERNAL_URL/);
  assert.match(config, /http:\/\/localhost:3001/);
  assert.match(config, /source:\s*["']\/api\/:path\*["']/);
});

test("Web production source has no network font dependency", async () => {
  const appDirectory = path.join(root, "src/app");
  const files = await readdir(appDirectory);
  const contents = await Promise.all(
    files
      .filter((file) => /\.(?:ts|tsx)$/.test(file))
      .map((file) => readFile(path.join(appDirectory, file), "utf8")),
  );
  assert.ok(contents.every((content) => !content.includes("next/font/google")));
});

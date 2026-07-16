#!/usr/bin/env node
import { execFile } from "node:child_process";
import { promisify } from "node:util";

import { assertTurboGraph, verifyTurboCache } from "./lib/turbo-cache.mjs";

const execFileAsync = promisify(execFile);

async function runBuild() {
  const { stdout, stderr } = await execFileAsync("yarn", ["build"], {
    cwd: process.cwd(),
    maxBuffer: 20 * 1024 * 1024,
  });
  const output = `${stdout}\n${stderr}`;
  process.stdout.write(output);
  return output;
}

const { stdout: graphJson } = await execFileAsync(
  "yarn",
  ["turbo", "run", "build", "--dry=json"],
  {
    cwd: process.cwd(),
    maxBuffer: 20 * 1024 * 1024,
  },
);
assertTurboGraph(JSON.parse(graphJson));
await verifyTurboCache({ runBuild });
console.log("Turbo cache verification passed.");

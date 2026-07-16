#!/usr/bin/env node
import { spawn as spawnChild } from "node:child_process";
import process from "node:process";

import { runDevSmoke } from "./lib/dev-smoke.mjs";

function spawn(command, args, options) {
  const child = spawnChild(command, args, {
    ...options,
    detached: process.platform !== "win32",
    stdio: ["ignore", "pipe", "pipe"],
  });
  const killChild = child.kill.bind(child);
  child.isProcessGroupAlive = () => {
    if (process.platform === "win32" || !child.pid) {
      return child.exitCode === null && child.signalCode === null;
    }
    try {
      process.kill(-child.pid, 0);
      return true;
    } catch (error) {
      return error?.code !== "ESRCH";
    }
  };
  child.kill = (signal) => {
    if (process.platform !== "win32" && child.pid) {
      try {
        process.kill(-child.pid, signal);
        return true;
      } catch {
        return killChild(signal);
      }
    }
    return killChild(signal);
  };
  child.stdout?.pipe(process.stdout);
  child.stderr?.pipe(process.stderr);
  return child;
}

await runDevSmoke({ root: process.cwd(), spawn, fetch: globalThis.fetch });
console.log("Development smoke test passed.");

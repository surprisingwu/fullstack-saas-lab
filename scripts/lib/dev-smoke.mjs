import { rm } from "node:fs/promises";
import path from "node:path";

const outputPaths = [
  "packages/config/dist",
  "packages/shared/dist",
  "packages/ui/dist",
  "apps/api/dist",
  "apps/web/.next",
];

export function assertSafeCleanupPath(root, candidate) {
  const resolvedRoot = path.resolve(root);
  const resolvedCandidate = path.resolve(candidate);
  if (!resolvedCandidate.startsWith(`${resolvedRoot}${path.sep}`)) {
    throw new Error(`Cleanup path escapes repository: ${resolvedCandidate}`);
  }
  const allowed = new Set(outputPaths.map((item) => path.resolve(root, item)));
  if (!allowed.has(resolvedCandidate)) {
    throw new Error(
      `Cleanup path is not on the allowlist: ${resolvedCandidate}`,
    );
  }
}

export async function cleanupBuildOutputs(root) {
  for (const relative of outputPaths) {
    const target = path.resolve(root, relative);
    assertSafeCleanupPath(root, target);
    await rm(target, { recursive: true, force: true });
  }
}

export async function runDevSmoke({
  root,
  spawn,
  fetch,
  now = Date.now,
  delay = (milliseconds) =>
    new Promise((resolve) => setTimeout(resolve, milliseconds)),
  timeoutMs = 60_000,
  cleanupTimeoutMs = 2_000,
  cleanup = cleanupBuildOutputs,
}) {
  await cleanup(root);
  const child = spawn("yarn", ["dev"], { cwd: root });
  let output = "";
  let exit;
  child.stdout?.on("data", (data) => {
    output += String(data);
  });
  child.stderr?.on("data", (data) => {
    output += String(data);
  });
  child.on("exit", (code, signal) => {
    exit = { code, signal };
  });
  const startedAt = now();

  try {
    while (now() - startedAt <= timeoutMs) {
      if (exit)
        throw new Error(
          `Development process exited before readiness (${exit.code ?? exit.signal})\n${output}`,
        );
      if (
        output.includes("Tasks:    3 successful") ||
        output.includes("Tasks: 3 successful")
      ) {
        try {
          const [web, api] = await Promise.all([
            fetch("http://127.0.0.1:3000"),
            fetch("http://127.0.0.1:3000/api/meta"),
          ]);
          if (web.ok && api.ok) return;
        } catch {
          // Services can reject connections while their watchers are still starting.
        }
      }
      await delay(250);
    }
    throw new Error(
      `Development smoke test timed out after ${timeoutMs}ms\n${output}`,
    );
  } finally {
    const isProcessGroupAlive = () => child.isProcessGroupAlive?.() ?? !exit;
    const waitForProcessGroupExit = async () => {
      const intervalMs = Math.min(50, cleanupTimeoutMs);
      for (let elapsed = 0; elapsed <= cleanupTimeoutMs;) {
        if (!isProcessGroupAlive()) return true;
        const remaining = cleanupTimeoutMs - elapsed;
        if (remaining <= 0) break;
        const waitMs = Math.min(intervalMs, remaining);
        await delay(waitMs);
        elapsed += waitMs;
      }
      return !isProcessGroupAlive();
    };

    if (isProcessGroupAlive()) {
      child.kill("SIGTERM");
      if (!(await waitForProcessGroupExit())) {
        child.kill("SIGKILL");
        if (!(await waitForProcessGroupExit())) {
          throw new Error("failed to stop development process group");
        }
      }
    }
  }
}

import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import test from "node:test";

import { assertSafeCleanupPath, runDevSmoke } from "./lib/dev-smoke.mjs";

class FakeChild extends EventEmitter {
  stdout = new EventEmitter();
  stderr = new EventEmitter();
  killedWith = [];
  groupAlive = true;
  isProcessGroupAlive() {
    return this.groupAlive;
  }
  kill(signal) {
    this.killedWith.push(signal);
    this.groupAlive = false;
    this.emit("exit", 0, signal);
    return true;
  }
}

test("cleanup only accepts the literal generated-output allowlist", () => {
  const root = "/repo";
  assert.doesNotThrow(() =>
    assertSafeCleanupPath(root, "/repo/packages/config/dist"),
  );
  assert.throws(() => assertSafeCleanupPath(root, "/repo/.env"), /allowlist/);
  assert.throws(
    () => assertSafeCleanupPath(root, "/repo/../outside"),
    /repository/,
  );
});

test("dev smoke resolves after bootstrap and both readiness checks, then cleans up", async () => {
  const child = new FakeChild();
  const requestedUrls = [];
  const result = runDevSmoke({
    root: "/repo",
    spawn: () => {
      queueMicrotask(() =>
        child.stdout.emit("data", Buffer.from("Tasks: 3 successful")),
      );
      return child;
    },
    fetch: async (url) => {
      requestedUrls.push(url);
      return { ok: true };
    },
    delay: () => new Promise((resolve) => setImmediate(resolve)),
    now: (() => {
      let value = 0;
      return () => ++value;
    })(),
    timeoutMs: 20,
    cleanup: async () => {},
  });
  await result;
  assert.deepEqual(requestedUrls, [
    "http://127.0.0.1:3000",
    "http://127.0.0.1:3000/api/meta",
  ]);
  assert.deepEqual(child.killedWith, ["SIGTERM"]);
});

test("dev smoke escalates to SIGKILL when SIGTERM is ignored", async () => {
  const child = new FakeChild();
  child.kill = function (signal) {
    this.killedWith.push(signal);
    if (signal === "SIGKILL") {
      this.groupAlive = false;
      this.emit("exit", null, signal);
    }
    return true;
  };

  await runDevSmoke({
    root: "/repo",
    spawn: () => {
      queueMicrotask(() =>
        child.stdout.emit("data", Buffer.from("Tasks: 3 successful")),
      );
      return child;
    },
    fetch: async () => ({ ok: true }),
    delay: () => new Promise((resolve) => setImmediate(resolve)),
    now: (() => {
      let value = 0;
      return () => ++value;
    })(),
    timeoutMs: 20,
    cleanupTimeoutMs: 1,
    cleanup: async () => {},
  });

  assert.deepEqual(child.killedWith, ["SIGTERM", "SIGKILL"]);
});

test("dev smoke kills a surviving process group after the parent exits", async () => {
  const child = new FakeChild();
  child.kill = function (signal) {
    this.killedWith.push(signal);
    if (signal === "SIGTERM") this.emit("exit", 0, signal);
    if (signal === "SIGKILL") this.groupAlive = false;
    return true;
  };

  await runDevSmoke({
    root: "/repo",
    spawn: () => {
      queueMicrotask(() =>
        child.stdout.emit("data", Buffer.from("Tasks: 3 successful")),
      );
      return child;
    },
    fetch: async () => ({ ok: true }),
    delay: () => new Promise((resolve) => setImmediate(resolve)),
    now: (() => {
      let value = 0;
      return () => ++value;
    })(),
    timeoutMs: 20,
    cleanupTimeoutMs: 1,
    cleanup: async () => {},
  });

  assert.deepEqual(child.killedWith, ["SIGTERM", "SIGKILL"]);
});

test("dev smoke reports a process group that survives SIGKILL", async () => {
  const child = new FakeChild();
  child.kill = function (signal) {
    this.killedWith.push(signal);
    return true;
  };

  await assert.rejects(
    runDevSmoke({
      root: "/repo",
      spawn: () => {
        queueMicrotask(() =>
          child.stdout.emit("data", Buffer.from("Tasks: 3 successful")),
        );
        return child;
      },
      fetch: async () => ({ ok: true }),
      delay: () => new Promise((resolve) => setImmediate(resolve)),
      now: (() => {
        let value = 0;
        return () => ++value;
      })(),
      timeoutMs: 20,
      cleanupTimeoutMs: 1,
      cleanup: async () => {},
    }),
    /failed to stop development process group/,
  );
  assert.deepEqual(child.killedWith, ["SIGTERM", "SIGKILL"]);
});

test("dev smoke rejects timeout and still cleans up", async () => {
  const child = new FakeChild();
  await assert.rejects(
    runDevSmoke({
      root: "/repo",
      spawn: () => child,
      fetch: async () => ({ ok: false }),
      delay: () => new Promise((resolve) => setImmediate(resolve)),
      now: (() => {
        let value = 0;
        return () => (value += 10);
      })(),
      timeoutMs: 15,
      cleanup: async () => {},
    }),
    /timed out/,
  );
  assert.deepEqual(child.killedWith, ["SIGTERM"]);
});

test("dev smoke rejects premature process exit", async () => {
  const child = new FakeChild();
  const result = runDevSmoke({
    root: "/repo",
    spawn: () => {
      queueMicrotask(() => child.emit("exit", 1, null));
      return child;
    },
    fetch: async () => ({ ok: false }),
    delay: () => new Promise((resolve) => setImmediate(resolve)),
    now: (() => {
      let value = 0;
      return () => ++value;
    })(),
    timeoutMs: 20,
    cleanup: async () => {},
  });
  await assert.rejects(result, /exited before readiness/);
});

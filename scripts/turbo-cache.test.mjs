import assert from "node:assert/strict";
import test from "node:test";

import {
  assertTurboGraph,
  parseTurboSummary,
  verifyTurboCache,
} from "./lib/turbo-cache.mjs";

test("requires the intended application build dependencies", () => {
  const graph = {
    tasks: [
      {
        taskId: "web#build",
        dependencies: [
          "@fullstack-saas-lab/config#build",
          "@fullstack-saas-lab/shared#build",
          "@fullstack-saas-lab/ui#build",
        ],
      },
      {
        taskId: "api#build",
        dependencies: [
          "@fullstack-saas-lab/config#build",
          "@fullstack-saas-lab/shared#build",
        ],
      },
    ],
  };
  assert.doesNotThrow(() => assertTurboGraph(graph));
  assert.throws(
    () =>
      assertTurboGraph({ tasks: [{ taskId: "web#build", dependencies: [] }] }),
    /graph/,
  );
});

test("parses Turbo cache and failure summaries", () => {
  assert.deepEqual(parseTurboSummary("Cached: 5 cached, 5 total\n"), {
    cached: 5,
    total: 5,
    failed: 0,
  });
  assert.deepEqual(
    parseTurboSummary("Cached: 3 cached, 5 total\nFailed: web#build"),
    {
      cached: 3,
      total: 5,
      failed: 1,
    },
  );
  assert.throws(() => parseTurboSummary("no summary"), /summary/);
});

test("requires exactly five cache hits on the second unchanged build", async () => {
  let calls = 0;
  await verifyTurboCache({
    runBuild: async () => {
      calls += 1;
      return calls === 1
        ? "Cached: 0 cached, 5 total"
        : "Cached: 5 cached, 5 total";
    },
  });
  assert.equal(calls, 2);

  await assert.rejects(
    verifyTurboCache({ runBuild: async () => "Cached: 4 cached, 5 total" }),
    /five cached build tasks/,
  );
});

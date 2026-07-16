export function parseTurboSummary(text) {
  const cache = text.match(/Cached:\s+(\d+) cached,\s+(\d+) total/);
  if (!cache) throw new Error("Turbo cache summary was not found");
  return {
    cached: Number(cache[1]),
    total: Number(cache[2]),
    failed: /Failed:\s+\S/.test(text) ? 1 : 0,
  };
}

export function assertTurboGraph(graph) {
  const tasks = new Map(
    graph.tasks?.map((task) => [task.taskId, task.dependencies]) ?? [],
  );
  const expected = new Map([
    [
      "web#build",
      [
        "@fullstack-saas-lab/config#build",
        "@fullstack-saas-lab/shared#build",
        "@fullstack-saas-lab/ui#build",
      ],
    ],
    [
      "api#build",
      ["@fullstack-saas-lab/config#build", "@fullstack-saas-lab/shared#build"],
    ],
  ]);
  for (const [task, dependencies] of expected) {
    const actual = new Set(tasks.get(task) ?? []);
    if (!dependencies.every((dependency) => actual.has(dependency))) {
      throw new Error(`Turbo graph is missing dependencies for ${task}`);
    }
  }
}

export async function verifyTurboCache({ runBuild }) {
  await runBuild();
  const second = parseTurboSummary(await runBuild());
  if (second.cached !== 5 || second.total !== 5 || second.failed !== 0) {
    throw new Error(
      `Expected five cached build tasks and no failures, received ${JSON.stringify(second)}`,
    );
  }
}

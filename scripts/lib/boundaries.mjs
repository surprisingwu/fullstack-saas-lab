import { builtinModules } from "node:module";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

const packageNames = {
  config: "@fullstack-saas-lab/config",
  shared: "@fullstack-saas-lab/shared",
  ui: "@fullstack-saas-lab/ui",
};
const sourceExtensions = new Set([".ts", ".tsx", ".js", ".mjs", ".cjs"]);
const ignoredDirectories = new Set([
  "node_modules",
  "dist",
  ".next",
  ".turbo",
  ".git",
  ".worktrees",
]);
const builtins = new Set(
  builtinModules.flatMap((name) => [name, `node:${name}`]),
);

async function readJson(file) {
  return JSON.parse(await readFile(file, "utf8"));
}

async function collectSources(directory) {
  const files = [];
  async function visit(current) {
    for (const entry of await readdir(current, { withFileTypes: true })) {
      if (entry.isDirectory() && ignoredDirectories.has(entry.name)) continue;
      const absolute = path.join(current, entry.name);
      if (entry.isDirectory()) await visit(absolute);
      else if (sourceExtensions.has(path.extname(entry.name)))
        files.push(absolute);
    }
  }
  await visit(directory);
  return files;
}

function dependenciesOf(manifest) {
  return {
    ...manifest.dependencies,
    ...manifest.devDependencies,
    ...manifest.peerDependencies,
  };
}

function importSpecifiers(source) {
  const values = [];
  const pattern =
    /(?:import|export)\s+(?:[^"']*?\s+from\s+)?["']([^"']+)["']|require\(\s*["']([^"']+)["']\s*\)|import\(\s*["']([^"']+)["']\s*\)/g;
  for (const match of source.matchAll(pattern))
    values.push(match[1] ?? match[2] ?? match[3]);
  return values;
}

export async function checkRepository(root) {
  const violations = [];
  const webManifest = await readJson(path.join(root, "apps/web/package.json"));
  const apiManifest = await readJson(path.join(root, "apps/api/package.json"));
  const apiDependencies = dependenciesOf(apiManifest);

  for (const name of [
    packageNames.config,
    packageNames.shared,
    packageNames.ui,
  ]) {
    if (webManifest.dependencies?.[name] !== "workspace:*")
      violations.push(`web must depend on ${name} via workspace:*`);
  }
  for (const name of [packageNames.config, packageNames.shared]) {
    if (apiManifest.dependencies?.[name] !== "workspace:*")
      violations.push(`api must depend on ${name} via workspace:*`);
  }
  for (const name of [packageNames.ui, "react", "react-dom"]) {
    if (apiDependencies[name])
      violations.push(`api must not depend on ${name}`);
  }

  const sources = [
    ...(await collectSources(path.join(root, "apps"))),
    ...(await collectSources(path.join(root, "packages"))),
  ];
  for (const file of sources) {
    const source = await readFile(file, "utf8");
    const relative = path.relative(root, file);
    const isApi = relative.startsWith(`apps${path.sep}api${path.sep}`);
    const browserPackage = relative.match(
      /^packages[\\/](config|shared|ui)[\\/]src[\\/]/,
    )?.[1];

    if (
      browserPackage &&
      /\b(?:process\.env|import\.meta\.env|Bun\.env)\b/.test(source)
    ) {
      violations.push(
        `${relative}: browser package must not use direct environment access`,
      );
    }

    for (const specifier of importSpecifiers(source)) {
      if (
        /^@fullstack-saas-lab\/(?:config|shared|ui)\/src(?:\/|$)/.test(
          specifier,
        )
      ) {
        violations.push(
          `${relative}: must not import workspace src via package subpath`,
        );
      }
      if (specifier.startsWith(".")) {
        const resolved = path.resolve(path.dirname(file), specifier);
        const target = path.relative(root, resolved);
        const targetWorkspace = target.match(
          /^(?:apps|packages)[\\/]([^\\/]+)[\\/]src(?:[\\/]|$)/,
        )?.[1];
        const sourceWorkspace = relative.match(
          /^(?:apps|packages)[\\/]([^\\/]+)[\\/]/,
        )?.[1];
        if (targetWorkspace && targetWorkspace !== sourceWorkspace) {
          violations.push(
            `${relative}: must not import another workspace src relatively`,
          );
        }
      }
      const reactFamily = ["react", "react-dom"].find(
        (name) => specifier === name || specifier.startsWith(`${name}/`),
      );
      if (isApi && reactFamily) {
        violations.push(
          `${relative}: api source must not import ${reactFamily}`,
        );
      }
      if (browserPackage && builtins.has(specifier)) {
        violations.push(
          `${relative}: browser package must not import Node built-in ${specifier}`,
        );
      }
    }
  }

  return violations;
}

import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/index.tsx"],
  format: ["esm", "cjs"],
  outDir: "dist",
  fixedExtension: true,
  dts: false,
  sourcemap: true,
  clean: true,
  platform: "neutral",
  deps: { skipNodeModulesBundle: true },
});

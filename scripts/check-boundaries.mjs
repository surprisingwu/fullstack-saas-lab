#!/usr/bin/env node
import process from "node:process";
import { checkRepository } from "./lib/boundaries.mjs";

const violations = await checkRepository(process.cwd());
if (violations.length > 0) {
  for (const violation of violations) console.error(`- ${violation}`);
  process.exitCode = 1;
} else {
  console.log("Workspace boundaries are valid.");
}

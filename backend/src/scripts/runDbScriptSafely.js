#!/usr/bin/env node
/**
 * Run a one-off READ-ONLY database script without any chance of printing the
 * connection string (added 14 Dec 2026, after a failed audit script printed
 * the production URI, password included, in its error message).
 *
 *   node src/scripts/runDbScriptSafely.js <script.mjs> [args...]
 *
 * - The URI comes from MONGODB_URI in the environment, else from backend/.env.
 *   It is never printed. The child gets it as DB_URI only (not MONGODB_URI, so
 *   app code imported by the script can't silently pick it up).
 * - Everything the child writes to stdout/stderr, including Node's own crash
 *   report, passes through a line-buffered redactor that removes the whole
 *   URI, its user, password and hosts, and any `scheme://user:pass@`.
 * - Scripts containing a write operation are refused (exit 2) unless
 *   --allow-writes is given; this runner is for read-only checks.
 * - The child's exit code is passed through.
 */
import { spawn } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { createLineRedactor, secretPartsOfUri } from "../utils/redactSecrets.js";

const WRITE_OPS = /\.(insertOne|insertMany|updateOne|updateMany|replaceOne|deleteOne|deleteMany|findOneAndUpdate|findOneAndDelete|findOneAndReplace|findByIdAndUpdate|findByIdAndDelete|bulkWrite|drop|dropDatabase|dropCollection|dropIndex|createIndex|create|save|remove|rename)\s*\(/g;

const args = process.argv.slice(2);
const allowWrites = args.includes("--allow-writes");
const [scriptPath, ...scriptArgs] = args.filter((a) => a !== "--allow-writes");

if (!scriptPath) {
  console.error("usage: node src/scripts/runDbScriptSafely.js <script.mjs> [args...]");
  process.exit(64);
}

const source = readFileSync(scriptPath, "utf8");
const writes = [...new Set([...source.matchAll(WRITE_OPS)].map((m) => m[1]))];
if (writes.length && !allowWrites) {
  console.error(`Refusing to run: the script contains write operations (${writes.join(", ")}). This runner is for read-only checks.`);
  process.exit(2);
}

function loadUri() {
  if (process.env.MONGODB_URI) return process.env.MONGODB_URI;
  const envFile = resolve(dirname(fileURLToPath(import.meta.url)), "../../.env");
  if (!existsSync(envFile)) return "";
  return dotenv.parse(readFileSync(envFile)).MONGODB_URI || "";
}

const uri = loadUri();
if (!uri) {
  console.error("No MONGODB_URI found (environment or backend/.env).");
  process.exit(64);
}
const secrets = secretPartsOfUri(uri);

const childEnv = { ...process.env, DB_URI: uri };
delete childEnv.MONGODB_URI;

const child = spawn(process.execPath, [scriptPath, ...scriptArgs], { env: childEnv, stdio: ["ignore", "pipe", "pipe"] });
const out = createLineRedactor((text) => process.stdout.write(text), secrets);
const err = createLineRedactor((text) => process.stderr.write(text), secrets);
child.stdout.on("data", (chunk) => out.write(chunk));
child.stderr.on("data", (chunk) => err.write(chunk));
child.on("close", (code, signal) => {
  out.end();
  err.end();
  process.exit(code ?? (signal ? 1 : 0));
});

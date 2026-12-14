import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const RUNNER = resolve(process.cwd(), "src/scripts/runDbScriptSafely.js");
const FAKE_URI = "mongodb://appUser:S3cr3tPass@ac-xyz-shard-00-00.abc123.mongodb.net:27017/smartrays?ssl=true";
let dir;

function run(scriptBody, extraArgs = []) {
  const file = join(dir, `s${Math.random().toString(36).slice(2)}.mjs`);
  writeFileSync(file, scriptBody);
  const res = spawnSync(process.execPath, [RUNNER, file, ...extraArgs], {
    env: { ...process.env, MONGODB_URI: FAKE_URI },
    encoding: "utf8",
    timeout: 30000,
  });
  return { code: res.status, out: `${res.stdout}\n${res.stderr}` };
}

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "safe-db-"));
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("runDbScriptSafely", () => {
  it("a script that crashes with the URI in its error prints no part of the secret (the 14 Dec leak)", () => {
    const { code, out } = run(`const u = process.env.DB_URI; new URL(u.replace(/^mongodb:/, "http:").replace("/smartrays", ":bad:port/x"));`);
    expect(code).not.toBe(0);
    expect(out).not.toContain("S3cr3tPass");
    expect(out).not.toContain("appUser");
    expect(out).not.toContain("abc123.mongodb.net");
  });

  it("a script that logs the URI, its password or a host directly is redacted too", () => {
    const { out } = run(`const u = process.env.DB_URI; console.log(u); console.error(JSON.stringify({ u })); console.log(new URL(u.replace(/^mongodb:/, "http:")).password); console.log("ok-line");`);
    expect(out).not.toContain("S3cr3tPass");
    expect(out).not.toContain("appUser");
    expect(out).toContain("ok-line");
  });

  it("the child never sees MONGODB_URI under its usual name (so app code can't pick it up by accident)", () => {
    const { out } = run(`console.log("has-MONGODB_URI=" + Boolean(process.env.MONGODB_URI)); console.log("has-DB_URI=" + Boolean(process.env.DB_URI));`);
    expect(out).toContain("has-MONGODB_URI=false");
    expect(out).toContain("has-DB_URI=true");
  });

  it("refuses a script that contains a write operation", () => {
    const { code, out } = run(`await db.collection("leads").deleteMany({});`);
    expect(code).toBe(2);
    expect(out).toMatch(/refus/i);
    expect(out).toContain("deleteMany");
  });

  it("passes the child's exit code through", () => {
    expect(run(`process.exit(0);`).code).toBe(0);
    expect(run(`process.exit(3);`).code).toBe(3);
  });
});

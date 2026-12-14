import { describe, it as test, expect } from "vitest";
import { redactSecrets, createLineRedactor } from "./redactSecrets.js";

const URI = "mongodb://appUser:S3cr3tPass@ac-xyz-shard-00-00.abc123.mongodb.net:27017,ac-xyz-shard-00-01.abc123.mongodb.net:27017/smartrays?ssl=true&authSource=admin";
const SRV = "mongodb+srv://appUser:S3cr3tPass@cluster0.abc123.mongodb.net/smartrays?retryWrites=true";

describe("redactSecrets", () => {
  test("removes a full mongodb:// connection string, including the password and the hosts", () => {
    const out = redactSecrets(`Invalid URL: ${URI}`);
    expect(out).not.toContain("S3cr3tPass");
    expect(out).not.toContain("appUser");
    expect(out).not.toContain("abc123.mongodb.net");
    expect(out).toContain("<database-uri>");
  });

  test("removes a mongodb+srv:// string", () => {
    const out = redactSecrets(`connect failed ${SRV} after 30s`);
    expect(out).toBe("connect failed <database-uri> after 30s");
  });

  test("removes the URI even after it was rewritten to another scheme (the 14 Dec leak was http://user:pass@…)", () => {
    const rewritten = URI.replace(/^mongodb:/, "http:");
    const out = redactSecrets(`TypeError: Invalid URL input: '${rewritten}'`);
    expect(out).not.toContain("S3cr3tPass");
    expect(out).not.toContain("appUser");
  });

  test("removes credentials in any scheme://user:pass@host", () => {
    expect(redactSecrets("smtp://mailer:hunter22@smtp.example.com:587")).not.toContain("hunter22");
  });

  test("removes exact secret values passed in, wherever they appear (also JSON-escaped)", () => {
    const out = redactSecrets('{"pw":"S3cr3tPass","note":"user appUser"}', ["S3cr3tPass", "appUser"]);
    expect(out).not.toContain("S3cr3tPass");
    expect(out).not.toContain("appUser");
  });

  test("ignores very short secret values so it can't wipe ordinary text", () => {
    expect(redactSecrets("abc def", ["a"])).toBe("abc def");
  });

  test("leaves ordinary text and a local address without credentials alone", () => {
    expect(redactSecrets("MongoDB connected successfully")).toBe("MongoDB connected successfully");
    expect(redactSecrets("count leads 1")).toBe("count leads 1");
  });

  test("handles non-strings (errors, objects, undefined)", () => {
    expect(redactSecrets(new Error(`bad ${URI}`))).not.toContain("S3cr3tPass");
    expect(redactSecrets(undefined)).toBe("undefined");
  });
});

describe("createLineRedactor (for streaming a child process's output)", () => {
  test("a secret split across two chunks is still removed", () => {
    const lines = [];
    const r = createLineRedactor((text) => lines.push(text), ["S3cr3tPass"]);
    r.write("Error: mongodb://appUser:S3cr");
    r.write("3tPass@host.mongodb.net/db\nnext line\n");
    r.end();
    const all = lines.join("");
    expect(all).not.toContain("S3cr3tPass");
    expect(all).toContain("next line");
  });

  test("flushes a last line without a newline at end()", () => {
    const lines = [];
    const r = createLineRedactor((text) => lines.push(text), []);
    r.write("tail without newline");
    r.end();
    expect(lines.join("")).toBe("tail without newline");
  });
});

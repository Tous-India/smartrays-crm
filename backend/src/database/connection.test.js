import { describe, it, expect, vi, afterEach } from "vitest";

const SECRET_URI = "mongodb://appUser:S3cr3tPass@ac-xyz-shard-00-00.abc123.mongodb.net:27017/smartrays?ssl=true";

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetModules();
  vi.doUnmock("mongoose");
});

describe("connectDatabase never logs the connection string", () => {
  it("redacts a connection error whose message contains the URI", async () => {
    vi.doMock("mongoose", () => ({
      default: { connect: vi.fn().mockRejectedValue(new Error(`getaddrinfo failed for ${SECRET_URI}`)) },
    }));
    vi.doMock("../config/env.js", () => ({ env: { nodeEnv: "production", mongodbUri: SECRET_URI, allowRemoteDb: false } }));
    const errors = [];
    vi.spyOn(console, "error").mockImplementation((...args) => errors.push(args.map(String).join(" ")));

    const { connectDatabase } = await import("./connection.js");
    await expect(connectDatabase()).rejects.toThrow();

    const printed = errors.join("\n");
    expect(printed).toContain("MongoDB connection failed");
    expect(printed).not.toContain("S3cr3tPass");
    expect(printed).not.toContain("appUser");
    expect(printed).not.toContain("abc123.mongodb.net");
  });
});

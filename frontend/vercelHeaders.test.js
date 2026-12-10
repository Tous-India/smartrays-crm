import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { headersFor, vercelSourceToRegExp } from "./vercelHeaders";

const rules = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), "vercel.json"), "utf8")).headers;

describe("vercel.json headers for the app download (2026-12-10)", () => {
  it("serves both APKs as a download named Smartrays.apk", () => {
    for (const file of ["/app/Smartrays.apk", "/app/Smartrays-armeabi-v7a.apk"]) {
      const headers = headersFor(file, rules);
      expect(headers["Content-Type"]).toBe("application/vnd.android.package-archive");
      expect(headers["Content-Disposition"]).toBe('attachment; filename="Smartrays.apk"');
      expect(headers["X-Robots-Tag"]).toBe("noindex");
    }
  });

  it("keeps version.json fresh and readable by the app, and the page out of search engines", () => {
    expect(headersFor("/app/version.json", rules)["Cache-Control"]).toMatch(/no-cache/);
    expect(headersFor("/app", rules)["X-Robots-Tag"]).toBe("noindex");
    expect(headersFor("/app/steps/1.webp", rules)["X-Robots-Tag"]).toBe("noindex");
  });

  it("touches nothing else", () => {
    expect(headersFor("/dashboard", rules)).toEqual({});
    expect(headersFor("/apps", rules)).toEqual({});
    expect(vercelSourceToRegExp("/app/(.*)\\.apk").test("/app/xapk")).toBe(false);
  });
});

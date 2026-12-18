import fs from "node:fs";
import path from "node:path";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { stampServiceWorker } from "../../../swBuildId.js";

/**
 * Runs the real public/sw.js in a fake worker scope (iPhone PWA, Step 1).
 * The owner's rule: app shell only, NEVER cache API responses.
 */
const SOURCE = fs.readFileSync(path.resolve(import.meta.dirname, "../../../public/sw.js"), "utf8");
const ORIGIN = "https://crm.smartrayssolutions.com";

function makeCaches(initial = {}) {
  const store = new Map(Object.entries(initial).map(([name, entries]) => [name, new Map(entries)]));
  const keyOf = (req) => (typeof req === "string" ? new URL(req, ORIGIN).href : req.url);
  const cacheFor = (name) => {
    if (!store.has(name)) store.set(name, new Map());
    const m = store.get(name);
    return {
      match: async (req) => m.get(keyOf(req)),
      put: async (req, res) => void m.set(keyOf(req), res),
      addAll: async (urls) => urls.forEach((u) => m.set(keyOf(u), new Response(`cached ${u}`))),
      keys: async () => [...m.keys()].map((url) => ({ url })),
      delete: async (req) => m.delete(keyOf(req)),
    };
  };
  return {
    store,
    open: async (name) => cacheFor(name),
    keys: async () => [...store.keys()],
    delete: async (name) => store.delete(name),
    match: async (req) => {
      for (const m of store.values()) if (m.has(keyOf(req))) return m.get(keyOf(req));
      return undefined;
    },
  };
}

function boot({ online = true, buildId = "b1", caches = makeCaches() } = {}) {
  const handlers = {};
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type, fn) => (handlers[type] = fn),
    skipWaiting: vi.fn(),
    clients: { claim: vi.fn(async () => {}) },
    registration: {},
  };
  const fetch = vi.fn(async (req) => {
    if (!online) throw new TypeError("Failed to fetch");
    const res = new Response(`net ${req.url}`, { status: 200 });
    Object.defineProperty(res, "type", { value: "basic" });
    return res;
  });
  new Function("self", "caches", "fetch", stampServiceWorker(SOURCE, buildId))(self, caches, fetch);

  const fire = async (type, extra = {}) => {
    const waits = [];
    const event = { waitUntil: (p) => waits.push(p), ...extra };
    handlers[type](event);
    await Promise.all(waits);
    return event;
  };
  const request = async (url, { method = "GET", mode = "cors" } = {}) => {
    let answered = null;
    handlers.fetch({ request: { url: new URL(url, ORIGIN).href, method, mode }, respondWith: (p) => (answered = p) });
    return answered ? await answered : null; // null = the worker did not touch it
  };
  return { self, fetch, caches, fire, request };
}

describe("public/sw.js — never caches API calls", () => {
  it.each([
    ["/api/v1/leads"],
    ["/api/v1/auth/me"],
    ["https://smartrays-crm-backend.vercel.app/api/v1/leads"],
    ["/app/Smartrays.apk"],
    ["/app/Smartrays-armeabi-v7a.apk"],
    ["/app/version.json"],
    ["/sw.js"],
    ["/app/other.png"],
    ["/smart-favicon.webp"],
  ])("leaves %s to the network, untouched", async (url) => {
    const w = boot();
    await expect(w.request(url)).resolves.toBeNull();
    expect(w.fetch).not.toHaveBeenCalled();
  });

  it("leaves a POST alone, even to a page path", async () => {
    const w = boot();
    await expect(w.request("/assets/x.js", { method: "POST" })).resolves.toBeNull();
  });

  it("puts nothing in a cache after API, page and APK requests", async () => {
    const w = boot();
    await w.fire("install");
    const before = [...w.caches.store.values()].reduce((n, m) => n + m.size, 0);
    await w.request("/api/v1/leads");
    await w.request("/leads", { mode: "navigate" });
    await w.request("/app/Smartrays.apk");
    const after = [...w.caches.store.values()].reduce((n, m) => n + m.size, 0);
    expect(after).toBe(before);
  });
});

describe("public/sw.js — pages and the offline screen", () => {
  it("serves a page from the network when online", async () => {
    const w = boot();
    const res = await w.request("/dashboard", { mode: "navigate" });
    expect(await res.text()).toBe(`net ${ORIGIN}/dashboard`);
  });

  it("shows the cached offline screen when there is no network", async () => {
    const w = boot({ online: false });
    await w.fire("install");
    const res = await w.request("/attendance", { mode: "navigate" });
    expect(await res.text()).toBe("cached /offline.html");
  });

  it("still answers (503) offline if the offline screen was never cached", async () => {
    const w = boot({ online: false });
    const res = await w.request("/attendance", { mode: "navigate" });
    expect(res.status).toBe(503);
  });
});

describe("public/sw.js — built files", () => {
  it("serves the offline screen's icon from the cache, so it shows offline", async () => {
    const w = boot({ online: false });
    await w.fire("install");
    const res = await w.request("/app/icon.png");
    expect(await res.text()).toBe("cached /app/icon.png");
  });

  it("caches hashed /assets/ files and serves them from the cache next time", async () => {
    const w = boot();
    await w.request("/assets/index-abc123.js");
    await w.request("/assets/index-abc123.js");
    expect(w.fetch).toHaveBeenCalledTimes(1);
    expect(w.caches.store.get("smartrays-assets-b1").size).toBe(1);
  });
});

describe("public/sw.js — updates", () => {
  it("does not take over on install; waits for Reload (SKIP_WAITING)", async () => {
    const w = boot();
    await w.fire("install");
    expect(w.self.skipWaiting).not.toHaveBeenCalled();
    await w.fire("message", { data: { type: "SKIP_WAITING" } });
    expect(w.self.skipWaiting).toHaveBeenCalledTimes(1);
  });

  it("on activate drops the old build's caches and keeps the new ones and others", async () => {
    const caches = makeCaches({ "smartrays-shell-old": [], "smartrays-assets-old": [], "other-lib": [] });
    const w = boot({ buildId: "new", caches });
    await w.fire("install");
    await w.fire("activate");
    expect([...caches.store.keys()].sort()).toEqual(["other-lib", "smartrays-shell-new"]);
    expect(w.self.clients.claim).toHaveBeenCalled();
  });

  it("the build stamp replaces the placeholder (each deploy is a new sw.js)", () => {
    expect(stampServiceWorker(SOURCE, "xyz")).toContain('const BUILD_ID = "xyz"');
    expect(stampServiceWorker(SOURCE, "xyz")).not.toContain("__BUILD_ID__");
    expect(() => stampServiceWorker("no placeholder", "x")).toThrow();
  });
});

import fs from "node:fs";
import path from "node:path";
import process from "node:process";

/**
 * Applies vercel.json's "headers" rules to the local Vite dev and preview
 * servers (2026-12-10), so the APK download headers on /app can be tested
 * locally exactly as written for Vercel. Supports the patterns vercel.json
 * uses: literal paths, `(.*)`, and `\\.` for a literal dot.
 */
export function vercelSourceToRegExp(source) {
  const parts = source.split("(.*)").map((part) => part.replace(/\\\./g, ".").replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return new RegExp(`^${parts.join("(.*)")}$`);
}

export function headersFor(pathname, rules) {
  const out = {};
  for (const rule of rules) {
    if (vercelSourceToRegExp(rule.source).test(pathname)) {
      for (const { key, value } of rule.headers) out[key] = value;
    }
  }
  return out;
}

export function vercelHeaders(configPath = path.resolve(process.cwd(), "vercel.json")) {
  const rules = fs.existsSync(configPath) ? JSON.parse(fs.readFileSync(configPath, "utf8")).headers || [] : [];
  const middleware = (req, res, next) => {
    const pathname = decodeURIComponent((req.url || "/").split("?")[0]);
    for (const [key, value] of Object.entries(headersFor(pathname, rules))) res.setHeader(key, value);
    next();
  };

  return {
    name: "smartrays-vercel-headers",
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

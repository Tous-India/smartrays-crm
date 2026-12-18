import fs from "node:fs";
import path from "node:path";

/**
 * Stamps public/sw.js with a build id (iPhone PWA, Step 1, 18 Dec 2026).
 *
 * A browser only installs a new service worker when sw.js changes byte for
 * byte. Without this, a deploy leaves sw.js identical, the "Update available
 * — Reload" bar never appears and the old build's cache names live on.
 * The same id is given to the page as import.meta.env.VITE_BUILD_ID.
 */
export const BUILD_ID_PLACEHOLDER = "__BUILD_ID__";

export function stampServiceWorker(source, buildId) {
  if (!source.includes(BUILD_ID_PLACEHOLDER)) throw new Error("sw.js has no __BUILD_ID__ placeholder");
  return source.split(BUILD_ID_PLACEHOLDER).join(buildId);
}

export function swBuildId(buildId = Date.now().toString(36)) {
  let outDir = "dist";
  return {
    name: "smartrays-sw-build-id",
    config() {
      return { define: { "import.meta.env.VITE_BUILD_ID": JSON.stringify(buildId) } };
    },
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    apply: "build",
    closeBundle() {
      const file = path.join(outDir, "sw.js");
      if (fs.existsSync(file)) fs.writeFileSync(file, stampServiceWorker(fs.readFileSync(file, "utf8"), buildId));
    },
  };
}

// Puts a release on the web's download page (2026-12-10).
//
//   node app/scripts/publish-to-web.mjs <arm64-v8a.apk> <armeabi-v7a.apk> <versionName> <versionCode> [releaseDate YYYY-MM-DD]
//
// Copies the two APKs to frontend/public/app/ (Smartrays.apk = arm64-v8a, the
// default; Smartrays-armeabi-v7a.apk for very old phones) and writes
// frontend/public/app/version.json, which the /app page shows and the app's
// "New version available" check reads. The APKs are gitignored (too big for
// git); version.json is committed. Deploy the web afterwards.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const [arm64, armv7, version, build, releaseDate = new Date().toISOString().slice(0, 10)] = process.argv.slice(2);
if (!arm64 || !armv7 || !version || !Number.isInteger(Number(build))) {
  console.error("usage: node app/scripts/publish-to-web.mjs <arm64-v8a.apk> <armeabi-v7a.apk> <versionName> <versionCode> [YYYY-MM-DD]");
  process.exit(2);
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const outDir = path.join(root, "frontend/public/app");
fs.mkdirSync(outDir, { recursive: true });

function publish(source, name) {
  const bytes = fs.readFileSync(source);
  fs.writeFileSync(path.join(outDir, name), bytes);
  return { url: `/app/${name}`, size: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") };
}

const main = publish(arm64, "Smartrays.apk");
const old = publish(armv7, "Smartrays-armeabi-v7a.apk");
const info = {
  version,
  build: Number(build),
  releaseDate,
  minAndroid: "7.0",
  // The default download (arm64-v8a) at the top level, for the app's check and the page.
  url: main.url,
  size: main.size,
  sha256: main.sha256,
  files: { "arm64-v8a": main, "armeabi-v7a": old },
};
fs.writeFileSync(path.join(outDir, "version.json"), `${JSON.stringify(info, null, 2)}\n`);
console.log(JSON.stringify(info, null, 2));

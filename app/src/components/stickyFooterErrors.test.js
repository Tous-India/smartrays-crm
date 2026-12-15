import fs from "fs";
import path from "path";

/**
 * A form whose button is fixed at the bottom shows its error there too (app
 * audit, 2026-12-15). At the top or the end of a long page the error was out
 * of sight, so the button looked dead: "Assign" with no visit date did nothing
 * anyone could see.
 */
const ROOT = path.join(__dirname, "..", "modules");
// The payment form is being changed by other work; move its error there too.
const NOT_YET = ["ProjectEntryScreen.jsx"];

function screens(folder) {
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(folder, entry.name);
    if (entry.isDirectory()) return screens(full);
    return /Screen\.jsx$/.test(entry.name) ? [full] : [];
  });
}

test("with a fixed button, the form's error is in the same bar", () => {
  const outside = screens(ROOT)
    .filter((file) => !NOT_YET.includes(path.basename(file)))
    .filter((file) => {
      const source = fs.readFileSync(file, "utf8");
      if (!source.includes("<StickyFooter")) return false;
      return source.replace(/<StickyFooter[\s\S]*?<\/StickyFooter>/g, "").includes("<ErrorBanner");
    })
    .map((file) => path.basename(file));

  expect(outside).toEqual([]);
});

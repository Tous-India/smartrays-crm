import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import process from "node:process";
import { describe, expect, it } from "vitest";

/**
 * Spacing in modals (owner, 15 Dec 2026): 16 px between form rows. The switch
 * in "Assign a site visit" sat 0 px above the customer field although it
 * carried `mb-2`: Ant Design resets `margin: 0` on these components, and that
 * rule beats a plain Tailwind margin (Tailwind 4 utilities live in a cascade
 * layer). So the gap is one shared rule in index.css, and a plain margin
 * class on such a component — which does nothing — is refused here.
 */
const SRC = resolve(process.cwd(), "src");
const css = readFileSync(join(SRC, "styles/index.css"), "utf8");
const jsxFiles = readdirSync(SRC, { recursive: true })
  .map(String)
  .filter((file) => file.endsWith(".jsx") && !file.includes(".test."));
const overlays = jsxFiles.filter((file) => /<(Modal|Drawer)\b/.test(readFileSync(join(SRC, file), "utf8")));

function ruleFor(selectorPart) {
  return [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(([, selector]) => selector.includes(selectorPart));
}

describe("modal spacing", () => {
  it("a switch or alert followed by a field gets 16 px, in modals and drawers", () => {
    const [, selector, body] = ruleFor(".ant-modal-body, .ant-drawer-body") || [];
    expect(selector).toContain(".ant-segmented");
    expect(selector).toContain(".ant-alert");
    expect(selector).toContain(":not(:last-child)");
    expect(body).toMatch(/margin-bottom:\s*16px/);
  });

  it("compact forms keep 16 px between rows inside a modal", () => {
    const [, , body] = ruleFor(".ant-modal .app-compact-form .ant-form-item") || [];
    expect(body).toMatch(/margin-bottom:\s*16px/);
  });

  it("finds the app's modals to check", () => {
    expect(overlays.length).toBeGreaterThan(40);
  });

  it.each(overlays)("%s has no margin class that Ant Design cancels", (file) => {
    const source = readFileSync(join(SRC, file), "utf8");
    const dead = [...source.matchAll(/<(Alert|Segmented|Radio\.Group|Checkbox)\b[^>]*?className="(?:[^"]*\s)?m[tby]?-\d[^"]*"/g)].map((match) => match[0]);
    expect(dead).toEqual([]);
  });
});

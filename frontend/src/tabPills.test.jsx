import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Owner, 2026-12-12: on a phone the section buttons (Attendance, Claims)
 * touched each other. Tailwind's `flex gap-2` lost to AntD's own radio-group
 * styles, so the row never got a gap. One unlayered class gives every such
 * row real spacing; jsdom cannot paint, so the rule and its use are pinned.
 */
const read = (path) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("phone section buttons have spacing", () => {
  it("index.css gives .app-tab-pills a wrapping flex row with an 8px gap, buttons with their own border and corners", () => {
    const css = read("src/styles/index.css");
    const rule = (selector) => css.slice(css.indexOf(`${selector} {`), css.indexOf("}", css.indexOf(`${selector} {`)));
    expect(rule(".app-tab-pills")).toMatch(/display:\s*flex\s*!important/);
    expect(rule(".app-tab-pills")).toMatch(/flex-wrap:\s*wrap/);
    expect(rule(".app-tab-pills")).toMatch(/gap:\s*8px/);
    expect(rule(".app-tab-pills")).toMatch(/margin-bottom:\s*16px\s*!important/);
    const button = rule(".app-tab-pills .ant-radio-button-wrapper");
    expect(button).toMatch(/margin:\s*0\s*!important/);
    expect(button).toMatch(/border-radius:\s*8px\s*!important/);
    expect(button).toMatch(/border-inline-start-width:\s*1px\s*!important/);
  });

  it("Attendance and Claims use it", () => {
    for (const file of ["src/pages/AttendancePage.jsx", "src/modules/expense/components/ExpensesPage.jsx"]) {
      expect(read(file)).toContain('className="app-tab-pills"');
    }
  });
});

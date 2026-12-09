import process from "node:process";
import { describe, test, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { navy, green, ink, tones } from "./tokens";
import { STATUS_TONES, statusTagColor, statusTone } from "./status";

const css = readFileSync(resolve(process.cwd(), "src/styles/index.css"), "utf8");
const cssVar = (name) => (css.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, "i")) || [])[1]?.toLowerCase();

// WCAG 2 relative luminance / contrast ratio.
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe("design tokens", () => {
  test("the CSS @theme scales match tokens.js", () => {
    for (const [step, hex] of Object.entries(navy)) expect(cssVar(`color-navy-${step}`)).toBe(hex);
    for (const [step, hex] of Object.entries(green)) expect(cssVar(`color-leaf-${step}`)).toBe(hex);
    for (const [step, hex] of Object.entries(ink)) expect(cssVar(`color-ink-${step}`)).toBe(hex);
    expect(cssVar("color-brand-navy")).toBe("#163b78");
    expect(cssVar("color-brand-green")).toBe("#1d8343");
  });

  test("every tone's text clears 4.5:1 on its own tint and on white", () => {
    for (const [name, tone] of Object.entries(tones)) {
      expect([name, contrast(tone.fg, tone.bg) >= 4.5]).toEqual([name, true]);
      expect([name, contrast(tone.fg, "#ffffff") >= 4.5]).toEqual([name, true]);
    }
  });

  test("text greys and brand text colours clear 4.5:1 on white and on the canvas", () => {
    for (const hex of [ink[500], ink[600], ink[700], ink[900], navy[700], green[700]]) {
      expect([hex, contrast(hex, "#ffffff") >= 4.5]).toEqual([hex, true]);
      expect([hex, contrast(hex, "#f4f6fa") >= 4.5]).toEqual([hex, true]);
    }
  });

  test("the tag repaint in index.css uses each tone's own text and tint", () => {
    for (const tone of Object.values(tones)) {
      if (tone.tag === "default") continue;
      const rule = css.match(new RegExp(`\\.ant-tag\\.ant-tag-${tone.tag}[^{]*\\{([^}]*)\\}`));
      expect(rule?.[1]).toContain(`color: ${tone.fg}`);
      expect(rule?.[1]).toContain(`background: ${tone.bg}`);
    }
  });
});

describe("status mapping", () => {
  test("every status maps to a real tone", () => {
    for (const statuses of Object.values(STATUS_TONES)) {
      for (const tone of Object.values(statuses)) expect(Object.keys(tones)).toContain(tone);
    }
  });

  test("the same meaning looks the same across domains", () => {
    expect(statusTagColor("leave", "approved")).toBe(statusTagColor("expense", "approved"));
    expect(statusTagColor("visit", "verified")).toBe(statusTagColor("attendance", "present"));
    expect(statusTone("attendance", "on_leave")).toBe(statusTone("live", "on_leave"));
    expect(statusTagColor("complaint", "open")).toBe("red");
  });

  test("an unknown status falls back to neutral", () => {
    expect(statusTagColor("leave", "nope")).toBe("default");
    expect(statusTagColor("nope", "nope")).toBe("default");
  });
});

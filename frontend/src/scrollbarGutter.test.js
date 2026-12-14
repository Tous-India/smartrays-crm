import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * "Screen shakes while refreshing" (client, 2026-12-14). When a page grows
 * past the window (data arrives after a reload, a refresh adds rows) the
 * browser's scrollbar appears and the whole page — fixed top bar included —
 * jumps sideways by its width; when it shrinks back, it jumps again. The
 * scrollbar's space is now always kept. AntD locks scrolling under a modal by
 * narrowing <body> by the scrollbar width, which would now double-count (the
 * space is already kept), so that narrowing is undone. jsdom cannot paint, so
 * the rules are pinned.
 */
const css = readFileSync(resolve(process.cwd(), "src/styles/index.css"), "utf8");

describe("the page never shifts sideways when its scrollbar comes and goes", () => {
  it("keeps the scrollbar gutter on <html>", () => {
    expect(css).toMatch(/html\s*\{[^}]*scrollbar-gutter:\s*stable/);
  });

  it("stops AntD's modal scroll lock from narrowing <body> on top of that", () => {
    expect(css).toMatch(/html body\s*\{[^}]*width:\s*auto\s*!important/);
  });
});

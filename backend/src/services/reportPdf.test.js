import { describe, expect, it } from "vitest";
import { generatePdfReport } from "./report.service.js";

const columnsOf = (count) => Array.from({ length: count }, (_, index) => ({ header: `Column ${index}`, key: `c${index}`, width: 1 }));
const pageSizes = (pdf) => [...pdf.toString("latin1").matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)].map(([, width, height]) => [Math.round(width), Math.round(height)]);

describe("generatePdfReport long text", () => {
  it("gives a wrapping column the lines it needs, so long lists run on to a second page instead of being cut", async () => {
    const rows = Array.from({ length: 12 }, () => ({ c0: "Panel cleaning (4 a year), ".repeat(12) }));
    const pages = async (wrap) => pageSizes(await generatePdfReport({ title: "Long", columns: [{ header: "Services", key: "c0", width: 1, wrap }, ...columnsOf(3).slice(1)], rows })).length;
    expect(await pages(false)).toBe(1);
    expect(await pages(true)).toBeGreaterThan(1);
  });
});

describe("generatePdfReport page direction", () => {
  it("keeps a narrow table on upright A4", async () => {
    expect(pageSizes(await generatePdfReport({ title: "Small", columns: columnsOf(6), rows: [] }))).toEqual([[595, 842]]);
  });

  it("turns the paper sideways for 7 columns or more, on every page, so dates and names are not cut", async () => {
    const rows = Array.from({ length: 40 }, () => ({ c0: "15 Dec 2026" }));
    const sizes = pageSizes(await generatePdfReport({ title: "Wide", columns: columnsOf(7), rows }));
    expect(sizes.length).toBeGreaterThan(1);
    expect(new Set(sizes.map(String))).toEqual(new Set(["842,595"]));
  });
});

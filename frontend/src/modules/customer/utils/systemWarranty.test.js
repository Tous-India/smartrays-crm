import { describe, it, expect } from "vitest";
import dayjs from "dayjs";
import { systemWarrantyEnd } from "./systemWarranty";

describe("systemWarrantyEnd", () => {
  it("adds the warranty years to the commissioning date", () => {
    expect(systemWarrantyEnd("2022-03-15", 5).format("YYYY-MM-DD")).toBe("2027-03-15");
    expect(systemWarrantyEnd(dayjs("2024-02-29"), 1).format("YYYY-MM-DD")).toBe("2025-02-28");
  });

  it("is empty unless both parts are filled in", () => {
    expect(systemWarrantyEnd(null, 5)).toBeNull();
    expect(systemWarrantyEnd("2022-03-15", null)).toBeNull();
    expect(systemWarrantyEnd("2022-03-15", undefined)).toBeNull();
    expect(systemWarrantyEnd("2022-03-15", 0)).toBeNull();
    expect(systemWarrantyEnd("2022-03-15", "")).toBeNull();
  });
});

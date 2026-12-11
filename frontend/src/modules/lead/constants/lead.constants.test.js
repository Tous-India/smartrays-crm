import { describe, it, expect } from "vitest";
import { LEAD_STATUSES, LEAD_STATUS_LABELS } from "./lead.constants";
import { buildActivityTimeline } from "../utils/buildActivityTimeline";

// 11 Dec 2026 (owner's brief): "Lost" is SHOWN as "Not eligible". Display
// only — the stored value, and what a status change sends, stays "lost".
describe("lead status labels", () => {
  it("shows the stored 'lost' as 'Not eligible'", () => {
    expect(LEAD_STATUS_LABELS.lost).toBe("Not eligible");
  });

  it("keeps the stored values exactly as they were", () => {
    expect(LEAD_STATUSES).toEqual(["new", "contacted", "qualified", "proposal_sent", "negotiation", "won", "lost"]);
  });

  it("has a label for every status, and no label says 'Lost' any more", () => {
    LEAD_STATUSES.forEach((status) => expect(LEAD_STATUS_LABELS[status]).toBeTruthy());
    expect(Object.values(LEAD_STATUS_LABELS)).not.toContain("Lost");
  });

  it("the lead's activity timeline says 'Marked Not eligible'", () => {
    const entries = buildActivityTimeline(
      { status: "lost", lostReason: "Roof too small", createdAt: "2026-12-01T00:00:00Z", updatedAt: "2026-12-02T00:00:00Z" },
      []
    );
    expect(entries[0].description).toBe("Marked Not eligible — Roof too small");
  });
});

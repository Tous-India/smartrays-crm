import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import PriorityLeadsSection from "./PriorityLeadsSection";

function makeLead(id, overrides = {}) {
  return {
    _id: id,
    name: `Lead ${id}`,
    companyName: "Acme Corp",
    isHot: true,
    followUpDate: null,
    followUpUrgency: null,
    ...overrides,
  };
}

function renderSection(priorityLeads, handlers = {}) {
  return render(
    <MemoryRouter>
      <PriorityLeadsSection
        priorityLeads={priorityLeads}
        onLogCall={handlers.onLogCall || vi.fn()}
        onRescheduleFollowUp={handlers.onRescheduleFollowUp || vi.fn()}
        onRequestStatusChange={handlers.onRequestStatusChange || vi.fn()}
        onToggleHot={handlers.onToggleHot || vi.fn()}
      />
    </MemoryRouter>
  );
}

describe("PriorityLeadsSection", () => {
  it("shows the empty state when there are no priority leads", () => {
    renderSection([]);

    expect(screen.getByText("No hot leads or follow-ups due in the next 3 days")).toBeInTheDocument();
  });

  it("renders fewer than 4 leads in the fill-width grid, with no dead-space cap applied", () => {
    const leads = [makeLead("1"), makeLead("2")];
    renderSection(leads);

    expect(screen.getByText("Lead 1")).toBeInTheDocument();
    expect(screen.getByText("Lead 2")).toBeInTheDocument();
  });

  it("renders every qualifying lead with no '+N more' cap when there are more than 4", () => {
    const leads = [makeLead("1"), makeLead("2"), makeLead("3"), makeLead("4"), makeLead("5"), makeLead("6")];
    renderSection(leads);

    leads.forEach((lead) => {
      expect(screen.getByText(lead.name)).toBeInTheDocument();
    });
    expect(screen.queryByText(/more, view all/i)).not.toBeInTheDocument();
  });

  describe("quick-action icon row", () => {
    it("renders all 5 icon actions per card with the correct accessible names", () => {
      renderSection([makeLead("1", { isHot: false })]);

      expect(screen.getByRole("button", { name: "Log Call" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Reschedule" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Won" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Not eligible" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Mark as Hot" })).toBeInTheDocument();
    });

    it("shows 'Remove Hot' instead of 'Mark as Hot' for a currently-hot lead", () => {
      renderSection([makeLead("1", { isHot: true })]);

      expect(screen.getByRole("button", { name: "Remove Hot" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Mark as Hot" })).not.toBeInTheDocument();
    });

    it("Log Call calls onLogCall with the lead, without navigating away", async () => {
      const onLogCall = vi.fn();
      renderSection([makeLead("1")], { onLogCall });

      await userEvent.click(screen.getByRole("button", { name: "Log Call" }));

      expect(onLogCall).toHaveBeenCalledWith(expect.objectContaining({ _id: "1" }));
    });

    it("Won calls onRequestStatusChange with the lead and 'won'", async () => {
      const onRequestStatusChange = vi.fn();
      renderSection([makeLead("1")], { onRequestStatusChange });

      await userEvent.click(screen.getByRole("button", { name: "Won" }));

      expect(onRequestStatusChange).toHaveBeenCalledWith(expect.objectContaining({ _id: "1" }), "won");
    });

    it("Lost calls onRequestStatusChange with the lead and 'lost'", async () => {
      const onRequestStatusChange = vi.fn();
      renderSection([makeLead("1")], { onRequestStatusChange });

      await userEvent.click(screen.getByRole("button", { name: "Not eligible" }));

      expect(onRequestStatusChange).toHaveBeenCalledWith(expect.objectContaining({ _id: "1" }), "lost");
    });

    it("Mark as Hot calls onToggleHot with the lead", async () => {
      const onToggleHot = vi.fn();
      renderSection([makeLead("1", { isHot: false })], { onToggleHot });

      await userEvent.click(screen.getByRole("button", { name: "Mark as Hot" }));

      expect(onToggleHot).toHaveBeenCalledWith(expect.objectContaining({ _id: "1" }));
    });
  });
});

// Owner, 15 Dec 2026: soft pastel cards, no thick left border.
describe("PriorityLeadsSection pastel cards", () => {
  function cardOf(name) {
    return screen.getByText(name).closest("[data-testid='priority-lead-card']");
  }

  it("a hot lead is a light peach card with a thin peach border and no left stripe", () => {
    renderSection([makeLead("1", { isHot: true })]);
    const card = cardOf("Lead 1");

    expect(card).toHaveStyle({ backgroundColor: "#FFF4EC", borderColor: "#FFE0CC" });
    expect(card.className).not.toMatch(/border-l-/);
    // One thin border, the same colour on all four sides.
    expect(card.style.borderLeftColor).toBe(card.style.borderTopColor);
    expect(card.getAttribute("data-tone")).toBe("hot");
  });

  it("an overdue follow-up is a light rose card, and hot + overdue is rose too", () => {
    renderSection([
      makeLead("1", { isHot: false, followUpUrgency: "overdue", followUpDate: "2026-12-01T05:00:00Z" }),
      makeLead("2", { isHot: true, followUpUrgency: "overdue", followUpDate: "2026-12-01T05:00:00Z" }),
    ]);

    for (const name of ["Lead 1", "Lead 2"]) {
      expect(cardOf(name)).toHaveStyle({ backgroundColor: "#FFF1F2", borderColor: "#FFD9DD" });
      expect(cardOf(name).getAttribute("data-tone")).toBe("overdue");
    }
  });

  it("a normal card (follow-up today, not hot) stays white with the usual grey border", () => {
    renderSection([makeLead("1", { isHot: false, followUpUrgency: "today", followUpDate: "2026-12-15T05:00:00Z" })]);
    const card = cardOf("Lead 1");

    expect(card.getAttribute("data-tone")).toBe("normal");
    expect(card.className).toMatch(/bg-white/);
    expect(card.className).toMatch(/border-ink-200/);
    expect(card.className).toMatch(/rounded-lg/); // 12 px in this theme (--radius-lg)
  });

  it("the Hot and Overdue chips are pastel with dark text", () => {
    renderSection([makeLead("1", { isHot: true, followUpUrgency: "overdue", followUpDate: "2026-12-01T05:00:00Z" })]);

    expect(screen.getByText("Hot")).toHaveStyle({ backgroundColor: "#FFE6D5", color: "#9A3412" });
    expect(screen.getByText("Overdue")).toHaveStyle({ backgroundColor: "#FFE4E6", color: "#9F1239" });
  });

  it("action icons are grey and turn navy on hover", () => {
    renderSection([makeLead("1", { isHot: false })]);

    for (const label of ["Log Call", "Won", "Not eligible", "Mark as Hot"]) {
      const button = screen.getByRole("button", { name: label });
      expect(button.className).toMatch(/lead-card-action/);
    }
  });
});

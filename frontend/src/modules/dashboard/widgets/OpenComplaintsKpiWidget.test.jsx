import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import OpenComplaintsKpiWidget from "./OpenComplaintsKpiWidget";
import useSessionStore from "../../../store/sessionStore";
import * as complaintApi from "../../complaint/api/complaintApi";

vi.mock("../../complaint/api/complaintApi", () => ({ listComplaints: vi.fn() }));

function renderWidget() {
  return render(
    <MemoryRouter>
      <OpenComplaintsKpiWidget />
    </MemoryRouter>
  );
}

const setUser = (user) => useSessionStore.setState({ user, isAuthenticated: true, isLoading: false });

describe("OpenComplaintsKpiWidget — open complaints, overdue called out (UI redesign 2026-12)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setUser({ _id: "admin-1", role: "admin", permissions: {} });
  });

  it("counts everything not resolved/closed and highlights overdue and unassigned", async () => {
    complaintApi.listComplaints.mockResolvedValue({
      data: {
        data: [
          { _id: "a", status: "open", visitDate: null },
          { _id: "b", status: "working", visitDate: "2020-01-01" },
          { _id: "c", status: "assigned", visitDate: "2999-01-01" },
          { _id: "d", status: "resolved", visitDate: "2020-01-01" },
          { _id: "e", status: "closed" },
        ],
      },
    });
    renderWidget();

    await waitFor(() => expect(screen.getByTestId("kpi-open-complaints")).toHaveTextContent("3"));
    expect(screen.getByText("1 overdue · 1 not assigned")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open complaints" })).toHaveAttribute("href", "/complaints");
  });

  it("says so calmly when nothing is overdue", async () => {
    complaintApi.listComplaints.mockResolvedValue({ data: { data: [] } });
    renderWidget();

    expect(await screen.findByText("Nothing overdue")).toBeInTheDocument();
  });

  it("shows an inline error when the fetch fails", async () => {
    complaintApi.listComplaints.mockRejectedValue(new Error("down"));
    renderWidget();

    expect(await screen.findByText("Couldn't load")).toBeInTheDocument();
  });

  it("renders nothing without complaints.view_all or .assign (the old tickets grant is not enough)", () => {
    setUser({ _id: "m-1", role: "manager", permissions: { tickets: { view_all: true } } });
    const { container } = renderWidget();

    expect(container).toBeEmptyDOMElement();
    expect(complaintApi.listComplaints).not.toHaveBeenCalled();
  });
});

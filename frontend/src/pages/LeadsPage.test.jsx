import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import LeadsPage from "./LeadsPage";
import LeadsBoardPage from "./LeadsBoardPage";
import useSessionStore from "../store/sessionStore";

vi.mock("../modules/lead/components/LeadsListPage", () => ({ default: ({ view }) => <div data-testid={`leads-${view}`} /> }));

/**
 * Found 2026-12-03: an employee typing /leads got an empty table (and a
 * refused API call) instead of being told they have no access. Same rule
 * as Customers, Payments and Services: check leads.view before the list
 * mounts.
 */
describe("LeadsPage and LeadsBoardPage", () => {
  beforeEach(() => vi.clearAllMocks());

  it("show Not authorized, and no list, to someone without leads.view who owns no lead", async () => {
    useSessionStore.setState({ user: { _id: "e1", role: "employee", permissions: { services: { view: true } } } });

    const { unmount } = render(<MemoryRouter><LeadsPage /></MemoryRouter>);
    expect(await screen.findByText("Not authorized")).toBeInTheDocument();
    expect(screen.queryByTestId("leads-table")).not.toBeInTheDocument();
    unmount();

    render(<MemoryRouter><LeadsBoardPage /></MemoryRouter>);
    expect(await screen.findByText("Not authorized")).toBeInTheDocument();
    expect(screen.queryByTestId("leads-board")).not.toBeInTheDocument();
  });

  it("show the list and the board to someone with leads.view", () => {
    useSessionStore.setState({ user: { _id: "s1", role: "sales_associate", permissions: { leads: { view: true } } } });

    const { unmount } = render(<MemoryRouter><LeadsPage /></MemoryRouter>);
    expect(screen.getByTestId("leads-table")).toBeInTheDocument();
    unmount();

    render(<MemoryRouter><LeadsBoardPage /></MemoryRouter>);
    expect(screen.getByTestId("leads-board")).toBeInTheDocument();
  });
});

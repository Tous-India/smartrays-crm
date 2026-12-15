import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { createMemoryRouter, Outlet, RouterProvider, useLocation } from "react-router-dom";

// The real route table, with the auth gate and shell passed through and the
// two pages this test can land on replaced by stubs that say where they are.
vi.mock("./ProtectedRoute", () => ({ default: () => <Outlet /> }));
vi.mock("../layouts/MainLayout", () => ({ default: () => <Outlet /> }));
vi.mock("../pages/SettingsPage", () => ({
  default: function SettingsStub() {
    return <p>settings page at {useLocation().pathname}</p>;
  },
}));
vi.mock("../pages/NotFoundPage", () => ({ default: () => <p>not found</p> }));
vi.mock("../modules/admin/components/DeletedItemsPage", () => ({
  default: function DeletedItemsStub() {
    const location = useLocation();
    return <p>deleted items at {location.pathname + location.search}</p>;
  },
}));

const { appRoutes } = await import("./router");

describe("route table", () => {
  // Found in the 2026-12-03 overnight walk: a typed or bookmarked /settings
  // went to /settings/settings/users — a 404 — because the redirect target
  // was relative to the /settings route itself.
  it("bare /settings opens the Users tab, not a 404", async () => {
    const memory = createMemoryRouter(appRoutes, { initialEntries: ["/settings"] });
    render(<RouterProvider router={memory} />);

    expect(await screen.findByText("settings page at /settings/users")).toBeInTheDocument();
    expect(memory.state.location.pathname).toBe("/settings/users");
  });

  // 14 Dec 2026: deleted leads moved onto the admin's Deleted items page.
  it("the old /leads/deleted address opens the Leads tab of Deleted items", async () => {
    const memory = createMemoryRouter(appRoutes, { initialEntries: ["/leads/deleted"] });
    render(<RouterProvider router={memory} />);

    expect(await screen.findByText("deleted items at /admin/deleted?type=lead")).toBeInTheDocument();
  });
});

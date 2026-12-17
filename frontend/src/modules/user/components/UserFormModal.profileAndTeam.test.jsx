import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import UserFormModal from "./UserFormModal";
import useSessionStore from "../../../store/sessionStore";
import { listTeamOptions } from "../../team/api/teamApi";
import { fetchUserDropdown } from "../../../services/userDirectoryApi";
import { getOrgOptions } from "../api/orgOptionsApi";

/**
 * Client, 17 Dec 2026: personal and salary fields typed on the user form came
 * back empty, and the team did not come back. The server half is
 * backend/src/modules/user/userProfileAndTeam.test.js; this holds the form to
 * sending every field and showing every saved one.
 */
vi.mock("../../team/api/teamApi", () => ({ listTeamOptions: vi.fn() }));
vi.mock("../../../services/userDirectoryApi", () => ({ fetchUserDropdown: vi.fn() }));
vi.mock("../api/orgOptionsApi", () => ({ getOrgOptions: vi.fn(), addDesignation: vi.fn(), addDepartment: vi.fn() }));

const ok = (data) => ({ data: { data } });
const SAVED = {
  _id: "u1", name: "Ravi Verma", email: "ravi@test.local", phone: "98100 22222", role: "employee",
  managerId: "m2", teamId: "t1", teamName: "Testing Team", department: "service", designation: "Site Lead", workType: "office",
  dateOfBirth: "1995-03-14T06:30:00.000Z", joiningDate: "2026-12-01T06:30:00.000Z", address: "12 MG Road",
  emergencyContactName: "Asha Verma", emergencyContactPhone: "98100 11111", baseSalary: 42000,
};
const form = (props = {}) => (
  <MemoryRouter>
    <UserFormModal open mode="edit" initialUser={SAVED} onCancel={vi.fn()} onSubmit={vi.fn()} {...props} />
  </MemoryRouter>
);
const field = (label) => screen.getByLabelText(label);
const shown = (label) => field(label).closest(".ant-select").querySelector(".ant-select-selection-item, .ant-select-selection-placeholder")?.textContent;
const pick = async (label, title) => {
  await userEvent.click(field(label));
  await userEvent.click(await screen.findByTitle(title));
};
const clear = (label) => fireEvent.mouseDown(field(label).closest(".ant-select").querySelector(".ant-select-clear"));
const save = async (onSubmit) => {
  await userEvent.click(screen.getByRole("button", { name: "OK" }));
  await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  return JSON.parse(JSON.stringify(onSubmit.mock.calls[0][0]));
};

beforeEach(() => {
  vi.clearAllMocks();
  useSessionStore.setState({ user: { _id: "a", role: "admin" }, isAuthenticated: true, isLoading: false });
  listTeamOptions.mockResolvedValue(ok([{ _id: "t1", name: "Testing Team", headManagerId: "m1" }, { _id: "t2", name: "Sale Team", headManagerId: "m2" }]));
  fetchUserDropdown.mockResolvedValue(ok([{ _id: "m1", name: "Mona Manager", role: "manager" }, { _id: "m2", name: "Amit Admin", role: "admin" }]));
  getOrgOptions.mockResolvedValue(ok({ designations: [{ value: "Site Lead", label: "Site Lead" }], departments: [{ value: "service", label: "Services" }] }));
});

describe("Edit shows every saved field", () => {
  it("personal, employment, team, role and manager", async () => {
    render(form());
    await waitFor(() => expect(shown("Reporting Manager")).toBe("Amit Admin"));
    expect(field("Date of Birth")).toHaveValue("1995-03-14");
    expect(field("Joining Date")).toHaveValue("2026-12-01");
    expect(field("Address")).toHaveValue("12 MG Road");
    expect(field("Emergency Contact Name")).toHaveValue("Asha Verma");
    expect(field("Emergency Contact Phone")).toHaveValue("98100 11111");
    expect(field("Base Salary (Monthly)")).toHaveValue("42000");
    expect(shown("Team")).toBe("Testing Team");
    expect(shown("Role")).toBe("Executive");
    expect(shown("Department")).toBe("Services");
    expect(shown("Designation")).toBe("Site Lead");
  });

  it("saving unchanged sends every field back as it was", async () => {
    const onSubmit = vi.fn();
    render(form({ onSubmit }));
    await waitFor(() => expect(shown("Reporting Manager")).toBe("Amit Admin"));
    const { _id, teamName, ...everything } = SAVED;
    expect(await save(onSubmit)).toEqual(everything);
  });

  it("a saved team that is not in the list still shows its name and is kept", async () => {
    const onSubmit = vi.fn();
    render(form({ onSubmit, initialUser: { ...SAVED, teamId: "gone", teamName: "Old Team" } }));
    await waitFor(() => expect(shown("Team")).toBe("Old Team"));
    expect((await save(onSubmit)).teamId).toBe("gone");
  });
});

// Owner, 17 Dec 2026: picking a team must never silently change the manager.
describe("picking a team and the Reporting Manager", () => {
  const modes = [
    ["Edit", (managerId) => ({ mode: "edit", initialUser: { ...SAVED, managerId, teamId: null, teamName: null } })],
    ["New User", () => ({ mode: "create", initialUser: null })],
  ];

  it.each(modes)("%s: a manager already set is kept, and the team's head is shown as a hint", async (name, props) => {
    render(form(props("m2")));
    await screen.findByRole("dialog");
    if (name === "New User") await pick("Reporting Manager", "Amit Admin");
    await waitFor(() => expect(shown("Reporting Manager")).toBe("Amit Admin"));
    await pick("Team", "Testing Team");
    expect(shown("Team")).toBe("Testing Team");
    expect(shown("Reporting Manager")).toBe("Amit Admin");
    expect(screen.getByText("Team head: Mona Manager")).toBeInTheDocument();
  });

  it.each(modes)("%s: an empty manager is filled with the team's head", async (name, props) => {
    render(form(props(null)));
    await screen.findByRole("dialog");
    await pick("Team", "Testing Team");
    expect(shown("Reporting Manager")).toBe("Mona Manager");
    expect(screen.queryByText(/^Team head:/)).not.toBeInTheDocument();
  });

  it("the kept manager is what gets saved; clearing the team keeps it too", async () => {
    const onSubmit = vi.fn();
    render(form({ onSubmit, initialUser: { ...SAVED, managerId: "m1" } }));
    await waitFor(() => expect(shown("Reporting Manager")).toBe("Mona Manager"));
    clear("Team");
    expect(shown("Reporting Manager")).toBe("Mona Manager");
    expect(await save(onSubmit)).toMatchObject({ teamId: null, managerId: "m1" });
  });

  it("a head put in their own team is not made their own manager", async () => {
    render(form({ initialUser: { ...SAVED, _id: "m1", managerId: null, teamId: null, teamName: null } }));
    await pick("Team", "Testing Team");
    expect(shown("Reporting Manager")).not.toContain("Mona Manager");
  });
});

describe("changes are sent", () => {
  it("a cleared picker is sent as null, not left out", async () => {
    const onSubmit = vi.fn();
    render(form({ onSubmit }));
    await waitFor(() => expect(shown("Reporting Manager")).toBe("Amit Admin"));
    clear("Reporting Manager");
    clear("Department");
    clear("Team");
    expect(await save(onSubmit)).toMatchObject({ managerId: null, department: null, teamId: null, baseSalary: 42000 });
  });

  it("changing the manager keeps the team", async () => {
    const onSubmit = vi.fn();
    render(form({ onSubmit }));
    await waitFor(() => expect(shown("Reporting Manager")).toBe("Amit Admin"));
    await pick("Reporting Manager", "Mona Manager");
    expect(shown("Team")).toBe("Testing Team");
    expect(await save(onSubmit)).toMatchObject({ teamId: "t1", managerId: "m1" });
  });

  it("what was typed before the full record arrived is not replaced by it", async () => {
    const { baseSalary, ...row } = SAVED;
    const { rerender } = render(form({ initialUser: row }));
    await userEvent.clear(field("Address"));
    await userEvent.type(field("Address"), "New address");
    rerender(form({ initialUser: { ...SAVED } }));
    await waitFor(() => expect(field("Base Salary (Monthly)")).toHaveValue("42000"));
    expect(field("Address")).toHaveValue("New address");
  });

  it("New User sends every personal field, the salary and the team", async () => {
    const onSubmit = vi.fn();
    render(form({ mode: "create", initialUser: null, onSubmit }));
    const dialog = await screen.findByRole("dialog");
    for (const [label, text] of [["Name", "New Hire"], ["Email", "n@test.local"], ["Password", "Password123"], ["Address", "12 MG Road"], ["Emergency Contact Name", "Asha"], ["Emergency Contact Phone", "98100"], ["Base Salary (Monthly)", "42000"]]) {
      await userEvent.type(within(dialog).getByLabelText(label), text);
    }
    for (const label of ["Date of Birth", "Joining Date"]) {
      await userEvent.type(field(label), "1995-03-14{Enter}");
    }
    await pick("Role", "Executive");
    await pick("Team", "Testing Team");
    await pick("Reporting Manager", "Amit Admin");
    const sent = await save(onSubmit);
    expect(sent).toMatchObject({ address: "12 MG Road", emergencyContactName: "Asha", emergencyContactPhone: "98100", baseSalary: 42000, role: "employee", teamId: "t1", managerId: "m2" });
    expect(sent.dateOfBirth).toMatch(/^1995-03-1/);
    expect(sent.joiningDate).toMatch(/^1995-03-1/);
  });
});

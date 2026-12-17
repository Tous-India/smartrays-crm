import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { startTestDatabase, stopTestDatabase, clearAllCollections } from "../../../tests/helpers/testDb.js";
import { getTestApp } from "../../../tests/helpers/testApp.js";
import { createUserDirectly, loginAsAgent } from "../../../tests/helpers/authHelpers.js";
import User from "./user.model.js";

/**
 * Client, 17 Dec 2026: date of birth, joining date, address, emergency
 * contact and basic salary typed in New User were never saved (register
 * picked its fields by name and left these six out), and the chosen team did
 * not come back.
 */
let app, admin, head, otherHead, team, otherTeam;

const PROFILE = {
  dateOfBirth: "1995-03-14T06:30:00.000Z",
  joiningDate: "2026-12-01T06:30:00.000Z",
  address: "12 MG Road, Sonipat",
  emergencyContactName: "Asha Verma",
  emergencyContactPhone: "+91 98100 11111",
  baseSalary: 42000,
};

const get = async (id, agent = admin) => (await agent.get(`/api/v1/users/${id}`)).body.data;
const create = async (extra = {}) => {
  const response = await admin.post("/api/v1/auth/register").send({ name: "Ravi Verma", email: "ravi@test.local", password: "Password123", role: "employee", ...extra });
  expect(response.status).toBe(201);
  return response.body.data;
};
const membersOf = async (id) => (await admin.get(`/api/v1/teams/${id}/members`)).body.data.map((member) => member.name).sort();
/** Every place that says which team a person is in. */
async function teamEverywhere(userId) {
  const detail = await get(userId);
  const row = (await admin.get("/api/v1/users")).body.data.find((user) => user._id === String(userId));
  const listed = [];
  for (const candidate of (await admin.get("/api/v1/teams")).body.data) {
    const members = (await admin.get(`/api/v1/teams/${candidate._id}/members`)).body.data;
    const filtered = (await admin.get(`/api/v1/users?teamId=${candidate._id}`)).body.data;
    expect(candidate.memberCount).toBe(members.length);
    expect(filtered.map((user) => user._id).sort()).toEqual(members.map((member) => member._id).sort());
    if (members.some((member) => member._id === String(userId))) listed.push(candidate._id);
  }
  expect(row.teamId).toBe(detail.teamId);
  expect(row.teamName).toBe(detail.teamName);
  expect(listed).toEqual(detail.teamId ? [detail.teamId] : []);
  return detail.teamName;
}

beforeAll(async () => {
  await startTestDatabase();
  app = await getTestApp();
});
afterAll(stopTestDatabase);

beforeEach(async () => {
  await clearAllCollections();
  await createUserDirectly({ name: "Admin", email: "admin@test.local", password: "AdminPass123!", role: "admin" });
  admin = await loginAsAgent(app, "admin@test.local", "AdminPass123!");
  head = await createUserDirectly({ name: "Head One", email: "h1@test.local", password: "Password123", role: "manager" });
  otherHead = await createUserDirectly({ name: "Head Two", email: "h2@test.local", password: "Password123", role: "manager" });
  team = (await admin.post("/api/v1/teams").send({ name: "Testing Team", headManagerId: String(head._id) })).body.data;
  otherTeam = (await admin.post("/api/v1/teams").send({ name: "Sale Team", headManagerId: String(otherHead._id) })).body.data;
});

describe("every field of the user form is saved and comes back", () => {
  it("create → GET returns every field", async () => {
    const all = {
      ...PROFILE,
      phone: "+91 98100 22222",
      designation: "Executive - Service",
      department: "service",
      workType: "office",
      managerId: String(otherHead._id),
      teamId: team._id,
    };
    const created = await create(all);

    expect(await get(created._id)).toMatchObject({ name: "Ravi Verma", email: "ravi@test.local", role: "employee", ...all, teamName: "Testing Team" });
  });

  it.each([
    ["dateOfBirth", "1990-01-02T06:30:00.000Z"],
    ["joiningDate", "2026-11-05T06:30:00.000Z"],
    ["address", "New address"],
    ["emergencyContactName", "Someone Else"],
    ["emergencyContactPhone", "+91 90000 00000"],
    ["baseSalary", 55000],
    ["role", "manager"],
    ["department", "sales"],
    ["workType", "office"],
    ["designation", "Site Lead"],
    ["phone", "+91 98111 11111"],
  ])("edit %s → GET returns the new value, the rest is kept", async (field, value) => {
    const created = await create({ ...PROFILE, teamId: team._id });
    expect((await admin.patch(`/api/v1/users/${created._id}`).send({ [field]: value })).status).toBe(200);

    expect(await get(created._id)).toMatchObject({ ...PROFILE, teamId: team._id, [field]: value });
  });

  it("without the optional fields a user is still created", async () => {
    const saved = await get((await create())._id);
    expect(saved.baseSalary).toBeNull();
    expect(saved.dateOfBirth).toBeNull();
    expect(saved.teamId).toBeNull();
  });

  it.each([
    ["dateOfBirth", "not a date"],
    ["joiningDate", 5],
    ["address", 5],
    ["emergencyContactName", {}],
    ["baseSalary", -1],
    ["teamId", "nope"],
    ["teamId", "64b000000000000000000000"],
  ])("a bad %s is refused, naming the field, on create and on edit", async (field, value) => {
    const refused = await admin.post("/api/v1/auth/register").send({ name: "X", email: "x@test.local", password: "Password123", role: "employee", [field]: value });
    expect(refused.status).toBe(400);
    expect(refused.body.errors[0].field).toBe(field);
    const edit = await admin.patch(`/api/v1/users/${head._id}`).send({ [field]: value });
    expect(edit.status).toBe(400);
    expect(edit.body.errors[0].field).toBe(field);
  });

  it("basic salary comes back to an admin or accountant, not to the person or their manager", async () => {
    const created = await create({ ...PROFILE, managerId: String(head._id) });
    await User.updateOne({ _id: created._id }, { mustChangePassword: false });
    await User.updateOne({ _id: head._id }, { permissions: { users: { view_team: true } } });
    await createUserDirectly({ name: "Acc", email: "acc@test.local", password: "Password123", role: "accountant", permissions: { users: { view_all: true } } });
    const manager = await loginAsAgent(app, "h1@test.local", "Password123");
    const accountant = await loginAsAgent(app, "acc@test.local", "Password123");
    const self = await loginAsAgent(app, "ravi@test.local", "Password123");

    expect((await get(created._id)).baseSalary).toBe(42000);
    expect((await get(created._id, accountant)).baseSalary).toBe(42000);
    const seenByManager = await get(created._id, manager);
    expect(seenByManager.name).toBe("Ravi Verma");
    expect(seenByManager).not.toHaveProperty("baseSalary");
    expect(await get(created._id, self)).not.toHaveProperty("baseSalary");
    expect((await admin.get("/api/v1/users")).body.data.every((user) => !("baseSalary" in user))).toBe(true);
  });
});

describe("one team, the same everywhere", () => {
  it("the team stays when the reporting manager is someone else", async () => {
    const user = await create({ teamId: team._id, managerId: String(otherHead._id) });
    expect(await teamEverywhere(user._id)).toBe("Testing Team");
    await admin.patch(`/api/v1/users/${user._id}`).send({ managerId: String(head._id) });
    await admin.patch(`/api/v1/users/${user._id}`).send({ managerId: null });
    expect(await teamEverywhere(user._id)).toBe("Testing Team");
  });

  it("changing the team on the user moves the membership, and clearing it removes it", async () => {
    const user = await create({ teamId: team._id, managerId: String(head._id) });
    await admin.patch(`/api/v1/users/${user._id}`).send({ teamId: otherTeam._id });
    expect(await teamEverywhere(user._id)).toBe("Sale Team");
    expect(await membersOf(team._id)).toEqual([]);
    await admin.patch(`/api/v1/users/${user._id}`).send({ teamId: null });
    expect(await teamEverywhere(user._id)).toBeNull();
    expect((await get(user._id)).managerId).toBe(String(head._id));
  });

  it("add and remove on the Teams page show on the user", async () => {
    const user = await create();
    await admin.post(`/api/v1/teams/${team._id}/members`).send({ userId: user._id });
    expect(await teamEverywhere(user._id)).toBe("Testing Team");
    expect((await get(user._id)).managerId).toBe(String(head._id));
    await admin.post(`/api/v1/teams/${otherTeam._id}/members`).send({ userId: user._id });
    expect(await teamEverywhere(user._id)).toBe("Sale Team");
    expect((await get(user._id)).managerId).toBe(String(otherHead._id));
    await admin.delete(`/api/v1/teams/${otherTeam._id}/members/${user._id}`);
    expect(await teamEverywhere(user._id)).toBeNull();
    expect((await get(user._id)).managerId).toBeNull();
  });

  it("adding someone who reports to a different manager keeps that manager; so does removing them", async () => {
    const user = await create({ managerId: String(otherHead._id), teamId: null });
    await admin.post(`/api/v1/teams/${team._id}/members`).send({ userId: user._id });
    expect(await teamEverywhere(user._id)).toBe("Testing Team");
    await admin.delete(`/api/v1/teams/${team._id}/members/${user._id}`);
    expect((await get(user._id)).managerId).toBe(String(otherHead._id));
  });

  it("removing someone from a team they are not in changes nothing", async () => {
    const user = await create({ teamId: team._id, managerId: String(head._id) });
    await admin.delete(`/api/v1/teams/${otherTeam._id}/members/${user._id}`);
    expect(await teamEverywhere(user._id)).toBe("Testing Team");
  });

  it("a user from before teams were stored is in their manager's team, in ONE team, without any write", async () => {
    const old = await createUserDirectly({ name: "Old Hand", email: "old@test.local", password: "Password123", role: "employee", managerId: head._id });
    await admin.post("/api/v1/teams").send({ name: "A Newer Team", headManagerId: String(head._id) });

    expect(await teamEverywhere(old._id)).toBe("Testing Team");
    expect(await User.collection.findOne({ _id: old._id })).not.toHaveProperty("teamId");
  });

  it("members stay when their team gets a new head", async () => {
    const old = await createUserDirectly({ name: "Old Hand", email: "old@test.local", password: "Password123", role: "employee", managerId: head._id });
    const user = await create({ teamId: team._id });
    await admin.patch(`/api/v1/teams/${team._id}`).send({ headManagerId: String(otherHead._id) });
    expect(await teamEverywhere(old._id)).toBe("Testing Team");
    expect(await teamEverywhere(user._id)).toBe("Testing Team");
  });

  it("a deleted team leaves its members with no team", async () => {
    const user = await create({ teamId: team._id });
    await admin.delete(`/api/v1/teams/${team._id}`);
    expect(await teamEverywhere(user._id)).toBeNull();
  });

  it("the person's own Team page shows the same team, whoever they report to", async () => {
    const user = await create({ teamId: team._id, managerId: String(otherHead._id) });
    await User.updateOne({ _id: user._id }, { mustChangePassword: false });
    const self = await loginAsAgent(app, "ravi@test.local", "Password123");
    const mine = (await self.get("/api/v1/teams/mine")).body.data;
    expect(mine.name).toBe("Testing Team");
    expect(mine.head.name).toBe("Head One");
  });
});

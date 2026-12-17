import { roleLabel, roleTitle } from "./roles.constants";

// Overnight 12 Dec walk: the Me card's chip read "employee" — a role that
// starts a line or stands alone reads "Executive", like the Home greeting.
test("roleTitle starts with a capital; roleLabel stays mid-sentence lowercase", () => {
  expect(roleTitle("employee")).toBe("Executive");
  expect(roleTitle("sales_associate")).toBe("Sales associate");
  expect(roleTitle(undefined)).toBe("");
  expect(roleLabel("manager")).toBe("manager");
});

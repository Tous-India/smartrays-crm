import { departmentLabel, departmentLine, setAddedDepartments } from "./hr.utils";

// Owner, 14 Dec: the app shows a department's LABEL for every department,
// including ones the admin adds on the web, never the stored value.
afterEach(() => setAddedDepartments([]));

test("built-in departments show their label", () => {
  expect(departmentLabel("service")).toBe("Services");
  expect(departmentLabel("finance")).toBe("Finance");
});

test("a department the admin added on the web shows the admin's label", () => {
  setAddedDepartments([
    { value: "sales", label: "Sales", builtIn: true },
    { value: "hr_admin", label: "HR & Admin", builtIn: false },
  ]);
  expect(departmentLabel("hr_admin")).toBe("HR & Admin");
  expect(departmentLine({ department: "hr_admin", workType: "office" })).toBe("HR & Admin · Office");
});

test("before the list has loaded, an added department still reads as words, never the stored value", () => {
  expect(departmentLabel("human_resources")).toBe("Human resources");
  expect(departmentLabel("human_resources")).not.toContain("_");
});

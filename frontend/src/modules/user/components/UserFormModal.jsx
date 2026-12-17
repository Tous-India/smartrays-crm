import { useEffect, useState } from "react";
import { validatedValues } from "../../../utils/form.utils";
import dayjs from "dayjs";
import { Modal, Form, Input, Select, InputNumber, DatePicker, Row, Col, Divider, Button, Alert } from "antd";
import { duplicateUserMessage } from "../utils/duplicateUser.utils";
import useUserDirectory from "../../../hooks/useUserDirectory";
import useTeamOptions from "../../team/hooks/useTeamOptions";
import pickerStatus from "../../../components/pickerStatus";
import { ROUTE_PATHS } from "../../../constants/routePaths.constants";
import useSessionStore from "../../../store/sessionStore";
import useOrgOptions from "../hooks/useOrgOptions";
import AddOrgOptionModal from "./AddOrgOptionModal";
import { USER_ROLES, USER_ROLE_LABELS } from "../constants/user.constants";
import { suggestedRoleFor } from "../constants/orgOptions.constants";
import { WORK_TYPE_OPTIONS } from "../../attendance/attendanceRules.constants";

/** What the form calls each field — for "Please fix: …" and server errors. */
const FIELD_LABELS = {
  name: "Name",
  email: "Email",
  phone: "Phone",
  password: "Password",
  role: "Role",
  managerId: "Reporting Manager",
  designation: "Designation",
  department: "Department",
  workType: "Work type",
  dateOfBirth: "Date of Birth",
  joiningDate: "Joining Date",
  baseSalary: "Base Salary (Monthly)",
  address: "Address",
  emergencyContactName: "Emergency Contact Name",
  emergencyContactPhone: "Emergency Contact Phone",
};

// The server's wording for a refused manager is written for developers (and
// the app translates it as is), so the form says it in plain words.
const FRIENDLY_SERVER_MESSAGES = {
  "managerId does not match an existing user": "That reporting manager was not found. Pick another.",
  "managerId must belong to a user with role manager or admin": "The reporting manager must be a Manager or an Admin.",
};

export const PASSWORD_RULE_TEXT = "At least 8 characters. They set their own at first sign-in.";

/** The list, plus a stored value that is not in it (an old free-text title, say) so it still shows. */
function withCurrentValue(options, value) {
  if (!value || options.some((option) => option.value === value)) {
    return options;
  }
  return [...options, { value, label: value }];
}

/** "+ Add designation" / "+ Add department" under a picker — admin only. */
function AddOptionLink({ children, onClick }) {
  return (
    <Button type="link" size="small" className="p-0" onClick={onClick}>
      + {children}
    </Button>
  );
}

/**
 * Department and work type (owner, 2026-12-11). Work type decides the
 * attendance rule: OFFICE staff are expected at the office (a check-in
 * outside it is flagged), FIELD staff check in anywhere with a photo.
 * Departments are the shared list (2026-12-14) plus the admin's additions.
 */
function WorkFields({ departmentOptions, departmentStatus, onAddDepartment }) {
  return (
    <Row gutter={16}>
      <Col xs={24} sm={12}>
        <Form.Item
          label="Department"
          name="department"
          extra={onAddDepartment ? <AddOptionLink onClick={onAddDepartment}>Add department</AddOptionLink> : null}
        >
          <Select allowClear placeholder="No department yet" options={departmentOptions} {...departmentStatus} />
        </Form.Item>
      </Col>
      <Col xs={24} sm={12}>
        <Form.Item label="Work type" name="workType" initialValue="field">
          <Select options={WORK_TYPE_OPTIONS} />
        </Form.Item>
      </Col>
    </Row>
  );
}

// Create-mode-only role options (2026-07-30 rework) — "Customer" is removed
// entirely (customer accounts are only ever created via the existing self-
// signup, email-domain-match flow, never through internal User Management)
// and "Sales Associate" is dropped too, per this task's own explicit
// instruction: new sales_associate accounts can no longer be created from
// this form going forward. Existing sales_associate/customer accounts are
// completely unaffected — Edit mode below still shows the full USER_ROLES
// list, so an admin can still view/edit one without being blocked by this
// narrower create-only list.
//
// Labels come from the shared `USER_ROLE_LABELS` (user.constants.js) — the one
// place "Executive" is mapped onto the `employee` value.
//
// Designations (owner, 2026-12-14) suggest a role, and two of them suggest
// roles this list did not offer: "CEO / MD" → Admin and "Executive - Sales"
// → Sales Associate. Both are offered again so the suggestion can be used on
// create; an admin could already give either role through Edit.
const CREATE_ROLE_OPTIONS = [
  { value: "manager", label: USER_ROLE_LABELS.manager },
  { value: "employee", label: USER_ROLE_LABELS.employee },
  { value: "sales_associate", label: USER_ROLE_LABELS.sales_associate },
  // Accountant (owner, Part 3, 2026-12-11) — creatable directly, so the new
  // user starts with the accountant template rather than a manager's or
  // executive's (owner walk-through, 11 Dec 2026).
  { value: "accountant", label: USER_ROLE_LABELS.accountant },
  { value: "admin", label: USER_ROLE_LABELS.admin },
];

/**
 * Shared create/edit form for the User Management screen. Create posts to
 * the existing admin-gated `POST /auth/register` (no separate `POST /users`
 * — matches the backend's single account-creation path, see
 * backend/README.md's Auth section); edit uses the existing
 * `PATCH /users/:id`, which already allows an admin to set `role`/
 * `managerId`/`baseSalary` alongside `name`/`email`/`phone` — no new backend
 * endpoint needed for either mode.
 *
 * Create mode was reworked 2026-07-30 into a compact 4-row layout with a
 * "Department" field (a Team picker) replacing the standalone "Manager"
 * dropdown. Since 17 Dec 2026 the team is saved in its own right
 * (`teamId`): the team and the Reporting Manager are separate choices. Picking
 * a team only fills an EMPTY manager with its head, and never replaces one.
 *
 * 2026-12-14 (owner, "New User: OK does nothing"): create now ALSO shows the
 * Reporting Manager itself (the Team picker just fills it), and every reason
 * a save can stop is visible — under the field, or at the top of the form.
 */

/**
 * Personal + Employment, defined ONCE and rendered by both create and edit
 * (§7.48, 2026-08-11).
 *
 * The two modes branch on `mode === "edit"` with separate field lists, and
 * that duplication is exactly how the salary label drifted — "Salary" in one,
 * "Base Salary" in the other, for the same field (fixed in 9ee7bea). Rather
 * than unify the whole form, which would fight the genuine differences (create
 * has password and a Department picker; edit has Role and Manager), only the
 * NEW sections are shared. That removes the drift risk where it would
 * otherwise be reintroduced, without pretending the Account section is the
 * same in both modes when it isn't.
 *
 * THREE per row on a wide modal, two at `sm`, one below (2026-08-11). The
 * spans are responsive rather than a fixed column count so the form degrades
 * by itself instead of needing a second layout: `NARROW` is a third of the row
 * at `lg`, half at `sm`, full below. Address takes a whole row — an address
 * wrapped into a third of a modal reads badly, and it is the one free-text
 * field here.
 */

/** A short field: 3 per row at lg, 2 at sm, 1 below. */
const NARROW = { xs: 24, sm: 12, lg: 8 };
/** Email — kept wider than a third, per the field's own content. */
const WIDE = { xs: 24, sm: 24, lg: 16 };

function HrProfileSections() {
  return (
    <>
      <Divider orientation="left" orientationMargin={0}>
        Personal
      </Divider>
      <Row gutter={16}>
        <Col {...NARROW}>
          <Form.Item label="Date of Birth" name="dateOfBirth">
            <DatePicker className="w-full" />
          </Form.Item>
        </Col>
        <Col {...NARROW}>
          <Form.Item label="Emergency Contact Name" name="emergencyContactName">
            <Input />
          </Form.Item>
        </Col>
        <Col {...NARROW}>
          <Form.Item label="Emergency Contact Phone" name="emergencyContactPhone">
            <Input />
          </Form.Item>
        </Col>
        <Col span={24}>
          <Form.Item label="Address" name="address">
            <Input.TextArea rows={2} />
          </Form.Item>
        </Col>
      </Row>

      <Divider orientation="left" orientationMargin={0}>
        Employment
      </Divider>
      <Row gutter={16}>
        <Col {...NARROW}>
          <Form.Item label="Joining Date" name="joiningDate">
            <DatePicker className="w-full" />
          </Form.Item>
        </Col>
        {/*
          MONTHLY, and the label has to say so (2026-08-12). The leave report
          divides this by the calendar days IN A MONTH
          (`salaryCalculation.service.js#perDayRate`), and Payroll's own
          `dailyRate` does the same — so an annual figure typed here produces a
          Net Payable roughly 12× too high, silently and with no error.
          Rendered once here, so create and edit cannot drift apart again the
          way "Salary"/"Base Salary" did (9ee7bea).

          Deliberately NO range validation: a legitimate salary can be almost
          any figure, and a warning that fires on real values trains people to
          dismiss warnings.
        */}
        <Col {...NARROW}>
          <Form.Item
            label="Base Salary (Monthly)"
            name="baseSalary"
            extra="Monthly gross — used for the per-day rate in the leave report."
          >
            <InputNumber min={0} style={{ width: "100%" }} prefix="₹" />
          </Form.Item>
        </Col>
      </Row>
    </>
  );
}

function UserFormModal({ open, mode, initialUser, onCancel, onSubmit, onOpenUser, isSubmitting }) {
  const [form] = Form.useForm();
  // The server's "this email/phone already belongs to …" (owner, 2026-12-12):
  // { field, existingUser } — shown under that field until it is changed.
  const [duplicate, setDuplicate] = useState(null);
  // Owner, 2026-12-14 ("OK does nothing"): anything that stops the save and
  // has no field of its own is said at the top of the form. Never nothing.
  const [formError, setFormError] = useState(null);
  // { designation, role } when the picked designation suggests a role other
  // than the one already chosen — the admin decides.
  const [roleSuggestion, setRoleSuggestion] = useState(null);
  const [addingKind, setAddingKind] = useState(null); // "designation" | "department"
  // Asked for each time the form opens, so a person or team added meanwhile is there.
  const { users, isLoading: peopleLoading, error: peopleError, refetch: refetchPeople } = useUserDirectory({ enabled: open });
  const { teams, isLoading: teamsLoading, error: teamsError, refetch: refetchTeams } = useTeamOptions({ enabled: open });
  const { designations, departments, isLoading: orgLoading, error: orgError, refetch: refetchOrgOptions } = useOrgOptions({ enabled: open });
  // undefined: the admin has not touched the Team; null: they cleared it.
  const [pickedTeamId, setPickedTeamId] = useState(undefined);
  const isAdmin = useSessionStore((state) => state.user?.role === "admin");
  const designationValue = Form.useWatch("designation", form);
  const departmentValue = Form.useWatch("department", form);
  const managerValue = Form.useWatch("managerId", form);
  const designationOptions = withCurrentValue(
    designations.map((option) => ({ value: option.value, label: option.label })),
    designationValue
  );
  const departmentOptions = withCurrentValue(
    departments.map((option) => ({ value: option.value, label: option.label })),
    departmentValue
  );

  // A manager must be role "manager" or "admin" (enforced server-side too,
  // user.service.js#ensureValidManagerId) — narrow the picker to match so an
  // admin isn't offered a choice the backend will just reject.
  const managerOptions = users
    .filter((user) => user.role === "manager" || user.role === "admin")
    .map((user) => ({ value: user._id, label: user.name }));

  const teamOptions = teams.map((team) => ({
    value: team._id,
    label: team.type ? `${team.name} (${team.type})` : team.name,
    headManagerId: team.headManagerId,
  }));
  const savedTeamId = mode === "edit" ? initialUser?.teamId : undefined;
  if (savedTeamId && !teamOptions.some((team) => team.value === savedTeamId)) {
    // Not in the list (still loading, or no longer active): show its name.
    teamOptions.push({ value: savedTeamId, label: initialUser.teamName || "Current team", headManagerId: null });
  }
  // What the admin picked, else the saved team, else — nobody has said yet —
  // the team the Reporting Manager heads.
  const managersTeamId = teamOptions.find((team) => managerValue && team.headManagerId === managerValue)?.value;
  const teamValue = pickedTeamId !== undefined ? pickedTeamId : savedTeamId !== undefined ? savedTeamId : managersTeamId;
  const orgStatus = (what, options) => pickerStatus({ what, options, isLoading: orgLoading, error: orgError, onRetry: refetchOrgOptions });

  // Every opening starts clean: the values outlive the closed modal, and a save
  // closes it from the page without Cancel's reset (client bug, 16 Dec 2026).
  // Its own effect: an edit's record is fetched again while the form is open.
  useEffect(() => {
    if (open) {
      form.resetFields();
      setDuplicate(null);
      setFormError(null);
      setRoleSuggestion(null);
      setPickedTeamId(undefined);
    }
  }, [open, form]);

  useEffect(() => {
    if (open) {
      // AntD DatePicker needs a dayjs value, not the ISO string the API
      // returns — without this the pickers render empty when editing a user
      // who HAS a date, which reads as "not set" and would silently clear it
      // on save.
      const saved =
        mode === "edit" && initialUser
          ? {
              ...initialUser,
              dateOfBirth: initialUser.dateOfBirth ? dayjs(initialUser.dateOfBirth) : null,
              joiningDate: initialUser.joiningDate ? dayjs(initialUser.joiningDate) : null,
            }
          : {};
      // The full record lands a moment after the form opens: it must not
      // replace what the admin has already changed.
      form.setFieldsValue(Object.fromEntries(Object.entries(saved).filter(([name]) => !form.isFieldTouched(name))));
    }
  }, [open, mode, initialUser, form]);

  /** Sets a field on the admin's behalf; counts as their change, like typing in it. */
  function setAsChanged(name, value) {
    form.setFields([{ name, value, errors: [], touched: true }]);
  }

  // Owner, 17 Dec 2026: a manager already set is never changed by the Team;
  // an empty one is filled with the team's head (not with the person themselves).
  function handleTeamChange(teamId) {
    const head = teamOptions.find((option) => option.value === teamId)?.headManagerId;
    setPickedTeamId(teamId ?? null);
    if (head && !managerValue && !(mode === "edit" && head === initialUser?._id)) {
      setAsChanged("managerId", head);
    }
  }

  /**
   * The form as the server needs it: a cleared picker is `undefined` in AntD
   * and would be left out of the request, so the old value would stay; and the
   * team, which has no field of its own. A team nobody could know yet (the
   * list did not load) is left out rather than saved as "no team".
   */
  function toPayload(values) {
    const payload = { ...values };
    Object.keys(payload).forEach((name) => {
      if (payload[name] === undefined && form.isFieldTouched(name)) {
        payload[name] = null;
      }
    });
    if (teamValue || pickedTeamId === null || savedTeamId === null || (!teamsLoading && !teamsError)) {
      payload.teamId = teamValue ?? null;
    }
    return payload;
  }

  /**
   * A designation SUGGESTS a role (owner, 2026-12-14). With no role chosen
   * yet it fills the Role; with a different role already chosen it asks, and
   * the admin's choice stands until they accept.
   */
  function handleDesignationChange(designation) {
    const suggested = suggestedRoleFor(designation, designations);
    const current = form.getFieldValue("role");
    if (!suggested || suggested === current) {
      setRoleSuggestion(null);
      return;
    }
    if (!current) {
      setAsChanged("role", suggested);
      setRoleSuggestion(null);
      return;
    }
    setRoleSuggestion({ designation, role: suggested });
  }

  function acceptRoleSuggestion() {
    setAsChanged("role", roleSuggestion.role);
    setRoleSuggestion(null);
  }

  /** Shows a server refusal under its field when the form has that field, else at the top. */
  function showServerFieldError({ field, message }) {
    const text = FRIENDLY_SERVER_MESSAGES[message] || message;
    const fieldIsOnForm = Boolean(FIELD_LABELS[field]) && !(mode === "edit" && field === "password");
    if (fieldIsOnForm) {
      form.setFields([{ name: field, errors: [text] }]);
      try {
        form.scrollToField(field);
      } catch {
        // Scrolling is a nicety; the message is already under the field.
      }
    } else {
      setFormError(text);
    }
  }

  async function handleOk() {
    setFormError(null);
    const values = await validatedValues(form);
    if (!values) {
      // AntD already marks each field; this says which ones at the top, so
      // a field scrolled out of view never leaves OK looking dead.
      const invalid = form.getFieldsError().filter((entry) => entry.errors.length > 0);
      const labels = invalid.map((entry) => FIELD_LABELS[entry.name[0]] || entry.name[0]);
      setFormError(
        labels.length
          ? `Please fix the highlighted field${labels.length > 1 ? "s" : ""}: ${labels.join(", ")}.`
          : "Please fix the highlighted fields."
      );
      if (invalid[0]) {
        try {
          form.scrollToField(invalid[0].name);
        } catch {
          // As above.
        }
      }
      return;
    }
    setDuplicate(null);
    const result = await onSubmit(toPayload(values));
    if (result?.ok) {
      // Saved and closed — nothing of this attempt may show on the next open.
      setRoleSuggestion(null);
    }
    if (result?.duplicate) {
      setDuplicate(result.duplicate);
    } else if (result?.fieldError) {
      showServerFieldError(result.fieldError);
    } else if (result?.formError) {
      setFormError(result.formError);
    }
  }

  function handleValuesChange(changedValues) {
    if (duplicate && changedValues[duplicate.field] !== undefined) {
      setDuplicate(null);
    }
    if (formError) {
      setFormError(null);
    }
    if (roleSuggestion && changedValues.role !== undefined) {
      setRoleSuggestion(null);
    }
  }

  function handleOptionAdded(option) {
    const kind = addingKind;
    setAddingKind(null);
    refetchOrgOptions();
    if (option?.value) {
      setAsChanged(kind, option.value);
      if (kind === "designation" && option.suggestedRole) {
        // The new designation is not in `designations` until the refetch lands.
        const current = form.getFieldValue("role");
        if (!current) {
          setAsChanged("role", option.suggestedRole);
        } else if (current !== option.suggestedRole) {
          setRoleSuggestion({ designation: option.value, role: option.suggestedRole });
        }
      }
    }
  }

  /** Designation — the job title, separate from the role (owner, 2026-12-14). */
  function designationField() {
    return (
      <Form.Item
        label="Designation"
        name="designation"
        extra={
          roleSuggestion ? (
            <span data-testid="role-suggestion">
              {roleSuggestion.designation} usually has the role {USER_ROLE_LABELS[roleSuggestion.role] || roleSuggestion.role}.{" "}
              <Button type="link" size="small" className="p-0" onClick={acceptRoleSuggestion}>
                Use {USER_ROLE_LABELS[roleSuggestion.role] || roleSuggestion.role}
              </Button>
            </span>
          ) : isAdmin ? (
            <AddOptionLink onClick={() => setAddingKind("designation")}>Add designation</AddOptionLink>
          ) : null
        }
      >
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder="No designation yet"
          options={designationOptions}
          {...orgStatus("your added designations", designationOptions)}
          onChange={handleDesignationChange}
        />
      </Form.Item>
    );
  }

  function reportingManagerField() {
    return (
      <Form.Item label="Reporting Manager" name="managerId">
        <Select
          allowClear
          placeholder="No reporting manager"
          options={managerOptions}
          showSearch
          optionFilterProp="label"
          {...pickerStatus({
            what: "people",
            options: managerOptions,
            isLoading: peopleLoading,
            error: peopleError,
            onRetry: refetchPeople,
            empty: "No managers yet",
          })}
        />
      </Form.Item>
    );
  }

  /** Saved as `teamId` (toPayload). No `name`: until it is picked it shows the saved or the manager's team. */
  function teamField() {
    // Said only when it is not already the Reporting Manager beside it.
    const headId = teamOptions.find((team) => team.value === teamValue)?.headManagerId;
    const headName = headId && headId !== managerValue ? users.find((user) => user._id === headId)?.name : null;
    return (
      <Form.Item label="Team" htmlFor="user-form-team" extra={headName ? `Team head: ${headName}` : null}>
        <Select
          id="user-form-team"
          allowClear
          showSearch
          optionFilterProp="label"
          value={teamValue ?? undefined}
          options={teamOptions}
          placeholder="No team"
          onChange={handleTeamChange}
          {...pickerStatus({
            what: "teams",
            options: teamOptions,
            isLoading: teamsLoading,
            error: teamsError,
            onRetry: refetchTeams,
            empty: (
              <div className="flex items-center justify-between gap-2 px-3 py-1.5 text-sm">
                <span>No teams yet</span>
                {/* A new tab, so what is typed here is not lost. */}
                <a href={ROUTE_PATHS.SETTINGS_TEAMS} target="_blank" rel="noreferrer">
                  Create team
                </a>
              </div>
            ),
          })}
        />
      </Form.Item>
    );
  }

  /** Error status + message + "Open <name>" under the field the server named. */
  function duplicateProps(field) {
    if (duplicate?.field !== field) {
      return {};
    }
    return {
      validateStatus: "error",
      help: (
        <span>
          {duplicateUserMessage(duplicate)}{" "}
          {onOpenUser && (
            <Button
              type="link"
              size="small"
              className="p-0"
              onClick={() => {
                setDuplicate(null);
                setRoleSuggestion(null);
                onOpenUser(duplicate.existingUser);
              }}
            >
              Open {duplicate.existingUser.name}
            </Button>
          )}
        </span>
      ),
    };
  }

  function handleCancel() {
    form.resetFields();
    setDuplicate(null);
    setFormError(null);
    setRoleSuggestion(null);
    onCancel();
  }

  return (
    <>
      <Modal
        title={mode === "edit" ? "Edit User" : "New User"}
        open={open}
        onOk={handleOk}
        onCancel={handleCancel}
        confirmLoading={isSubmitting}
        destroyOnHidden
        // 780 rather than AntD's default 520 (2026-08-11): at 520 the narrow
        // fields could only sit two per row, and the form ran to 10 rows in edit
        // mode. The viewport cap below is what keeps it usable on a phone — the
        // width goes up, the cap stays.
        width={780}
        // AntD's Modal defaults to a fixed width, which is wider than a 390px
        // viewport and pushes the PAGE into horizontal scroll. Capping to the
        // viewport is what keeps this form usable on a phone; the sections
        // inside already collapse to one column below `sm`.
        // `top: 40` rather than AntD's default 100. This is PLACEMENT, not
        // density — the form is not 60px shorter, it simply stops leaving 100px
        // of dead space above a modal that is already taller than a 1024
        // viewport. It is what takes 1024 from a 13px residual scroll to none;
        // the density work above is what took it from 56px to 13px.
        style={{ maxWidth: "calc(100vw - 24px)", top: 40 }}
        // `Row gutter` applies -8px horizontal margins, and inside the padded
        // modal body Chrome counts that as 8px of scrollable overflow — measured
        // as scrollWidth 480 against clientWidth 472 at every width, in both
        // modes. It is a margin artifact, not content: nothing is actually cut
        // off, and clipping it is what removes the stray horizontal scrollbar.
        //
        // The reduced top/bottom padding is the same pairing LeadFormModal uses:
        // `app-compact-form` tightens the rhythm BETWEEN fields, this removes the
        // dead space above the first and below the last. Horizontal padding is
        // untouched — the form should not run into the modal's edges.
        styles={{ body: { overflowX: "hidden", paddingTop: 8, paddingBottom: 0 } }}
      >
        {formError && (
          <Alert type="error" showIcon message={formError} role="alert" data-testid="user-form-error" />
        )}
        {mode === "edit" ? (
          <Form form={form} layout="vertical" className="app-compact-form" onValuesChange={handleValuesChange}>
            <Divider orientation="left" orientationMargin={0}>
              Account
            </Divider>
            {/* These six were stacked one per row, which is why edit ran to ten
                rows against create's seven for the same twelve fields. */}
            <Row gutter={16}>
              <Col {...NARROW}>
                <Form.Item label="Name" name="name" rules={[{ required: true, message: "Name is required" }]}>
                  <Input />
                </Form.Item>
              </Col>
              <Col {...WIDE}>
                <Form.Item
                  label="Email"
                  name="email"
                  rules={[{ required: true, type: "email", message: "A valid email is required" }]}
                  {...duplicateProps("email")}
                >
                  <Input type="email" />
                </Form.Item>
              </Col>
              <Col {...NARROW}>
                <Form.Item label="Phone" name="phone" {...duplicateProps("phone")}>
                  <Input />
                </Form.Item>
              </Col>
              <Col {...NARROW}>
                <Form.Item
                  label="Role"
                  name="role"
                  rules={[{ required: true, message: "Role is required" }]}
                  extra="Changing the role resets this person's permissions to the new role's defaults."
                >
                  <Select options={USER_ROLES.map((role) => ({ value: role, label: USER_ROLE_LABELS[role] }))} />
                </Form.Item>
              </Col>
              {/* "Reporting Manager" (2026-12-14) — the same field the New User
                  form now has. */}
              <Col {...NARROW}>{reportingManagerField()}</Col>
              <Col {...NARROW}>{teamField()}</Col>
              {/* §7.4g — shown beside the name on the today's roster. Admin-only
                  (PRIVILEGED_FIELDS), so it appears here and not on EditProfile.
                  A dropdown since 2026-12-14; an older free-text title still
                  shows and saves as it is. */}
              <Col {...NARROW}>{designationField()}</Col>
            </Row>

            <WorkFields departmentOptions={departmentOptions} departmentStatus={orgStatus("your added departments", departmentOptions)} onAddDepartment={isAdmin ? () => setAddingKind("department") : null} />

            <HrProfileSections />
          </Form>
        ) : (
          <Form form={form} layout="vertical" className="app-compact-form" onValuesChange={handleValuesChange}>
            <Divider orientation="left" orientationMargin={0}>
              Account
            </Divider>
            {/* One flowing Row rather than three fixed pairs: the fields wrap
                themselves by span, so the same markup gives 3 per row at lg, 2 at
                sm and 1 below without a second layout. */}
            <Row gutter={16}>
              <Col {...NARROW}>
                <Form.Item label="Name" name="name" rules={[{ required: true, message: "Name is required" }]}>
                  <Input />
                </Form.Item>
              </Col>
              <Col {...WIDE}>
                <Form.Item
                  label="Email"
                  name="email"
                  rules={[{ required: true, type: "email", message: "A valid email is required" }]}
                  {...duplicateProps("email")}
                >
                  <Input type="email" />
                </Form.Item>
              </Col>
              <Col {...NARROW}>
                <Form.Item label="Phone" name="phone" {...duplicateProps("phone")}>
                  <Input />
                </Form.Item>
              </Col>
              <Col {...NARROW}>
                <Form.Item
                  label="Password"
                  name="password"
                  rules={[
                    { required: true, message: "Password is required" },
                    { min: 8, message: "Password must be at least 8 characters" },
                  ]}
                  // The rule, stated before the admin trips over it (2026-12-14).
                  extra={PASSWORD_RULE_TEXT}
                >
                  <Input.Password autoComplete="new-password" />
                </Form.Item>
              </Col>
              <Col {...NARROW}>
                <Form.Item label="Role" name="role" rules={[{ required: true, message: "Role is required" }]}>
                  <Select options={CREATE_ROLE_OPTIONS} placeholder="Pick a role" />
                </Form.Item>
              </Col>
              <Col {...NARROW}>{designationField()}</Col>
              {/* Owner, 2026-12-14: New User has a Reporting Manager, the same
                  field as Edit. Picking a Team still fills it with the head. */}
              <Col {...NARROW}>{reportingManagerField()}</Col>
              <Col {...NARROW}>{teamField()}</Col>
            </Row>

            <WorkFields departmentOptions={departmentOptions} departmentStatus={orgStatus("your added departments", departmentOptions)} onAddDepartment={isAdmin ? () => setAddingKind("department") : null} />

            {/* Base Salary now lives in the shared Employment section, so the
                two modes cannot drift apart again — it was "Salary" here and
                "Base Salary" in edit for the same field (9ee7bea). */}
            <HrProfileSections />
          </Form>
        )}
      </Modal>
      {/* A sibling, not a child: the admin adds a designation/department
          without leaving the user form. */}
      <AddOrgOptionModal
        open={Boolean(addingKind)}
        kind={addingKind || "designation"}
        onCancel={() => setAddingKind(null)}
        onAdded={handleOptionAdded}
      />
    </>
  );
}

export default UserFormModal;

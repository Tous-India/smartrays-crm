import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Table, Tag, Button, Space, Select } from "antd";
import NotificationsOffTag from "./NotificationsOffTag";
import FilterBar from "../../../components/ui/FilterBar";
import { statusTagColor } from "../../../theme/status";
import useUsers from "../hooks/useUsers";
import useTeams from "../../team/hooks/useTeams";
import useUserDirectory from "../../../hooks/useUserDirectory";
import useSessionStore from "../../../store/sessionStore";
import { ROUTE_PATHS } from "../../../constants/routePaths.constants";
import { USER_ROLES, USER_ROLE_LABELS } from "../constants/user.constants";
import useUserLifecycleActions from "../hooks/useUserLifecycleActions";
import UserLifecycleModals from "./UserLifecycleModals";
import UserActionButtons from "./UserActionButtons";
import ShareAppLinkButton from "../../appDownload/ShareAppLinkButton";
import useOrgOptions from "../hooks/useOrgOptions";
import { departmentLabel } from "../constants/orgOptions.constants";

/**
 * The User Management admin screen (§7.17) — closes a gap that existed
 * since Phase 0: the backend `user` module (roster CRUD, deactivate/
 * reactivate, manager assignment) has had working endpoints all along, but
 * no frontend screen ever consumed them. List scoping (admin sees
 * everyone, manager sees their own team) is entirely server-side
 * (`user.service.js#resolveVisibleUserFilter`) — this page renders
 * whatever `GET /users` returns, no client-side filtering by role.
 *
 * All account-lifecycle logic (create/edit, reset password, guarded
 * deactivate-with-reassignment, reactivate, guarded hard-delete) and its
 * modals live in `useUserLifecycleActions`/`UserLifecycleModals` (§7.32) —
 * shared with the User Detail page rather than a second copy here.
 */
function UserManagementPage() {
  const navigate = useNavigate();
  const currentUser = useSessionStore((state) => state.user);
  const isAdmin = currentUser?.role === "admin";

  const [roleFilter, setRoleFilter] = useState(undefined);
  const [teamFilter, setTeamFilter] = useState(undefined);
  const [activeFilter, setActiveFilter] = useState(undefined);
  const [departmentFilter, setDepartmentFilter] = useState(undefined);

  const filters = useMemo(
    () => ({
      role: roleFilter,
      teamId: teamFilter,
      isActive: activeFilter,
      department: departmentFilter,
      // Support logins are in no staff list; an admin manages them here.
      ...(isAdmin ? { includeInternal: true } : {}),
    }),
    [roleFilter, teamFilter, activeFilter, departmentFilter, isAdmin]
  );

  const { users, isLoading, refetch } = useUsers(filters);
  const { teams } = useTeams();
  const { users: userDirectory } = useUserDirectory();
  const actions = useUserLifecycleActions({ refetch });
  const { departments } = useOrgOptions();

  // The whole directory, not only the rows shown: a filter must not blank a manager's name.
  const managerNameById = new Map([...userDirectory, ...users].map((user) => [user._id, user.name]));

  const columns = [
    {
      title: "Name",
      dataIndex: "name",
      render: (name, user) => (
        <Space size={8} wrap>
          {name}
          {user.isInternal && <Tag className="m-0">Not staff</Tag>}
          <NotificationsOffTag user={user} />
        </Space>
      ),
    },
    { title: "Email", dataIndex: "email" },
    {
      title: "Role",
      dataIndex: "role",
      render: (role) => USER_ROLE_LABELS[role] || role,
    },
    // Job title and department (owner, 2026-12-14). An older free-text
    // designation shows exactly as it was typed.
    { title: "Designation", dataIndex: "designation", render: (designation) => designation || "—" },
    {
      title: "Department",
      dataIndex: "department",
      render: (department) => departmentLabel(department, departments) || "—",
    },
    { title: "Team", dataIndex: "teamName", render: (teamName) => teamName || "—" },
    {
      title: "Status",
      dataIndex: "isActive",
      render: (isActive) => (
        <Tag color={statusTagColor("customer", isActive ? "active" : "inactive")}>{isActive ? "Active" : "Inactive"}</Tag>
      ),
    },
    {
      title: "Manager",
      dataIndex: "managerId",
      render: (managerId) => (managerId ? managerNameById.get(managerId) || "—" : "—"),
    },
    {
      title: "Actions",
      key: "actions",
      // `onClick` here (not just on each button) is a belt-and-suspenders
      // stop against the row's own onRow.onClick navigating away underneath
      // a button press — AntD renders every button as a real nested
      // element inside this cell, so a bubbled click reaches the row's
      // handler unless stopped somewhere in between.
      onCell: () => ({ onClick: (event) => event.stopPropagation() }),
      render: (_, user) => (
        <UserActionButtons
          user={user}
          currentUser={currentUser}
          isAdmin={isAdmin}
          onEdit={actions.openEditForm}
          onResetPassword={actions.setResetPasswordTarget}
          onDeactivateClick={actions.handleDeactivateClick}
          onReactivate={actions.handleReactivate}
          onDelete={actions.setDeleteTarget}
        />
      ),
    },
  ];

  return (
    <div>
      {/* Wraps below the heading's width (2026-09-19) — beside two controls
          in a non-wrapping row the title broke across lines at 390. */}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="m-0 text-lg font-semibold text-ink-900">User Management</h2>
          <p className="mb-0 mt-0.5 text-sm text-ink-600">Everyone who can sign in, their role, manager and status.</p>
        </div>
        <Space wrap>
          <Link to={ROUTE_PATHS.SETTINGS_PERMISSIONS}>Permissions</Link>
          {isAdmin && <ShareAppLinkButton />}
          {isAdmin && (
            <Button type="primary" onClick={actions.openCreateForm}>
              New User
            </Button>
          )}
        </Space>
      </div>

      <FilterBar boxed className="mb-4">
        <Select
          allowClear
          placeholder="All Roles"
          style={{ width: 160 }}
          value={roleFilter}
          onChange={setRoleFilter}
          options={USER_ROLES.map((role) => ({ value: role, label: USER_ROLE_LABELS[role] }))}
        />
        <Select
          allowClear
          placeholder="All Teams"
          style={{ width: 200 }}
          value={teamFilter}
          onChange={setTeamFilter}
          options={teams.map((team) => ({ value: team._id, label: team.name }))}
        />
        {/* The real Department (2026-12-14) — the same list as the user form.
            The picker beside it was labelled "Departments" but lists teams. */}
        <Select
          allowClear
          placeholder="All Departments"
          style={{ width: 180 }}
          value={departmentFilter}
          onChange={setDepartmentFilter}
          options={departments.map((option) => ({ value: option.value, label: option.label }))}
        />
        <Select
          allowClear
          placeholder="Active or Inactive"
          style={{ width: 180 }}
          value={activeFilter}
          onChange={setActiveFilter}
          options={[
            { value: "true", label: "Active" },
            { value: "false", label: "Inactive" },
          ]}
        />
      </FilterBar>

      <Table
        rowKey="_id"
        loading={isLoading}
        dataSource={users}
        columns={columns}
        pagination={{ pageSize: 20 }}
        // Six columns cannot fit 390px. Without this the whole PAGE scrolled
        // sideways (measured +281px) and the name column squeezed to a
        // character a line — the same pattern every other list table uses
        // (`LeadsTable`, `PaymentsTable`, `CustomersTable`): the table that is
        // too wide scrolls inside its own container; the page does not.
        scroll={{ x: "max-content" }}
        sticky={{ offsetHeader: 64 }}
        onRow={(user) => ({
          onClick: (event) => {
            // AntD portals dropdown/picker popups to <body>, outside the
            // row's DOM — same guard LeadsTable's own row-click-to-detail
            // navigation already uses, reused verbatim rather than a
            // second copy of this exact check.
            if (event.target.closest(".ant-select-dropdown, .ant-picker-dropdown, .ant-dropdown, .ant-popover")) {
              return;
            }
            navigate(`/settings/users/${user._id}`);
          },
          className: "cursor-pointer",
        })}
      />

      <UserLifecycleModals actions={actions} userDirectory={userDirectory} />
    </div>
  );
}

export default UserManagementPage;

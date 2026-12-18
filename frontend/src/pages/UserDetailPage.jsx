import { useParams, useNavigate, Link } from "react-router-dom";
import { Skeleton, Result, Button, Tag, Row, Col } from "antd";
import NotificationsOffTag from "../modules/user/components/NotificationsOffTag";
import PageHeader from "../components/ui/PageHeader";
import { statusTagColor } from "../theme/status";
import { ArrowLeftOutlined } from "@ant-design/icons";
import useSessionStore from "../store/sessionStore";
import useUserDetail from "../modules/user/hooks/useUserDetail";
import useUserLifecycleActions from "../modules/user/hooks/useUserLifecycleActions";
import useTeams from "../modules/team/hooks/useTeams";
import useUserDirectory from "../hooks/useUserDirectory";
import UserActionButtons from "../modules/user/components/UserActionButtons";
import ResendWelcomeEmailButton from "../modules/user/components/ResendWelcomeEmailButton";
import UserLifecycleModals from "../modules/user/components/UserLifecycleModals";
import UserBasicInfoCard from "../modules/user/components/UserBasicInfoCard";
import UserAttendanceSummaryCard from "../modules/user/components/UserAttendanceSummaryCard";
import UserLeaveCard from "../modules/user/components/UserLeaveCard";
import UserTeamCard from "../modules/user/components/UserTeamCard";
import UserSelfEditCard from "../modules/user/components/UserSelfEditCard";
import UserOwnedLeadsCard from "../modules/user/components/UserOwnedLeadsCard";
import UserPermissionsCard from "../modules/user/components/UserPermissionsCard";
import UserPayrollHistoryCard from "../modules/user/components/UserPayrollHistoryCard";
import UserExpenseClaimsCard from "../modules/user/components/UserExpenseClaimsCard";
import { can } from "../utils/permission.utils";
import { ROUTE_PATHS } from "../constants/routePaths.constants";
import { USER_ROLE_LABELS } from "../modules/user/constants/user.constants";
import teamOf from "../modules/team/utils/teamOf";

const LEADS_OWNER_ROLES = ["sales_associate", "manager"];

/**
 * `/settings/users/:id` (§7.32) — the first dedicated User Detail view,
 * consolidating data already scattered across Attendance/Leave/Teams/
 * Leads/Payroll/Permissions onto one page rather than duplicating any of
 * their own fetching logic. Reached from `UserManagementPage`'s table:
 * clicking anywhere on a row navigates here; the existing icon-only Edit
 * button in that same row keeps working as a quick-edit modal without
 * navigating away — this page ALSO has its own Edit action (reusing the
 * exact same `UserActionButtons`/`UserFormModal`), so both paths stay
 * available rather than removing the list's own quick-edit.
 *
 * Header + Basic Info both come from the one blocking `useUserDetail` fetch
 * (mirrors `CustomerDetailPage`'s own "core entity" 404/spinner handling).
 * Every other section (Attendance/Leave/Team/Leads/Permissions/Payroll)
 * fetches independently inside its own card component — the same
 * "one section's fetch failing never breaks another" principle Dashboard's
 * own widgets already establish (`WidgetCard`, reused directly by every
 * card here rather than a second loading/error/empty shell).
 */
function UserDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const currentUser = useSessionStore((state) => state.user);
  const isAdmin = currentUser?.role === "admin";

  const { user, isLoading, error, refetch } = useUserDetail(id);
  // Cards whose list the server refuses to this person are left out (2026-12-15):
  // the team card used to say "Not assigned to a team", the permissions card an error.
  const canSeeTeams = can(currentUser, "teams", "manage") || can(currentUser, "teams", "view_team");
  const { teams, isLoading: isTeamsLoading } = useTeams(undefined, { enabled: canSeeTeams });
  // Expense claims (2026-12-07): everyone's for view_all, a direct report's
  // for their manager.
  const isDirectReport = (person) => person && String(person.managerId?._id || person.managerId) === String(currentUser?._id);
  const { users: userDirectory } = useUserDirectory();
  const actions = useUserLifecycleActions({
    refetch,
    onDeleted: () => navigate(ROUTE_PATHS.SETTINGS_USERS),
  });

  const expenseScope = can(currentUser, "expenses", "view_all")
    ? "all"
    : can(currentUser, "expenses", "view_team") && isDirectReport(user)
      ? "team"
      : null;

  if (isLoading) {
    return (
      <div aria-busy="true">
        <Skeleton active title={{ width: "30%" }} paragraph={{ rows: 1 }} />
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="rounded-xl border border-ink-200 p-5">
              <Skeleton active paragraph={{ rows: 3 }} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error || !user) {
    return (
      <Result
        status="404"
        title="User not found"
        extra={
          <Link to={ROUTE_PATHS.SETTINGS_USERS}>
            <Button type="primary">Back to User Management</Button>
          </Link>
        }
      />
    );
  }

  const managerName = user.managerId ? userDirectory.find((candidate) => candidate._id === user.managerId)?.name : null;
  const ledTeam = teams.find((team) => team.headManagerId === user._id);
  const teamName = teamOf(user, teams)?.name || ledTeam?.name;
  const showOwnedLeads = LEADS_OWNER_ROLES.includes(user.role);

  return (
    <div>
      <Link to={ROUTE_PATHS.SETTINGS_USERS} className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-navy-700">
        <ArrowLeftOutlined /> Back to User Management
      </Link>

      <PageHeader
        title={user.name}
        description={
          <>
            {USER_ROLE_LABELS[user.role] || user.role}
            {teamName && ` · ${teamName}`}
          </>
        }
        extra={
          <>
            <Tag color={statusTagColor("customer", user.isActive ? "active" : "inactive")} className="!mr-0">
              {user.isActive ? "Active" : "Inactive"}
            </Tag>
            <NotificationsOffTag user={user} />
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
            {isAdmin && user.isActive && <ResendWelcomeEmailButton userId={user._id} />}
          </>
        }
      />

      <Row gutter={[16, 16]} className="mb-4">
        <Col span={24}>
          <UserAttendanceSummaryCard user={user} />
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} md={12} lg={8}>
          <UserBasicInfoCard
            user={user}
            managerName={managerName}
            canSeeSalary={isAdmin || currentUser?.role === "accountant"}
          />
        </Col>
        <Col xs={24} md={12} lg={8}>
          {canSeeTeams && <UserTeamCard user={user} teams={teams} isLoading={isTeamsLoading} />}

          {/* §7.39 — grants this person the right to edit their OWN name and
              phone. Their manager or an admin only; the backend enforces
              that, so a manager viewing someone else's report simply gets a
              refusal rather than a hidden control that half-works. */}
          <UserSelfEditCard user={user} onChanged={refetch} />
        </Col>
        <Col xs={24} md={12} lg={8}>
          <UserLeaveCard user={user} />
        </Col>
        {showOwnedLeads && (
          <Col xs={24} md={12} lg={8}>
            <UserOwnedLeadsCard user={user} />
          </Col>
        )}
        {can(currentUser, "permissions", "manage") && (
          <Col xs={24} md={12} lg={8}>
            <UserPermissionsCard user={user} />
          </Col>
        )}
        {isAdmin && (
          <Col xs={24} md={12} lg={8}>
            <UserPayrollHistoryCard userId={user._id} />
          </Col>
        )}
        {expenseScope && (
          <Col xs={24} md={12} lg={8}>
            <UserExpenseClaimsCard userId={user._id} scope={expenseScope} />
          </Col>
        )}
      </Row>

      <UserLifecycleModals actions={actions} userDirectory={userDirectory} />
    </div>
  );
}

export default UserDetailPage;

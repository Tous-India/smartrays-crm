import dayjs from "dayjs";
import SectionCard from "../../../components/ui/SectionCard";
import useOrgOptions from "../hooks/useOrgOptions";
import { departmentLabel } from "../constants/orgOptions.constants";

const showDate = (value) => (value ? dayjs(value).format("DD MMM YYYY") : "—");

/**
 * Plain fields straight off the already-fetched `user` record
 * (`UserDetailPage`'s own `useUserDetail`) — no separate fetch of its own,
 * unlike the sections below it. `managerName` is resolved from the
 * already-fetched user directory (shared with the Team card, one fetch for
 * both) rather than a second lookup.
 *
 * Date of birth, address, emergency contact and basic salary (client, 17 Dec
 * 2026): what the admin typed on the user form shows here too. The salary only
 * for an admin or an accountant — the server sends it to nobody else either.
 */
function UserBasicInfoCard({ user, managerName, canSeeSalary = false }) {
  // Department labels include the admin's additions (2026-12-14).
  const { departments } = useOrgOptions();

  return (
    <SectionCard title="Basic Info">
      <div className="flex flex-col gap-2 text-sm">
        <div>
          <span className="text-ink-500">Email:</span> {user.email}
        </div>
        <div>
          <span className="text-ink-500">Phone:</span> {user.phone || "—"}
        </div>
        {/* Job title, separate from the role (2026-12-14); an older
            free-text title shows exactly as typed. */}
        <div data-testid="user-designation">
          <span className="text-ink-500">Designation:</span> {user.designation || "—"}
        </div>
        <div data-testid="user-department">
          <span className="text-ink-500">Department:</span> {departmentLabel(user.department, departments) || "—"}
        </div>
        <div>
          <span className="text-ink-500">Reporting Manager:</span> {managerName || "—"}
        </div>
        {/* The Joining Date from the user form — not when the CRM account
            was made (audit, 2026-12-14). */}
        <div data-testid="user-joined">
          <span className="text-ink-500">Joined:</span>{" "}
          {showDate(user.joiningDate)}
        </div>
        <div data-testid="user-dob">
          <span className="text-ink-500">Date of Birth:</span> {showDate(user.dateOfBirth)}
        </div>
        <div data-testid="user-address">
          <span className="text-ink-500">Address:</span> {user.address || "—"}
        </div>
        <div data-testid="user-emergency-contact">
          <span className="text-ink-500">Emergency Contact:</span>{" "}
          {[user.emergencyContactName, user.emergencyContactPhone].filter(Boolean).join(" · ") || "—"}
        </div>
        {canSeeSalary && (
          <div data-testid="user-salary">
            <span className="text-ink-500">Base Salary (Monthly):</span>{" "}
            {user.baseSalary === null || user.baseSalary === undefined ? "—" : `₹${user.baseSalary.toLocaleString("en-IN")}`}
          </div>
        )}
      </div>
    </SectionCard>
  );
}

export default UserBasicInfoCard;

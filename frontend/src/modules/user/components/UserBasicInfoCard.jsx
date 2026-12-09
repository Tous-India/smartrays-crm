import dayjs from "dayjs";
import SectionCard from "../../../components/ui/SectionCard";

/**
 * Plain fields straight off the already-fetched `user` record
 * (`UserDetailPage`'s own `useUserDetail`) — no separate fetch of its own,
 * unlike the sections below it. `managerName` is resolved from the
 * already-fetched user directory (shared with the Team card, one fetch for
 * both) rather than a second lookup.
 *
 * Base salary is deliberately NOT shown here — `User.baseSalary` is
 * `select: false` at the schema level and `GET /users/:id` never opts back
 * in with `.select("+baseSalary")`, so there is currently no endpoint
 * anywhere in the app that actually returns a user's real stored salary
 * (even the existing Edit User form's own "Salary" field is never
 * pre-filled, for the same reason) — showing it here would need a backend
 * change, out of scope for this frontend-only task.
 */
function UserBasicInfoCard({ user, managerName }) {
  return (
    <SectionCard title="Basic Info">
      <div className="flex flex-col gap-2 text-sm">
        <div>
          <span className="text-ink-500">Email:</span> {user.email}
        </div>
        <div>
          <span className="text-ink-500">Phone:</span> {user.phone || "—"}
        </div>
        <div>
          <span className="text-ink-500">Manager:</span> {managerName || "—"}
        </div>
        <div>
          <span className="text-ink-500">Joined:</span>{" "}
          {user.createdAt ? dayjs(user.createdAt).format("DD MMM YYYY") : "—"}
        </div>
      </div>
    </SectionCard>
  );
}

export default UserBasicInfoCard;

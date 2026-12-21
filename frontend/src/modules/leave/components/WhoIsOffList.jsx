import { Avatar } from "antd";
import { initials } from "../whoIsOff.utils";

/** One person on leave: photo (or initials), name, designation, and a label. */
export function WhoIsOffRow({ person, label, testId = "who-is-off-row" }) {
  return (
    <li className="flex items-center gap-3 py-2" data-testid={testId}>
      <Avatar size={36} src={person.photo || undefined} className="shrink-0 !bg-navy-100 !text-xs !font-semibold !text-navy-700">
        {initials(person.name)}
      </Avatar>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium text-ink-900">{person.name}</div>
        {(person.designation || person.department) && <div className="truncate text-xs text-ink-500">{person.designation || person.department}</div>}
      </div>
      <span className="shrink-0 rounded-full bg-accent-bg px-2 py-0.5 text-xs font-medium text-accent-fg" data-testid="who-is-off-label">
        {label}
      </span>
    </li>
  );
}

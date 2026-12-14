import { useState } from "react";
import { App, Button, Tag } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import useOrgOptions from "../../user/hooks/useOrgOptions";
import AddOrgOptionModal from "../../user/components/AddOrgOptionModal";

/**
 * Departments on the Teams page (owner, 2026-12-14): EVERY department —
 * Sales, Projects, Services, Finance, Accounts and any the admin added —
 * even with nobody in it, with how many active people are in each. The same
 * list as the user form's Department (useOrgOptions). Counting reads the
 * `department` already on each user; nothing here writes to a user or team.
 *
 * `users` is the active-user directory the page already fetched.
 */
function DepartmentsSection({ users = [], canAdd = false }) {
  const { message } = App.useApp();
  const { departments, refetch } = useOrgOptions();
  const [isAdding, setIsAdding] = useState(false);

  const countByDepartment = users.reduce((counts, person) => {
    if (person.department) counts[person.department] = (counts[person.department] || 0) + 1;
    return counts;
  }, {});

  return (
    <section className="mb-4 rounded-xl border border-ink-200 bg-white p-3" aria-label="Departments" data-testid="departments-section">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="m-0 text-sm font-semibold text-ink-900">Departments</h3>
        {canAdd && (
          <Button size="small" icon={<PlusOutlined />} onClick={() => setIsAdding(true)}>
            Add department
          </Button>
        )}
      </div>
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
        {departments.map((department) => {
          const count = countByDepartment[department.value] || 0;
          return (
            <li
              key={department.value}
              className="flex items-center gap-2 rounded-lg border border-ink-200 bg-ink-50 px-3 py-1.5 text-sm"
              data-testid={`department-${department.value}`}
            >
              <span className="text-ink-900">{department.label}</span>
              <Tag className="!mr-0" aria-label={`${count} ${count === 1 ? "person" : "people"}`}>
                {count}
              </Tag>
            </li>
          );
        })}
      </ul>

      <AddOrgOptionModal
        open={isAdding}
        kind="department"
        onCancel={() => setIsAdding(false)}
        onAdded={(option) => {
          setIsAdding(false);
          message.success(`Department "${option?.label}" added`);
          refetch();
        }}
      />
    </section>
  );
}

export default DepartmentsSection;

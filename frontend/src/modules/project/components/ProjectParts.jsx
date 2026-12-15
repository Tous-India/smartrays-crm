import { Checkbox, Input, Select } from "antd";
import useUserDirectory from "../../../hooks/useUserDirectory";
import { STATUS_FILTERS } from "../useProjectList";

/** The shared filters: status, search, sales person, project manager, overdue. */
export function ProjectFilters({ filters, onChange, showStatus = true, searchPlaceholder = "Search project or customer" }) {
  const { users } = useUserDirectory();
  const staff = users.filter((user) => user.role !== "customer").map((user) => ({ value: user._id, label: user.name }));
  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="project-filters">
      {showStatus && (
        <Select aria-label="Status" className="w-28" value={filters.status} onChange={(status) => onChange({ ...filters, status })} options={STATUS_FILTERS} />
      )}
      <Input
        allowClear
        placeholder={searchPlaceholder}
        className="!w-44"
        value={filters.search || ""}
        onChange={(event) => onChange({ ...filters, search: event.target.value })}
      />
      <Select
        allowClear
        showSearch
        optionFilterProp="label"
        placeholder="Sales person"
        className="w-36"
        value={filters.salesPersonId || undefined}
        onChange={(salesPersonId) => onChange({ ...filters, salesPersonId })}
        options={staff}
      />
      <Select
        allowClear
        showSearch
        optionFilterProp="label"
        placeholder="Project manager"
        className="w-[150px]"
        value={filters.projectManagerId || undefined}
        onChange={(projectManagerId) => onChange({ ...filters, projectManagerId })}
        options={staff}
      />
      <Checkbox checked={Boolean(filters.overdue)} onChange={(event) => onChange({ ...filters, overdue: event.target.checked })}>
        Overdue
      </Checkbox>
    </div>
  );
}

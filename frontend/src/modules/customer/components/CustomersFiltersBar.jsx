import { Input, Select } from "antd";
import FilterBar from "../../../components/ui/FilterBar";
import useUserDirectory from "../../../hooks/useUserDirectory";
import { CUSTOMER_STATUS_LABELS } from "../constants/customer.constants";

const STATUS_OPTIONS = [
  { value: "all", label: "All" },
  ...Object.entries(CUSTOMER_STATUS_LABELS).map(([value, label]) => ({ value, label })),
];

/**
 * Filters per leads-customer-functional-spec.md's Customer List View: search
 * (company name/contacts — see CustomersListPage for why contacts aren't
 * actually searchable server-side yet), owner dropdown, and the status
 * filter (Active/Inactive/All) — the one control for viewing inactive
 * customers.
 *
 * A "Show Inactive" checkbox previously sat alongside this Select, driving
 * the exact same `status` filter value as a redundant two-state shortcut —
 * removed (it wasn't actually working, and duplicated what the Select
 * already covers with a finer three-way choice, including "Inactive only").
 * The Select remains the one and only way to view inactive customers.
 *
 * One toolbar row (UI redesign 2026-12): search on the left, then the
 * filters; it wraps on narrow screens. "Add Customer" moved to the page
 * header (CustomersListPage).
 */
function CustomersFiltersBar({ filters, onFilterChange }) {
  const { users } = useUserDirectory();

  const ownerOptions = [
    { value: "", label: "All owners" },
    ...users.map((user) => ({ value: user._id, label: user.name })),
  ];

  return (
    <FilterBar className="mb-4" data-testid="customers-filters-bar">
      <Input.Search
        allowClear
        placeholder="Search company name"
        defaultValue={filters.search}
        onSearch={(value) => onFilterChange({ search: value })}
        className="w-full sm:!w-64"
      />

      <Select
        aria-label="Owner"
        value={filters.owner || ""}
        options={ownerOptions}
        style={{ width: 180 }}
        onChange={(value) => onFilterChange({ owner: value })}
      />

      <Select
        aria-label="Status"
        value={filters.status || "active"}
        options={STATUS_OPTIONS}
        style={{ width: 140 }}
        onChange={(value) => onFilterChange({ status: value })}
      />
    </FilterBar>
  );
}

export default CustomersFiltersBar;

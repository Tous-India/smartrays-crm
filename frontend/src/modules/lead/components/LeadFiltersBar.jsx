import { Input, Select, Segmented, Button, Dropdown } from "antd";
import { PlusOutlined, UploadOutlined, DownloadOutlined, DownOutlined } from "@ant-design/icons";
import PermissionGate from "../../../routes/PermissionGate";
import { usePermission } from "../../../hooks/usePermission";
import useUserDirectory from "../../../hooks/useUserDirectory";
import { FOLLOW_UP_FILTER_OPTIONS, CLIENT_TYPE_OPTIONS } from "../constants/lead.constants";

/**
 * The page's own actions (UI redesign 2026-12): Import/Export and New Lead,
 * now on the right of the PageHeader instead of at the end of the filter row.
 *
 * Import and Export were two separate buttons; combined into one
 * "Import/Export" `Dropdown` menu button. Selecting either option calls the
 * exact same `onImport`/`onExport` handlers as before. Each option is still
 * independently permission-gated (`leads.view` for Export, `leads.create`
 * for Import), so a role holding only one of the two grants still sees just
 * that one option; the button itself only renders at all if at least one
 * grant is held.
 */
export function LeadPageActions({ onNewLead, onImport, onExport, isExporting }) {
  const canExport = usePermission("leads", "view");
  const canImport = usePermission("leads", "create");

  const importExportItems = [
    canExport && { key: "export", label: "Export Leads", icon: <DownloadOutlined /> },
    canImport && { key: "import", label: "Import Leads", icon: <UploadOutlined /> },
  ].filter(Boolean);

  function handleImportExportClick({ key }) {
    if (key === "export") {
      onExport();
    } else if (key === "import") {
      onImport();
    }
  }

  return (
    <>
      {importExportItems.length > 0 && (
        <Dropdown menu={{ items: importExportItems, onClick: handleImportExportClick }} trigger={["click"]}>
          <Button loading={isExporting}>
            Import/Export <DownOutlined />
          </Button>
        </Dropdown>
      )}
      <PermissionGate module="leads" action="create">
        <Button type="primary" icon={<PlusOutlined />} onClick={onNewLead}>
          New Lead
        </Button>
      </PermissionGate>
    </>
  );
}

/**
 * The full filter set from leads-customer-functional-spec.md's "Filters"
 * section (search/owner/follow-up/client type) plus the Table/Board view
 * toggle, as one toolbar row: search on the left, then the filters, the view
 * toggle on the right. It wraps on narrow screens, so nothing is ever pushed
 * past the right edge.
 */
function LeadFiltersBar({ filters, onFilterChange, view, onViewChange }) {
  const { users } = useUserDirectory();

  const ownerOptions = [
    { value: "", label: "All owners" },
    ...users.map((user) => ({ value: user._id, label: user.name })),
  ];

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2" data-testid="lead-filters-bar">
      <Input.Search
        allowClear
        placeholder="Search name, company, email, phone"
        defaultValue={filters.search}
        onSearch={(value) => onFilterChange({ search: value })}
        className="w-full sm:!w-64"
      />

      <Select
        value={filters.owner || ""}
        options={ownerOptions}
        style={{ width: 150 }}
        className="shrink-0"
        onChange={(value) => onFilterChange({ owner: value })}
      />

      <Select
        value={filters.followUp || ""}
        options={FOLLOW_UP_FILTER_OPTIONS}
        style={{ width: 140 }}
        className="shrink-0"
        onChange={(value) => onFilterChange({ followUp: value })}
      />

      <Select
        value={filters.clientType || ""}
        options={[{ value: "", label: "All client types" }, ...CLIENT_TYPE_OPTIONS]}
        style={{ width: 160 }}
        className="shrink-0"
        onChange={(value) => onFilterChange({ clientType: value })}
      />

      <Segmented
        value={view}
        onChange={onViewChange}
        className="shrink-0 sm:ml-auto"
        options={[
          { value: "table", label: "Table" },
          { value: "board", label: "Board" },
        ]}
      />
    </div>
  );
}

export default LeadFiltersBar;

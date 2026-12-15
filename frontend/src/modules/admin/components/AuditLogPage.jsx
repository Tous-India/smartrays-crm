import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, DatePicker, Pagination, Result, Select, Table, Tag } from "antd";
import { CloseOutlined } from "@ant-design/icons";
import FilterBar from "../../../components/ui/FilterBar";
import PageHeader from "../../../components/ui/PageHeader";
import { EmptyState, ErrorState } from "../../../components/ui/SectionCard";
import useSessionStore from "../../../store/sessionStore";
import useIsPhone from "../../../hooks/useIsPhone";
import useUserDirectory from "../../../hooks/useUserDirectory";
import { formatDateTime } from "../../../utils/date.utils";
import { listAuditLog } from "../api/adminApi";
import {
  ACTION_COLORS,
  ACTION_LABELS,
  ACTION_OPTIONS,
  ENTITY_TYPE_LABELS,
  ENTITY_TYPE_OPTIONS,
  changeText,
  roleLabel,
} from "./auditLabels";

const { RangePicker } = DatePicker;
const PAGE_SIZE = 25;

// Fields holding a user id: shown by the person's name when we know it.
const USER_REF_FIELDS = new Set(["ownerId", "managerId", "projectManagerId", "salesPersonId", "collectedBy"]);

function Changes({ changes, userNames }) {
  if (!changes || changes.length === 0) return <span className="text-ink-500">—</span>;

  return (
    <ul className="m-0 list-none space-y-0.5 p-0 text-sm text-ink-700">
      {changes.map((change) => {
        const named = USER_REF_FIELDS.has(change.field)
          ? {
              ...change,
              before: userNames.get(change.before) || change.before,
              after: userNames.get(change.after) || change.after,
            }
          : change;
        return (
          <li key={change.field} className="break-words">
            {changeText(named)}
          </li>
        );
      })}
    </ul>
  );
}

function Actor({ entry }) {
  return (
    <span className="whitespace-nowrap">
      <span className="font-medium text-ink-900">{entry.actorName || "Unknown"}</span>
      {entry.actorRole && <span className="audit-actor-role ml-1 text-xs text-ink-500">({roleLabel(entry.actorRole)})</span>}
    </span>
  );
}

function ActionTag({ action }) {
  return (
    <Tag color={ACTION_COLORS[action]} className="!m-0">
      {ACTION_LABELS[action] || action}
    </Tag>
  );
}

function What({ entry, onOnlyThis }) {
  return (
    <span>
      <span className="text-xs uppercase tracking-wide text-ink-500">{ENTITY_TYPE_LABELS[entry.entityType] || entry.entityType}</span>
      <br />
      <button
        type="button"
        className="cursor-pointer border-0 bg-transparent p-0 text-left font-medium text-ink-900 hover:underline"
        title="Show only this record's history"
        onClick={() => onOnlyThis(entry)}
      >
        {entry.entityLabel || "(no name)"}
      </button>
    </span>
  );
}

/**
 * `/admin/audit-log` (14 Dec 2026, after every lead on production was
 * bulk-deleted on 10 Dec with no record of who did it). Who created, edited,
 * deleted or restored which lead, customer, project, payment or user, and
 * when. The admin ROLE only: anyone else gets "Not authorized" and nothing
 * is fetched (the server also refuses, `requireAdmin`).
 */
function AuditLogView() {
  const isPhone = useIsPhone();
  const { users } = useUserDirectory();
  const [filters, setFilters] = useState({ entityType: undefined, action: undefined, actorId: undefined, range: null, entity: null });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ items: [], total: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const userNames = useMemo(() => new Map(users.map((u) => [u._id, u.name])), [users]);

  const params = useMemo(
    () => ({
      entityType: filters.entityType,
      action: filters.action,
      actorId: filters.actorId,
      entityId: filters.entity?.id,
      from: filters.range?.[0]?.format("YYYY-MM-DD"),
      to: filters.range?.[1]?.format("YYYY-MM-DD"),
      page,
      limit: PAGE_SIZE,
    }),
    [filters, page]
  );

  useEffect(() => {
    let isCurrent = true;
    listAuditLog(params)
      .then((response) => {
        if (!isCurrent) return;
        setResult(response.data.data || { items: [], total: 0 });
        setError(null);
      })
      .catch((err) => {
        if (isCurrent) setError(err?.response?.data?.message || "Couldn't load the audit log");
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });
    return () => {
      isCurrent = false;
    };
  }, [params, reloadKey]);

  const setFilter = useCallback((name, value) => {
    setIsLoading(true);
    setPage(1);
    setFilters((current) => ({ ...current, [name]: value }));
  }, []);

  const changePage = useCallback((next) => {
    setIsLoading(true);
    setPage(next);
  }, []);

  const onlyThis = useCallback(
    (entry) => setFilter("entity", { id: entry.entityId, label: entry.entityLabel || ENTITY_TYPE_LABELS[entry.entityType] }),
    [setFilter]
  );

  const hasFilters = Boolean(filters.entityType || filters.action || filters.actorId || filters.range || filters.entity);

  function clearFilters() {
    setIsLoading(true);
    setPage(1);
    setFilters({ entityType: undefined, action: undefined, actorId: undefined, range: null, entity: null });
  }

  function retry() {
    setIsLoading(true);
    setError(null);
    setReloadKey((key) => key + 1);
  }

  const columns = [
    { title: "When", dataIndex: "createdAt", width: 170, render: (value) => <span className="whitespace-nowrap">{formatDateTime(value)}</span> },
    { title: "Who", key: "who", render: (_, entry) => <Actor entry={entry} /> },
    { title: "Action", dataIndex: "action", render: (action) => <ActionTag action={action} /> },
    { title: "What", key: "what", render: (_, entry) => <What entry={entry} onOnlyThis={onlyThis} /> },
    { title: "Changes", dataIndex: "changes", render: (changes) => <Changes changes={changes} userNames={userNames} /> },
  ];

  const empty = (
    <EmptyState
      title="No activity found"
      description={hasFilters ? "Nothing matches these filters." : "Creates, edits, deletes and restores will show here."}
    />
  );

  return (
    <div>
      <PageHeader
        title="Audit log"
        description="Who created, edited, deleted or restored leads, customers, projects, payments and users — and when. Only the admin sees this page."
      />

      <FilterBar className="mb-4">
        <Select
          aria-label="Record type"
          placeholder="All records"
          allowClear
          className="w-full sm:w-44"
          value={filters.entityType}
          onChange={(value) => setFilter("entityType", value)}
          options={ENTITY_TYPE_OPTIONS}
        />
        <Select
          aria-label="Action"
          placeholder="All actions"
          allowClear
          className="w-full sm:w-44"
          value={filters.action}
          onChange={(value) => setFilter("action", value)}
          options={ACTION_OPTIONS}
        />
        <Select
          aria-label="Done by"
          placeholder="Anyone"
          allowClear
          showSearch
          optionFilterProp="label"
          className="w-full sm:w-52"
          value={filters.actorId}
          onChange={(value) => setFilter("actorId", value)}
          options={users.map((u) => ({ value: u._id, label: u.name }))}
        />
        <RangePicker
          aria-label="Date range"
          className="w-full sm:w-auto"
          value={filters.range}
          onChange={(value) => setFilter("range", value)}
          allowClear
        />
        {filters.entity && (
          <Tag closable onClose={() => setFilter("entity", null)} className="!m-0 self-center">
            Only: {filters.entity.label}
          </Tag>
        )}
        {hasFilters && (
          <Button type="link" icon={<CloseOutlined />} onClick={clearFilters} className="justify-self-start">
            Clear filters
          </Button>
        )}
      </FilterBar>

      {error ? (
        <ErrorState message={error} onRetry={retry} />
      ) : isPhone ? (
        <div>
          {isLoading && result.items.length === 0 ? (
            <div className="py-8 text-center text-sm text-ink-500">Loading…</div>
          ) : result.items.length === 0 ? (
            empty
          ) : (
            <ul className="m-0 list-none space-y-2 p-0" aria-label="Audit entries">
              {result.items.map((entry) => (
                <li key={entry._id} className="rounded-lg border border-ink-200 bg-white p-3">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <ActionTag action={entry.action} />
                    <span className="text-xs text-ink-500">{formatDateTime(entry.createdAt)}</span>
                  </div>
                  <What entry={entry} onOnlyThis={onlyThis} />
                  <div className="mt-1 text-sm">
                    <span className="text-ink-500">by </span>
                    <Actor entry={entry} />
                  </div>
                  {entry.changes?.length > 0 && (
                    <div className="mt-2 border-t border-ink-100 pt-2">
                      <Changes changes={entry.changes} userNames={userNames} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
          {result.total > PAGE_SIZE && (
            <div className="mt-3 flex justify-center">
              <Pagination simple current={page} pageSize={PAGE_SIZE} total={result.total} onChange={changePage} />
            </div>
          )}
        </div>
      ) : (
        <Table
          rowKey="_id"
          className="app-data-table"
          loading={isLoading}
          dataSource={result.items}
          columns={columns}
          scroll={{ x: "max-content" }}
          locale={{ emptyText: empty }}
          pagination={{
            current: page,
            pageSize: PAGE_SIZE,
            total: result.total,
            showSizeChanger: false,
            showTotal: (total) => `${total} entr${total === 1 ? "y" : "ies"}`,
            onChange: changePage,
          }}
        />
      )}
    </div>
  );
}

function AuditLogPage() {
  const role = useSessionStore((state) => state.user?.role);

  if (role !== "admin") {
    return <Result status="403" title="Not authorized" subTitle="Only the admin can see the audit log." />;
  }

  return <AuditLogView />;
}

export default AuditLogPage;

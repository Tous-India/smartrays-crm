import { useMemo, useState } from "react";
import { Select, DatePicker } from "antd";
import dayjs from "dayjs";
import FilterBar from "../../../components/ui/FilterBar";
import SectionCard from "../../../components/ui/SectionCard";
import ReportDownloadButton from "../../../components/ReportDownloadButton";
import useSessionStore from "../../../store/sessionStore";
import { EXPORT_REPORTS, startingValues } from "../utils/exportReports";

const { RangePicker } = DatePicker;
const notAfterToday = (date) => Boolean(date) && date > dayjs().endOf("day");
const ATTENDANCE_BY = [
  { value: "month", label: "By month" },
  { value: "day", label: "One day" },
  { value: "range", label: "Date range" },
];

/**
 * Reports → Export: the report, its filters, the format and Download on one
 * line (owner, 15 Dec 2026). What each report offers, and who sees it, is in
 * exportReports.js.
 */
function ExportForm() {
  const user = useSessionStore((state) => state.user);
  const reports = useMemo(() => EXPORT_REPORTS.filter((item) => user && item.show(user)), [user]);
  const [selected, setSelected] = useState(null);
  const report = reports.find((item) => item.value === selected) || reports[0];
  const [values, setValues] = useState(() => startingValues(report));
  const set = (key) => (value) => setValues((previous) => ({ ...previous, [key]: value }));

  if (!report) {
    return (
      <SectionCard title="Export Report" isEmpty emptyTitle="No reports available for your role" className="!h-auto" />
    );
  }

  function handleReportChange(value) {
    setSelected(value);
    setValues(startingValues(reports.find((item) => item.value === value)));
  }

  const has = (field) => report.fields.includes(field);
  const by = has("by") ? values.by : null;
  const filters = report.filters(values, user);

  return (
    <SectionCard title="Export Report" subtitle="Pick a report and its filters, then download it." className="!h-auto">
      <FilterBar
        data-testid="export-bar"
        actions={
          <ReportDownloadButton
            module={report.module || report.value}
            filters={filters}
            filenamePrefix={report.prefix || report.value}
            formats={report.formats}
          />
        }
      >
        <Select
          aria-label="Report"
          value={report.value}
          onChange={handleReportChange}
          options={reports.map(({ value, label }) => ({ value, label }))}
          virtual={false}
          listHeight={420}
          style={{ width: 200 }}
        />
        {has("by") && <Select aria-label="Attendance by" value={by} onChange={set("by")} options={ATTENDANCE_BY} style={{ width: 130 }} />}
        {(has("month") || by === "month") && (
          <DatePicker picker="month" aria-label="Month" value={values.month} onChange={set("month")} allowClear={false} format="MMM YYYY" disabledDate={notAfterToday} />
        )}
        {by === "day" && (
          <DatePicker aria-label="Day" value={values.day} onChange={set("day")} allowClear={false} format="DD MMM YYYY" disabledDate={notAfterToday} />
        )}
        {(has("range") || by === "range") && (
          // Visits are planned ahead, so their dates may be in the future.
          <RangePicker value={values.range} onChange={set("range")} disabledDate={report.value === "visits" ? undefined : notAfterToday} />
        )}
        {has("status") && (
          <Select
            aria-label="Status"
            value={values.status}
            onChange={set("status")}
            options={report.statuses}
            placeholder="Any status"
            allowClear
            style={{ width: 180 }}
          />
        )}
        {has("scope") && (
          <Select aria-label="Whose" value={filters.scope} onChange={set("scope")} options={report.scopes(user)} style={{ width: 140 }} />
        )}
      </FilterBar>
    </SectionCard>
  );
}

export default ExportForm;

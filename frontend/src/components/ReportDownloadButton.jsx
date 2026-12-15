import { useState } from "react";
import { Button, Select, App } from "antd";
import { DownloadOutlined } from "@ant-design/icons";
import { generateReport, triggerBlobDownload } from "../services/reportApi";

const FORMAT_OPTIONS = [
  { value: "xlsx", label: "Excel (.xlsx)" },
  { value: "pdf", label: "PDF" },
];

/**
 * The server's own words ("No approved payslips for this month yet."). The
 * request asks for a file, so a refusal arrives as a Blob of JSON.
 */
async function refusalText(error) {
  const status = error?.response?.status;
  if (!status || status >= 500) return null;
  try {
    return JSON.parse(await error.response.data.text()).message || null;
  } catch {
    return null;
  }
}

/**
 * A `format` picker + Download button wired straight to the unified
 * `POST /reports/generate` dispatcher (§7.11) — shared by every module that
 * offers a report (Leads, Customers, Attendance, Leave, Payroll, Transport),
 * so the "pick a format, hit download, stream the file, trigger a real
 * download" flow is written once, not once per module. The dispatcher
 * streams the file directly (2026-08-04 — no more Cloudinary upload step),
 * so this button turns the blob response straight into a download rather
 * than redirecting to a hosted URL.
 *
 * `filters` is passed straight through to the dispatcher as-is — each
 * caller shapes it however that module's own report filters need to look
 * (e.g. Attendance/Transport's `{from, to}`, Leave's `{scope}`).
 *
 * `formats` replaces the Excel / PDF pair for a report that comes another way
 * (a month's payslips: a zip).
 */
function ReportDownloadButton({ module, filters, filenamePrefix, formats = FORMAT_OPTIONS }) {
  const { message } = App.useApp();
  const [picked, setPicked] = useState(null);
  const format = formats.some((option) => option.value === picked) ? picked : formats[0].value;
  const [isDownloading, setIsDownloading] = useState(false);

  async function handleDownload() {
    setIsDownloading(true);

    try {
      const response = await generateReport({ module, filters, format });
      triggerBlobDownload(response.data, `${filenamePrefix || module}-report.${format}`);
    } catch (error) {
      message.error((await refusalText(error)) || "Could not generate the report — please try again.");
    } finally {
      setIsDownloading(false);
    }
  }

  return (
    // The same wrap rule as the bar it sits in (index.css): one line on a
    // computer, and on a phone the button drops under the picker.
    <div className="app-filter-bar-actions">
      <Select aria-label="Format" value={format} options={formats} style={{ width: 130 }} onChange={setPicked} />
      <Button icon={<DownloadOutlined />} loading={isDownloading} onClick={handleDownload}>
        Download Report
      </Button>
    </div>
  );
}

export default ReportDownloadButton;

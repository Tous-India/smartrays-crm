import { useEffect, useState } from "react";
import { Alert, App, Button, List, Tag } from "antd";
import SectionCard, { EmptyState } from "../../../components/ui/SectionCard";
import { statusTagColor } from "../../../theme/status";
import { DownloadOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { downloadPayslip, listPayroll } from "../api/payrollApi";
import { triggerBlobDownload } from "../../../services/reportApi";

/** A payslip exists once the month is approved or paid; a draft or a month under review has none (the server 409s). */
const PAYSLIP_STATUSES = ["approved", "paid"];

const monthLabel = (record) => dayjs(`${record.year}-${String(record.month).padStart(2, "0")}-01`).format("MMMM YYYY");
const rupees = (amount) => `₹${Math.round(amount || 0).toLocaleString("en-IN")}`;

/** A refused blob request carries its JSON error as a Blob: read the server's own words out of it. */
async function refusalText(error) {
  const data = error?.response?.data;
  if (data instanceof Blob) {
    try {
      return JSON.parse(await data.text()).message || "Could not download the payslip.";
    } catch {
      return "Could not download the payslip.";
    }
  }
  return data?.message || error?.message || "Could not download the payslip.";
}

/** One button that downloads one payslip PDF, with the server's refusal shown as it says it. */
export function PayslipDownloadButton({ payrollId, filename, ...buttonProps }) {
  const { message } = App.useApp();
  const [isDownloading, setIsDownloading] = useState(false);

  async function handleDownload() {
    setIsDownloading(true);
    try {
      const response = await downloadPayslip(payrollId);
      triggerBlobDownload(response.data, filename);
    } catch (error) {
      message.error(await refusalText(error));
    } finally {
      setIsDownloading(false);
    }
  }

  return (
    <Button icon={<DownloadOutlined />} loading={isDownloading} onClick={handleDownload} {...buttonProps}>
      Download PDF
    </Button>
  );
}

/**
 * Payroll for staff (2026-12-07): their own approved and paid months, newest
 * first, each a payslip PDF — the same list the app's Payslips screen shows.
 * Staff hold payroll.view ("own payslip only"); before this, the page they
 * reached from the sidebar said "This page is coming soon".
 */
function MyPayslips() {
  const [records, setRecords] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    listPayroll({ scope: "own" })
      .then((response) => {
        if (cancelled) return;
        setRecords(
          response.data.data
            .filter((record) => PAYSLIP_STATUSES.includes(record.status))
            .sort((a, b) => b.year - a.year || b.month - a.month)
        );
      })
      .catch((loadError) => !cancelled && setError(loadError))
      .finally(() => !cancelled && setIsLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <SectionCard title="My payslips" subtitle="Approved and paid months, newest first" isLoading={isLoading} className="!h-auto">
      {error && <Alert type="error" showIcon message="Could not load your payslips" className="!mb-4" />}
      <div>
        <List
          dataSource={records}
          locale={{ emptyText: <EmptyState compact title="No approved payslips yet" /> }}
          renderItem={(record) => (
            <List.Item
              actions={[
                <PayslipDownloadButton
                  key="pdf"
                  payrollId={record._id}
                  filename={`payslip-${record.year}-${String(record.month).padStart(2, "0")}.pdf`}
                  size="small"
                />,
              ]}
            >
              <List.Item.Meta
                title={monthLabel(record)}
                description={
                  <span>
                    <span className="tabular-nums">Net {rupees(record.netAmount)}</span>{" "}
                    <Tag color={statusTagColor("payroll", record.status === "paid" ? "paid" : "approved")}>{record.status === "paid" ? "Paid" : "Approved"}</Tag>
                  </span>
                }
              />
            </List.Item>
          )}
        />
      </div>
    </SectionCard>
  );
}

export default MyPayslips;

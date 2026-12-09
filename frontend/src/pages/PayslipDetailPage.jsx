import { useParams } from "react-router-dom";
import { PayslipDownloadButton } from "../modules/payroll/components/MyPayslips";
import PageHeader from "../components/ui/PageHeader";

/**
 * `/payroll/:id/payslip` (2026-12-07) — where an employee record's Payroll
 * History links. It said "This page is coming soon"; the payslip is a PDF, so
 * this offers that PDF. Who may have it is the server's rule (payroll.run:
 * anyone's; payroll.view: your own; never a month not yet approved).
 */
function PayslipDetailPage() {
  const { id } = useParams();

  return (
    <PageHeader
      title="Payslip"
      description="Download this month's payslip as a PDF."
      extra={<PayslipDownloadButton payrollId={id} filename="payslip.pdf" type="primary" />}
    />
  );
}

export default PayslipDetailPage;

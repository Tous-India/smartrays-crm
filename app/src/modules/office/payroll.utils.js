import { STATUS_TONES } from "../../theme/tones";
import { markT, t } from "../../i18n";

const LABELS = { draft: markT("Draft"), review: markT("In review"), approved: markT("Approved"), paid: markT("Paid") };

/** A payroll run's stage in plain words and the web's colour. */
export function payrollStatus(status) {
  return { label: LABELS[status] ? t(LABELS[status]) : t("Not run"), tone: STATUS_TONES.payroll[status] || "neutral" };
}

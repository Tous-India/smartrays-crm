import { Descriptions, Button } from "antd";
import SectionCard from "../../../components/ui/SectionCard";
import { EditOutlined } from "@ant-design/icons";
import PermissionGate from "../../../routes/PermissionGate";
import {
  CLIENT_TYPE_LABELS,
  ROOF_TYPE_LABELS,
  CONNECTION_TYPE_LABELS,
  NET_METERING_STATUS_LABELS,
  SUBSIDY_CLAIM_STATUS_LABELS,
} from "../constants/customer.constants";
import { formatDate } from "../../../utils/date.utils";
import { systemWarrantyEnd } from "../utils/systemWarranty";

/** "5 years · ends 15 Mar 2027", or just the years / "—" when incomplete. */
function systemWarrantyText(customer) {
  const years = customer.systemWarrantyYears;
  if (years === null || years === undefined) return "—";
  const end = systemWarrantyEnd(customer.commissioningDate, years);
  const label = `${years} ${years === 1 ? "year" : "years"}`;
  return end ? `${label} · ends ${formatDate(end)}` : label;
}

/**
 * "Site & Installation Details" card — the solar-specific fields carried
 * over from the Lead at conversion (clientType/siteAddress/roofType/
 * connectionType/estimatedCapacityKw) plus the ones only ever filled in
 * later via a normal edit (installedCapacityKw, warranty dates, panel/
 * inverter brand+model, netMeteringStatus, subsidyClaimStatus). Its "Edit"
 * button opens the same shared `CustomerEditModal` as Billing/Header, same
 * one-form precedent as `CustomerBillingCard.jsx`.
 */
function CustomerSiteDetailsCard({ customer, onEdit }) {
  return (
    <SectionCard
      title="Site & Installation Details"
      className="mb-4 !h-auto"
      extra={
        <PermissionGate module="customers" action="edit">
          <Button size="small" icon={<EditOutlined />} onClick={onEdit}>
            Edit
          </Button>
        </PermissionGate>
      }
    >
      {/* One column below `sm` (2026-09-19): two columns of bordered
          label/value cells with labels like "Panel Warranty Expiry" cannot
          shrink, and at 390 the grid ran 16px past the viewport.
          "filled" (2026-12-07): a fixed span={2} overran the one-column
          layout, and the odd item count left the last row half full, both
          of which printed an AntD warning on every customer page. */}
      {/* Every breakpoint named (11 Dec 2026): AntD fills the ones left out
          (md..xxl) with 3, which squeezed values into broken words at 1280 px. */}
      <Descriptions bordered column={{ xs: 1, sm: 2, md: 2, lg: 2, xl: 2, xxl: 2 }} size="small">
        <Descriptions.Item label="Client Type">
          {customer.clientType ? CLIENT_TYPE_LABELS[customer.clientType] : "—"}
        </Descriptions.Item>
        <Descriptions.Item label="Roof Type">
          {customer.roofType ? ROOF_TYPE_LABELS[customer.roofType] : "—"}
        </Descriptions.Item>
        <Descriptions.Item label="Site Address" span="filled">
          {customer.siteAddress || "—"}
        </Descriptions.Item>
        <Descriptions.Item label="Connection Type">
          {customer.connectionType ? CONNECTION_TYPE_LABELS[customer.connectionType] : "—"}
        </Descriptions.Item>
        <Descriptions.Item label="Estimated Capacity (kW)">
          {customer.estimatedCapacityKw ?? "—"}
        </Descriptions.Item>
        <Descriptions.Item label="Installed Capacity (kW)">
          {customer.installedCapacityKw ?? "—"}
        </Descriptions.Item>
        <Descriptions.Item label="System" span="filled">
          {customer.systemDescription || "—"}
        </Descriptions.Item>
        <Descriptions.Item label="Commissioning Date">
          {customer.commissioningDate ? formatDate(customer.commissioningDate) : "—"}
        </Descriptions.Item>
        <Descriptions.Item label="System Warranty">
          {systemWarrantyText(customer)}
        </Descriptions.Item>
        <Descriptions.Item label="Panel Brand / Model">
          {customer.panelBrand || customer.panelModel
            ? `${customer.panelBrand || "—"} / ${customer.panelModel || "—"}`
            : "—"}
        </Descriptions.Item>
        <Descriptions.Item label="Inverter Brand / Model">
          {customer.inverterBrand || customer.inverterModel
            ? `${customer.inverterBrand || "—"} / ${customer.inverterModel || "—"}`
            : "—"}
        </Descriptions.Item>
        <Descriptions.Item label="Inverter Warranty Expiry">
          {customer.inverterWarrantyExpiry
            ? formatDate(customer.inverterWarrantyExpiry)
            : "—"}
        </Descriptions.Item>
        <Descriptions.Item label="Workmanship Warranty Expiry">
          {customer.workmanshipWarrantyExpiry
            ? formatDate(customer.workmanshipWarrantyExpiry)
            : "—"}
        </Descriptions.Item>
        <Descriptions.Item label="Net Metering Status">
          {NET_METERING_STATUS_LABELS[customer.netMeteringStatus] || "—"}
        </Descriptions.Item>
        <Descriptions.Item label="Subsidy Claim Status" span="filled">
          {SUBSIDY_CLAIM_STATUS_LABELS[customer.subsidyClaimStatus] || "—"}
        </Descriptions.Item>
      </Descriptions>
    </SectionCard>
  );
}

export default CustomerSiteDetailsCard;

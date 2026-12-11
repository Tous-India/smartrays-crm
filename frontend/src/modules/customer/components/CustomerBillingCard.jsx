import { Descriptions, Button } from "antd";
import SectionCard from "../../../components/ui/SectionCard";
import { EditOutlined } from "@ant-design/icons";
import PermissionGate from "../../../routes/PermissionGate";
import { BILLING_TYPE_LABELS } from "../constants/customer.constants";

/**
 * Billing Details card per leads-customer-functional-spec.md: billing type,
 * name, GSTIN, address, edit action. Its "Edit billing" button opens the
 * same shared edit form the header's "Edit" button does — see
 * CustomerEditModal.jsx for why there's only one form, not two.
 */
function CustomerBillingCard({ customer, onEdit }) {
  return (
    <SectionCard
      title="Billing Details"
      className="mb-4 !h-auto"
      extra={
        <PermissionGate module="customers" action="edit">
          <Button size="small" icon={<EditOutlined />} onClick={onEdit}>
            Edit
          </Button>
        </PermissionGate>
      }
    >
      {/* Same responsive grid as the Site & Installation card (2026-09-19). */}
      {/* Every breakpoint named (11 Dec 2026): AntD fills the ones left out
          (md..xxl) with 3, which squeezed values into broken words at 1280 px. */}
      <Descriptions bordered column={{ xs: 1, sm: 2, md: 2, lg: 2, xl: 2, xxl: 2 }} size="small">
        <Descriptions.Item label="Billing Type">
          {customer.billingType ? BILLING_TYPE_LABELS[customer.billingType] : "—"}
        </Descriptions.Item>
        <Descriptions.Item label="Billing Name">{customer.billingName || "—"}</Descriptions.Item>
        <Descriptions.Item label="GSTIN">{customer.gstin || "—"}</Descriptions.Item>
        <Descriptions.Item label="Billing State">{customer.billingState || "—"}</Descriptions.Item>
        {/* "filled", not 2 (2026-12-07): a fixed 2 overran the one-column
            phone layout and printed an AntD warning. */}
        <Descriptions.Item label="Billing Address" span="filled">
          {customer.billingAddress || "—"}
        </Descriptions.Item>
      </Descriptions>
    </SectionCard>
  );
}

export default CustomerBillingCard;

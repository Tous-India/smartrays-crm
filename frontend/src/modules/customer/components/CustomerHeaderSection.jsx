import { Button, Popconfirm } from "antd";
import { EditOutlined, DeleteOutlined } from "@ant-design/icons";
import PermissionGate from "../../../routes/PermissionGate";
import useUserDirectory from "../../../hooks/useUserDirectory";
import CustomerStatusToggleButton from "./CustomerStatusToggleButton";
import ShareComplaintLinkButton from "../../complaint/components/ShareComplaintLinkButton";
import { CUSTOMER_STATUS_LABELS } from "../constants/customer.constants";
import { formatDate } from "../../../utils/date.utils";
import PageHeader from "../../../components/ui/PageHeader";
import { StatusTag } from "../../../components/ui/StatusTag";

/**
 * Header Section per leads-customer-functional-spec.md: company name,
 * status badge, Edit/Deactivate-or-Activate/Delete actions, source/owner/
 * signed-up date.
 *
 * Deactivate/Activate (`CustomerStatusToggleButton`, shared with the List
 * table's Actions column) is the single-customer path onto the exact same
 * `customerStatus` transition the List page's bulk "Mark Active"/"Mark
 * Inactive" actions already trigger (`customer.service.js#updateCustomer`,
 * reused by all three) — added here because there was previously no way to
 * change one customer's status without first selecting it in the List
 * page's bulk toolbar. Rendered with `iconOnly={false}` here (unlike the
 * table's default icon-only compact mode) since this header has room for,
 * and reads better with, the full "Deactivate"/"Activate" text label.
 */
function CustomerHeaderSection({ customer, onEdit, onDelete, onChanged }) {
  const { users } = useUserDirectory();
  const ownerName = users.find((user) => user._id === customer.ownerId)?.name;

  // The one PageHeader pattern (UI redesign 2026-12): the company name is
  // the page's <h1>; status, source/owner/sign-up and contact details sit
  // in the description line; the actions wrap below the title on phones, so
  // nothing pushes the page sideways at 390 px.
  return (
    <PageHeader
      title={customer.companyName}
      description={
        <>
          <span className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            <StatusTag domain="customer" status={customer.customerStatus} className="!mr-0">
              {CUSTOMER_STATUS_LABELS[customer.customerStatus]}
            </StatusTag>
            <span>
              Source: {customer.source || "—"} · Owner: {ownerName || "—"} · Signed up:{" "}
              {customer.signedUpAt ? formatDate(customer.signedUpAt) : "—"}
            </span>
          </span>
          {(customer.email || customer.phone) && (
            <span className="block break-words text-ink-500">
              {[customer.email, customer.phone].filter(Boolean).join(" · ")}
            </span>
          )}
        </>
      }
      extra={
        <>
          {/* This customer's own complaint link — the form opens prefilled (2026-10-23). */}
          <ShareComplaintLinkButton customerId={customer._id} phone={customer.phone} customerName={customer.companyName} />
          <PermissionGate module="customers" action="edit">
            <Button icon={<EditOutlined />} onClick={onEdit}>
              Edit
            </Button>
          </PermissionGate>
          <PermissionGate module="customers" action="edit">
            <CustomerStatusToggleButton customer={customer} onChanged={onChanged} iconOnly={false} />
          </PermissionGate>
          <PermissionGate module="customers" action="delete">
            <Popconfirm title="Delete this customer?" okText="Delete" okType="danger" onConfirm={onDelete}>
              <Button danger icon={<DeleteOutlined />}>
                Delete
              </Button>
            </Popconfirm>
          </PermissionGate>
        </>
      }
    />
  );
}

export default CustomerHeaderSection;

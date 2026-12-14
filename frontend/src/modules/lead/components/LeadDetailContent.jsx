import { Link } from "react-router-dom";
import { Descriptions, List, Button, Space, Popconfirm } from "antd";
import {
  PhoneOutlined,
  FireOutlined,
  FireFilled,
  EditOutlined,
  DeleteOutlined,
  CheckCircleOutlined,
  CheckCircleFilled,
  CloseCircleOutlined,
  CloseCircleFilled,
  SwapOutlined,
} from "@ant-design/icons";
import PermissionGate from "../../../routes/PermissionGate";
import { useIsPhone } from "../../../hooks/useIsPhone";
import {
  CALL_OUTCOME_LABELS,
  CLIENT_TYPE_LABELS,
  ROOF_TYPE_LABELS,
  CONNECTION_TYPE_LABELS,
  SITE_SURVEY_STATUS_LABELS,
  LEAD_STATUS_PASTEL_COLORS,
  LEAD_STATUS_LABELS,
} from "../constants/lead.constants";

import { buildActivityTimeline } from "../utils/buildActivityTimeline";
import { formatDate, formatDateTime } from "../../../utils/date.utils";
import { money } from "../../../utils/currency.utils";
import { EmptyState } from "../../../components/ui/SectionCard";
import { statusTone } from "../../../theme/status";
import { ink, tones } from "../../../theme/tokens";

// The Won/Lost buttons' icon when active: the stage's solid colour from the
// one mapping (theme/status.js), since the tint behind it is too light for
// the icon to read against.
const WON_ICON_COLOR = statusTone("lead", "won").solid;
const LOST_ICON_COLOR = statusTone("lead", "lost").solid;

/** Small uppercase section label (design system §4 "Eyebrows and labels"). */
function SectionLabel({ children }) {
  return <h3 className="m-0 mb-2 text-xs font-semibold uppercase tracking-wider text-ink-500">{children}</h3>;
}

/**
 * The slide-over's body: fields, call history, the assembled activity
 * timeline (see buildActivityTimeline.js for why this is assembled
 * client-side rather than fetched from a dedicated endpoint), and the
 * action buttons from leads-customer-functional-spec.md's Detail View
 * Actions list.
 */
function LeadDetailContent({
  lead,
  callHistory,
  ownerName,
  onLogCall,
  onToggleHot,
  onWon,
  onLost,
  onConvert,
  onEdit,
  onDelete,
}) {
  const timeline = buildActivityTimeline(lead, callHistory);
  // Two label/value pairs per row squeeze a 390 px phone to a few letters a
  // line ("Res-ide-nti-al"), so a phone gets one pair per row.
  const isPhone = useIsPhone();
  const columns = isPhone ? 1 : 2;

  return (
    <div>
      {/* The status badge + hot icon live in the Drawer's own title now
          (see LeadDetailPage.jsx), inline next to the lead's name — moved
          from here per this task's own instruction, since a Tag floating in
          its own row above the action buttons read as disconnected from
          what it was actually describing. */}
      <div className="mb-5 flex items-center rounded-lg border border-ink-200 bg-ink-50 p-2">
        <Space wrap>
          <PermissionGate module="leads" action="edit">
            <Button icon={<PhoneOutlined />} onClick={onLogCall}>
              Log Call
            </Button>
          </PermissionGate>
          <PermissionGate module="leads" action="edit">
            {/* Inline `style`, not a Tailwind className — AntD's `Button`
                sets its own icon/background color via injected CSS that a
                plain utility class loses to (verified: the icon stayed
                rgba(0,0,0,0.88) black even on a genuinely hot lead until
                switched to inline style, which always wins). Hot-state
                background is the orange tone's tint (the Hot tag's colour);
                not-hot state is left as AntD's own default button styling. */}
            <Button
              style={lead.isHot ? { backgroundColor: tones.orange.bg } : undefined}
              icon={
                lead.isHot ? (
                  <FireFilled style={{ color: tones.orange.solid }} />
                ) : (
                  <FireOutlined style={{ color: ink[400] }} />
                )
              }
              onClick={onToggleHot}
            >
              {lead.isHot ? "Remove Hot" : "Mark as Hot"}
            </Button>
          </PermissionGate>
          <PermissionGate module="leads" action="edit">
            {/* Same active/inactive treatment as the Hot button above —
                pastel background + solid icon only when the lead's REAL
                status matches, reusing LEAD_STATUS_PASTEL_COLORS
                (lead.constants.js, the same map the Status dropdown/Tag
                already derive from) rather than a new color. */}
            <Button
              style={lead.status === "won" ? { backgroundColor: LEAD_STATUS_PASTEL_COLORS.won } : undefined}
              icon={
                lead.status === "won" ? (
                  <CheckCircleFilled style={{ color: WON_ICON_COLOR }} />
                ) : (
                  <CheckCircleOutlined />
                )
              }
              onClick={onWon}
            >
              Won
            </Button>
          </PermissionGate>
          <PermissionGate module="leads" action="edit">
            {/* `danger` stays on regardless (that's this button's existing
                baseline look) — only the pastel fill + solid icon are
                conditional on the lead actually being lost. */}
            <Button
              danger
              style={lead.status === "lost" ? { backgroundColor: LEAD_STATUS_PASTEL_COLORS.lost } : undefined}
              icon={
                lead.status === "lost" ? (
                  <CloseCircleFilled style={{ color: LOST_ICON_COLOR }} />
                ) : (
                  <CloseCircleOutlined />
                )
              }
              onClick={onLost}
            >
              {LEAD_STATUS_LABELS.lost}
            </Button>
          </PermissionGate>
          {/* Converted once only (audit 15 Dec 2026): then the lead links to its customer. */}
          {lead.convertedCustomerId ? (
            <Link to={`/customers/${lead.convertedCustomerId}`}>
              <Button icon={<SwapOutlined />}>Open customer</Button>
            </Link>
          ) : (
            <PermissionGate module="leads" action="edit">
              <Button icon={<SwapOutlined />} onClick={onConvert}>
                Convert to Customer
              </Button>
            </PermissionGate>
          )}
          <PermissionGate module="leads" action="edit">
            <Button icon={<EditOutlined />} onClick={onEdit}>
              Edit
            </Button>
          </PermissionGate>
          <PermissionGate module="leads" action="delete">
            <Popconfirm title="Delete this lead?" okText="Delete" okType="danger" onConfirm={onDelete}>
              <Button danger icon={<DeleteOutlined />}>
                Delete
              </Button>
            </Popconfirm>
          </PermissionGate>
        </Space>
      </div>

      <SectionLabel>Contact</SectionLabel>
      <Descriptions bordered column={columns} size="small" className="!mb-6">
        <Descriptions.Item label="Name">{lead.name}</Descriptions.Item>
        <Descriptions.Item label="Company">{lead.companyName || "—"}</Descriptions.Item>
        <Descriptions.Item label="Email">{lead.email || "—"}</Descriptions.Item>
        <Descriptions.Item label="Phone">{lead.phone || "—"}</Descriptions.Item>
        <Descriptions.Item label="Source">{lead.source || "—"}</Descriptions.Item>
        <Descriptions.Item label="Owner">{ownerName || "—"}</Descriptions.Item>
        <Descriptions.Item label="Budget">
          {money(lead.budget)}
        </Descriptions.Item>
        <Descriptions.Item label="Follow-up">
          {lead.followUpDate ? formatDateTime(lead.followUpDate) : "—"}
        </Descriptions.Item>
        <Descriptions.Item label="Follow-up Note" span={columns}>
          {lead.followUpNote || "—"}
        </Descriptions.Item>
        <Descriptions.Item label="Notes" span={columns}>
          {lead.notes || "—"}
        </Descriptions.Item>
      </Descriptions>

      {/* Only rendered once a lead actually has solar fields — older test
          fixtures / any not-yet-migrated data has `clientType` undefined. */}
      {lead.clientType && (
        <>
          <SectionLabel>Site Details</SectionLabel>
          <Descriptions bordered column={columns} size="small" className="!mb-6">
            <Descriptions.Item label="Client Type">
              {CLIENT_TYPE_LABELS[lead.clientType] || "—"}
            </Descriptions.Item>
            <Descriptions.Item label="Roof Type">{ROOF_TYPE_LABELS[lead.roofType] || "—"}</Descriptions.Item>
            <Descriptions.Item label="Site Address" span={columns}>
              {lead.siteAddress || "—"}
            </Descriptions.Item>
            <Descriptions.Item label="Monthly Electricity Bill">
              {money(lead.monthlyElectricityBill)}
            </Descriptions.Item>
            <Descriptions.Item label="Estimated Units Consumed">
              {lead.estimatedUnitsConsumed != null ? lead.estimatedUnitsConsumed.toLocaleString("en-IN") : "—"}
            </Descriptions.Item>
            <Descriptions.Item label="Estimated Capacity (kW)">
              {lead.estimatedCapacityKw != null ? lead.estimatedCapacityKw : "—"}
            </Descriptions.Item>
            <Descriptions.Item label="Connection Type">
              {CONNECTION_TYPE_LABELS[lead.connectionType] || "—"}
            </Descriptions.Item>
            {lead.clientType === "residential" && (
              <Descriptions.Item label="Subsidy Applicable">
                {lead.subsidyApplicable ? "Yes" : "No"}
              </Descriptions.Item>
            )}
            <Descriptions.Item label="Site Survey Status">
              {SITE_SURVEY_STATUS_LABELS[lead.siteSurveyStatus] || "—"}
            </Descriptions.Item>
            {lead.siteSurveyStatus && lead.siteSurveyStatus !== "not_scheduled" && (
              <Descriptions.Item label="Site Survey Date">
                {lead.siteSurveyDate ? formatDate(lead.siteSurveyDate) : "—"}
              </Descriptions.Item>
            )}
          </Descriptions>
        </>
      )}

      <SectionLabel>Call History</SectionLabel>
      <List
        size="small"
        className="!mb-6"
        dataSource={callHistory}
        locale={{ emptyText: <EmptyState compact title="No calls logged yet" /> }}
        renderItem={(call) => (
          <List.Item>
            <div>
              <div className="text-ink-800">
                {formatDateTime(call.calledAt)} —{" "}
                {CALL_OUTCOME_LABELS[call.outcome] || call.outcome}
              </div>
              {call.notes && <div className="text-xs text-ink-500">{call.notes}</div>}
            </div>
          </List.Item>
        )}
      />

      <SectionLabel>Activity Timeline</SectionLabel>
      <List
        size="small"
        dataSource={timeline}
        renderItem={(entry) => (
          <List.Item key={entry.key}>
            <span className="shrink-0 text-xs tabular-nums text-ink-500">{formatDateTime(entry.date)}</span>
            <span className="ml-2">{entry.description}</span>
          </List.Item>
        )}
      />
    </div>
  );
}

export default LeadDetailContent;

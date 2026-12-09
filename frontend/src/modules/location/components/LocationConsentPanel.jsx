import { useEffect, useState } from "react";
import dayjs from "dayjs";
import { Table, Tag } from "antd";
import { fetchLocationConsents } from "../api/locationApi";
import SectionCard from "../../../components/ui/SectionCard";
import { statusTagColor } from "../../../theme/status";

/**
 * Who has agreed to shift tracking (§7.73). Lives on the Live Map tab, next
 * to the tracking it governs: an admin sees every field employee, a manager
 * their own team — the same scope as the map — including the people who have
 * never answered, because the gap is the thing to chase. The decision is
 * whatever the app recorded on the disclosure screen; nothing is editable
 * here.
 */
const DECISION_TAGS = {
  // No "consent" domain in theme/status.js: granted reads like an approval,
  // declined like a rejection, so the leave tones are used.
  granted: { color: statusTagColor("leave", "approved"), label: "Granted" },
  declined: { color: statusTagColor("leave", "rejected"), label: "Declined" },
};

function LocationConsentPanel() {
  const [rows, setRows] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    fetchLocationConsents()
      .then((response) => {
        if (!cancelled) {
          setRows(response.data.data);
        }
      })
      .catch((fetchError) => {
        if (!cancelled) {
          setError(fetchError);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const columns = [
    { title: "Employee", dataIndex: "name", key: "name" },
    {
      title: "Tracking consent",
      dataIndex: "decision",
      key: "decision",
      render: (decision) => {
        const tag = DECISION_TAGS[decision];

        return tag ? <Tag color={tag.color}>{tag.label}</Tag> : <Tag>Not answered</Tag>;
      },
    },
    {
      title: "Recorded",
      dataIndex: "recordedAt",
      key: "recordedAt",
      render: (recordedAt) => (recordedAt ? dayjs(recordedAt).format("DD MMM YYYY, h:mm A") : "—"),
    },
    {
      title: "Disclosure version",
      dataIndex: "disclosureVersion",
      key: "disclosureVersion",
      render: (version) => version || "—",
    },
    {
      title: "App",
      dataIndex: "appVersion",
      key: "appVersion",
      render: (version) => version || "—",
    },
  ];

  return (
    <SectionCard
      data-testid="location-consent-panel"
      title="Location tracking consent"
      subtitle="The latest answer each person gave the app's disclosure"
      error={error ? "Could not load consent records" : null}
    >
      {!error && (
        <Table
          rowKey="employeeId"
          size="small"
          columns={columns}
          dataSource={rows}
          loading={isLoading}
          pagination={false}
          scroll={{ x: "max-content" }}
        />
      )}
    </SectionCard>
  );
}

export default LocationConsentPanel;

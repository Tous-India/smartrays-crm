import { useCallback, useEffect, useState } from "react";
import { Button, Tag } from "antd";
import { EditOutlined, EyeOutlined, PlusOutlined } from "@ant-design/icons";
import SectionCard from "../../../components/ui/SectionCard";
import useSessionStore from "../../../store/sessionStore";
import { formatDate } from "../../../utils/date.utils";
import { listSiteSurveys } from "../api/siteSurveyApi";
import { SYSTEM_TYPE_OPTIONS, optionLabel } from "../constants/siteSurvey.constants";
import SiteSurveyFormModal from "./SiteSurveyFormModal";

/**
 * Site surveys on a lead or customer page (11 Dec 2026): the list, newest
 * first, each one opening the form — to edit when the server says this person
 * may (`canEdit`), otherwise to read. "New survey" is offered to the admin
 * and managers; field staff fill surveys in the app, and the server still
 * checks every save.
 *
 * `target` is { kind: "lead" | "customer", id }. `defaults` prefill a new
 * survey (name, mobile, email, billing address) — copied into the form only,
 * never written back to the lead or customer.
 */
function SiteSurveysSection({ target, defaults }) {
  const role = useSessionStore((state) => state.user?.role);
  const canAdd = role === "admin" || role === "manager";
  const [open, setOpen] = useState(null); // { survey?: object, readOnly: boolean }
  const [reloads, setReloads] = useState(0);
  // The last answer and which request it answered; loading = "not this one yet".
  const [result, setResult] = useState({ key: null, surveys: [], error: null });
  const requestKey = `${target.kind}:${target.id}#${reloads}`;
  const isLoading = result.key !== requestKey;
  const surveys = result.surveys;
  const error = isLoading ? null : result.error;
  const load = useCallback(() => setReloads((count) => count + 1), []);

  useEffect(() => {
    let cancelled = false;
    listSiteSurveys({ [target.kind === "lead" ? "leadId" : "customerId"]: target.id })
      .then((response) => {
        if (!cancelled) setResult({ key: requestKey, surveys: response.data.data, error: null });
      })
      .catch((loadError) => {
        if (!cancelled) setResult({ key: requestKey, surveys: [], error: loadError });
      });
    return () => {
      cancelled = true;
    };
  }, [target.kind, target.id, requestKey]);

  return (
    <>
      <SectionCard
        title="Site surveys / साइट सर्वे"
        fill={false}
        className="!h-auto"
        isLoading={isLoading}
        error={error ? "Could not load the surveys" : null}
        onRetry={load}
        isEmpty={surveys.length === 0}
        emptyTitle="No site survey yet"
        extra={
          canAdd ? (
            <Button icon={<PlusOutlined />} onClick={() => setOpen({ survey: null, readOnly: false })}>
              New survey
            </Button>
          ) : null
        }
      >
        <ul className="m-0 list-none space-y-2 p-0">
          {surveys.map((survey) => (
            <li key={survey._id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ink-200 px-3 py-2">
              <div className="min-w-0">
                <div className="font-semibold text-ink-900">
                  {formatDate(survey.surveyDate)} · {optionLabel(SYSTEM_TYPE_OPTIONS, survey.systemType)} · {survey.proposedCapacityKw} kW
                </div>
                <div className="text-sm text-ink-500">
                  By {survey.createdBy?.name || "someone"}
                  {survey.roofPhoto ? " · roof photo" : ""}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {survey.systemType === "hybrid" && <Tag>Hybrid</Tag>}
                {survey.canEdit ? (
                  <Button icon={<EditOutlined />} onClick={() => setOpen({ survey, readOnly: false })} aria-label={`Edit survey of ${formatDate(survey.surveyDate)}`}>
                    Edit
                  </Button>
                ) : (
                  <Button icon={<EyeOutlined />} onClick={() => setOpen({ survey, readOnly: true })} aria-label={`Open survey of ${formatDate(survey.surveyDate)}`}>
                    Open
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </SectionCard>

      <SiteSurveyFormModal
        open={Boolean(open)}
        target={target}
        survey={open?.survey || null}
        readOnly={open?.readOnly}
        defaults={defaults}
        onClose={() => setOpen(null)}
        onSaved={() => {
          setOpen(null);
          load();
        }}
      />
    </>
  );
}

export default SiteSurveysSection;

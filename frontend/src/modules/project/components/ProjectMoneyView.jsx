import { useState } from "react";
import { EmptyState, ErrorState } from "../../../components/ui/SectionCard";
import { formatAmount } from "../../expense/constants/expense.constants";
import { ProjectCard, ProjectFilters } from "./ProjectParts";
import { useProjectList } from "../useProjectList";
import ReportDownloadButton from "../../../components/ReportDownloadButton";

/** Payments, project-wise (owner, Part 3, 2026-12-11): every project's money as cards, with totals on top. */
function ProjectMoneyView() {
  const [filters, setFilters] = useState({ status: "" });
  const { projects, isLoading, error, reload } = useProjectList(filters);
  const sum = (field) => projects.reduce((total, project) => total + (project.money?.[field] || 0), 0);

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <ProjectFilters filters={filters} onChange={setFilters} />
        <ReportDownloadButton module="projects" filters={filters} filenamePrefix="project-payments" />
      </div>
      {error ? (
        <ErrorState message="Couldn't load projects" onRetry={reload} />
      ) : isLoading ? (
        <div className="py-10 text-center text-ink-500">Loading…</div>
      ) : projects.length === 0 ? (
        <EmptyState title="No projects here" description="Projects are added in the Projects tab." />
      ) : (
        <>
          <div className="mb-3 flex flex-wrap gap-x-6 gap-y-1 text-sm" data-testid="project-money-totals">
            <span>
              Total <b>{formatAmount(sum("total"))}</b>
            </span>
            <span>
              Received <b>{formatAmount(sum("received"))}</b>
            </span>
            <span>
              Pending <b>{formatAmount(sum("pending"))}</b>
            </span>
            <span>
              Expenses <b>{formatAmount(sum("expenses"))}</b>
            </span>
            <span>
              Profit <b>{formatAmount(sum("profit"))}</b>
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {projects.map((project) => (
              <ProjectCard key={project._id} project={project} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default ProjectMoneyView;

import { useState } from "react";
import { EmptyState, ErrorState } from "../../../components/ui/SectionCard";
import { ProjectFilters } from "./ProjectParts";
import ProjectsTable from "./ProjectsTable";
import { setFiltersOnly, useProjectList } from "../useProjectList";
import ReportDownloadButton from "../../../components/ReportDownloadButton";

/** Payments, project-wise (owner, Part 3, 2026-12-11): every project's money as rows with a totals row. */
function ProjectMoneyView({ reloadToken }) {
  const [filters, setFilters] = useState({ status: "" });
  const { projects, isLoading, error, reload } = useProjectList(filters, true, reloadToken);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <ProjectFilters filters={filters} onChange={setFilters} />
        <ReportDownloadButton module="projects" filters={setFiltersOnly(filters)} filenamePrefix="project-payments" />
      </div>
      {error ? (
        <ErrorState message="Couldn't load projects" onRetry={reload} />
      ) : isLoading ? (
        <div className="py-10 text-center text-ink-500">Loading…</div>
      ) : projects.length === 0 ? (
        <EmptyState title="No projects here" description="Projects are added in the Projects tab." />
      ) : (
        <ProjectsTable projects={projects} />
      )}
    </div>
  );
}

export default ProjectMoneyView;

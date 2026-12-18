import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Result } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import PageHeader from "../../../components/ui/PageHeader";
import { EmptyState, ErrorState } from "../../../components/ui/SectionCard";
import { usePermission } from "../../../hooks/usePermission";
import { useAssignedWork } from "../../../hooks/useAssignedWork";
import { setFiltersOnly, useProjectList } from "../useProjectList";
import { ProjectFilters } from "./ProjectParts";
import ProjectsTable from "./ProjectsTable";
import ProjectFormModal from "./ProjectFormModal";
import ReportDownloadButton from "../../../components/ReportDownloadButton";

/**
 * `/projects` (owner, Part 3, 2026-12-11): ongoing and completed projects as
 * rows with a totals row (15 Dec 2026); a customer can have many.
 */
function ProjectsPage() {
  const navigate = useNavigate();
  // Project money is for the people who run projects or handle money; an
  // employee's projects.view (the projects they work on) does not open it.
  const canCreate = usePermission("projects", "create");
  const canSeeProjects = usePermission("projects", "view");
  const canSeeMoney = usePermission("payments", "view");
  // Anyone put on a project (manager, sales person, team) sees theirs (18 Dec 2026).
  const assigned = useAssignedWork();
  const canView = (canSeeProjects && (canCreate || canSeeMoney)) || assigned.counts.projects > 0;
  const [filters, setFilters] = useState({ status: "ongoing" });
  const [formOpen, setFormOpen] = useState(false);
  const { projects, isLoading, error, reload } = useProjectList(filters, canView);

  if (!canView) {
    if (assigned.isLoading) return null;
    return <Result status="403" title="Not authorized" subTitle="You do not have permission to see projects." />;
  }

  return (
    <div>
      <PageHeader
        title="Projects"
        description="Each job for a customer: amounts with GST, money received, pending and expenses."
        extra={
          canCreate && (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setFormOpen(true)} data-testid="new-project">
              New project
            </Button>
          )
        }
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <ProjectFilters filters={filters} onChange={setFilters} />
        {/* The projects shown, as an Excel/PDF file (audit 15 Dec 2026). */}
        <ReportDownloadButton module="projects" filters={setFiltersOnly(filters)} filenamePrefix="projects" />
      </div>

      {error ? (
        <ErrorState message="Couldn't load projects" onRetry={reload} />
      ) : isLoading ? (
        <div className="py-10 text-center text-ink-500">Loading…</div>
      ) : projects.length === 0 ? (
        <EmptyState title="No projects here" description="Add one with New project, or change the filters." />
      ) : (
        <ProjectsTable projects={projects} />
      )}

      <ProjectFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSaved={(project) => {
          setFormOpen(false);
          navigate(`/projects/${project._id}`);
        }}
      />
    </div>
  );
}

export default ProjectsPage;

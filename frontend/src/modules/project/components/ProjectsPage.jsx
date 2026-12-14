import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Result } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import PageHeader from "../../../components/ui/PageHeader";
import { EmptyState, ErrorState } from "../../../components/ui/SectionCard";
import { usePermission } from "../../../hooks/usePermission";
import { useProjectList } from "../useProjectList";
import { ProjectCard, ProjectFilters } from "./ProjectParts";
import ProjectFormModal from "./ProjectFormModal";
import ReportDownloadButton from "../../../components/ReportDownloadButton";

/**
 * `/projects` (owner, Part 3, 2026-12-11): ongoing and completed projects as
 * cards; a customer can have many. Filters by sales person and project manager.
 */
function ProjectsPage() {
  const navigate = useNavigate();
  // Project money is for the people who run projects or handle money; an
  // employee's projects.view (the projects they work on) does not open it.
  const canCreate = usePermission("projects", "create");
  const canSeeProjects = usePermission("projects", "view");
  const canSeeMoney = usePermission("payments", "view");
  const canView = canSeeProjects && (canCreate || canSeeMoney);
  const [filters, setFilters] = useState({ status: "ongoing" });
  const [formOpen, setFormOpen] = useState(false);
  const { projects, isLoading, error, reload } = useProjectList(filters, canView);

  if (!canView) {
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
      <div className="flex flex-wrap items-start justify-between gap-2">
        <ProjectFilters filters={filters} onChange={setFilters} />
        {/* The projects shown, as an Excel/PDF file (audit 15 Dec 2026). */}
        <ReportDownloadButton module="projects" filters={filters} filenamePrefix="projects" />
      </div>

      {error ? (
        <ErrorState message="Couldn't load projects" onRetry={reload} />
      ) : isLoading ? (
        <div className="py-10 text-center text-ink-500">Loading…</div>
      ) : projects.length === 0 ? (
        <EmptyState title="No projects here" description="Add one with New project, or change the filters." />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => (
            <ProjectCard key={project._id} project={project} />
          ))}
        </div>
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

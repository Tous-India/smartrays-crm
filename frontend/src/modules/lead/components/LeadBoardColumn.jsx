import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import LeadCard from "./LeadCard";
import { LEAD_STATUS_LABELS } from "../constants/lead.constants";
import { StatusDot } from "../../../components/ui/StatusTag";

/**
 * One kanban column. `useDroppable` makes the whole column (not just its
 * cards) a valid drop target, so dropping on an empty column — or on empty
 * space below the last card — still registers a move.
 */
function LeadBoardColumn({ status, leads, canDrag }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const leadIds = leads.map((lead) => lead._id);

  return (
    <div
      ref={setNodeRef}
      className={`flex w-64 flex-shrink-0 flex-col rounded-xl border p-2 transition-colors ${
        isOver ? "border-navy-300 bg-navy-50" : "border-ink-200 bg-ink-50"
      }`}
    >
      <div className="mb-2 flex items-center justify-between px-1.5 pt-1">
        <StatusDot domain="lead" status={status} label={LEAD_STATUS_LABELS[status]} className="text-sm font-semibold text-ink-800" />
        <span className="rounded-full bg-white px-2 text-xs font-semibold tabular-nums text-ink-600 ring-1 ring-ink-200">
          {leads.length}
        </span>
      </div>

      <SortableContext items={leadIds} strategy={verticalListSortingStrategy}>
        <div className="min-h-[40px] flex-1 overflow-y-auto">
          {leads.map((lead) => (
            <LeadCard key={lead._id} lead={lead} canDrag={canDrag} />
          ))}
        </div>
      </SortableContext>
    </div>
  );
}

export default LeadBoardColumn;

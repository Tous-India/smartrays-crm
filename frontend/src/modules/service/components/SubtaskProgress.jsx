import { useState } from "react";
import { Checkbox } from "antd";
import { DownOutlined, RightOutlined } from "@ant-design/icons";
import { subtaskProgress } from "../serviceUrgency";

/**
 * The "1/2 subtasks" count, made real (§7.72). Click it and the list unfolds
 * inline — no modal, it is a quick working action — with a checkbox per
 * subtask. Whether the checkboxes are live is the caller's decision
 * (`canToggle`): the assignee and anyone holding `services.edit`, the same
 * rule as Mark complete, and the same rule the server enforces.
 *
 * Renders NOTHING for a service with no subtasks — no affordance, no empty
 * panel. Used by the service card on /services and by the My Services widget.
 */
function SubtaskProgress({ service, canToggle, onToggle, busySubtaskId = null }) {
  const [isOpen, setIsOpen] = useState(false);
  const progress = subtaskProgress(service);

  if (!progress) {
    return null;
  }

  const panelId = `subtasks-${service._id}`;

  return (
    // Open, the list takes the whole row of the card's wrapping meta line:
    // otherwise it could land beside the due-date tag, indented, with the tag
    // centred against the whole list (seen at 390, 2026-12-10).
    <div className={isOpen ? "min-w-0 basis-full" : "min-w-0"}>
      <button
        type="button"
        className="inline-flex items-center gap-1 rounded px-1 text-xs text-ink-500 hover:bg-ink-100 hover:text-ink-700"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => setIsOpen((open) => !open)}
      >
        {isOpen ? <DownOutlined className="text-[10px]" /> : <RightOutlined className="text-[10px]" />}
        {progress.done}/{progress.total} subtasks
      </button>

      {isOpen && (
        <ul id={panelId} className="m-0 mt-1 list-none p-0" data-testid={`subtask-list-${service._id}`}>
          {service.subtasks.map((subtask) => (
            <li key={subtask._id} className="flex min-w-0 items-start gap-2 py-0.5">
              {/* Tick centred on the title's FIRST line (2026-12-10): the bare
                  Checkbox wrapper is 22px tall (Ant's 14px × 1.57 line box)
                  against the text's 20px line, so it sat a few px off. A box
                  exactly one text line tall (h-5 = text-sm's 20px), centring a
                  zero-line-height checkbox, lines them up — and stays on the
                  first line when a long title wraps. */}
              <span className="flex h-5 shrink-0 items-center">
                <Checkbox
                  className="!leading-none [&::after]:!hidden"
                  checked={subtask.isDone}
                  disabled={!canToggle || busySubtaskId === subtask._id}
                  aria-label={subtask.title}
                  onChange={(event) => onToggle(service, subtask, event.target.checked)}
                />
              </span>
              <span className={`min-w-0 break-words text-sm leading-5 ${subtask.isDone ? "text-ink-500 line-through" : ""}`}>
                {subtask.title}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default SubtaskProgress;

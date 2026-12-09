import { STATUS_TONES, statusTone } from "../../theme/status";

/**
 * The colour for a live staff status (UI redesign 2026-12): the design
 * system's "live" domain (theme/status.js) decides it, so the live map, its
 * status panel and the dashboard agree. The colour the server sends is used
 * only for a status the mapping does not know yet.
 */
export function liveStatusColor(status, serverColor) {
  return STATUS_TONES.live[status] ? statusTone("live", status).solid : serverColor;
}

/** `statuses` from the server with each `color` replaced by the mapping's. */
export function withLiveStatusColors(statuses) {
  return (statuses || []).map((entry) => ({ ...entry, color: liveStatusColor(entry.key, entry.color) }));
}

/**
 * The one filter + export bar (owner, 15 Dec 2026): filters on the left,
 * `actions` (format + Download, or a button) on the right, all on ONE line on
 * a computer; on a smaller screen they wrap. The rules are `.app-filter-bar`
 * in index.css: on one line the pickers give way (narrower, text cut with …)
 * so the bar never spills out of its card.
 *
 * `boxed` draws the light panel around it. Put a Segmented inside
 * `app-segmented-scroll` as everywhere else.
 */
function FilterBar({ children, actions, boxed = false, className = "", ...rest }) {
  const box = boxed ? "rounded-xl border border-ink-200 bg-ink-50 p-3" : "";

  return (
    <div data-filter-bar="" {...rest} className={["app-filter-bar", box, className].filter(Boolean).join(" ")}>
      {children}
      {actions && <div className="app-filter-bar-actions">{actions}</div>}
    </div>
  );
}

export default FilterBar;

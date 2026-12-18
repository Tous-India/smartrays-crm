import { Link } from "react-router-dom";
import { RightOutlined } from "@ant-design/icons";

/** A titled white card of tappable rows — the app's hub list look. */
export function HubSection({ title, children, testId }) {
  return (
    <section className="overflow-hidden rounded-xl border border-ink-200 bg-white shadow-card" data-testid={testId}>
      {title && <h2 className="m-0 border-b border-ink-100 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-ink-500">{title}</h2>}
      <ul className="m-0 list-none divide-y divide-ink-100 p-0">{children}</ul>
    </section>
  );
}

/** One row: icon in a soft circle, label (+ line), count or badge, chevron. Link or button. */
export function HubRow({ icon, label, text, to, onClick, count, badge, danger, testId }) {
  const inner = (
    <>
      {icon && <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[17px] ${danger ? "bg-danger-bg text-danger-fg" : "bg-navy-50 text-navy-700"}`}>{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-[15px] font-medium ${danger ? "text-danger-fg" : "text-ink-900"}`}>{label}</span>
        {text && <span className="block truncate text-xs text-ink-600">{text}</span>}
      </span>
      {count > 0 && <span className="rounded-full bg-navy-50 px-2 py-0.5 text-xs font-semibold text-navy-700">{count}</span>}
      {badge > 0 && <span className="min-w-[20px] rounded-full bg-danger-fg px-1.5 text-center text-[11px] font-semibold leading-5 text-white">{badge}</span>}
      {!danger && <RightOutlined className="text-xs text-ink-400" />}
    </>
  );
  const cls = "flex min-h-[56px] w-full items-center gap-3 px-4 py-2 text-start no-underline hover:bg-ink-50 active:bg-ink-100";
  return (
    <li>
      {to ? (
        <Link to={to} className={cls} data-testid={testId}>
          {inner}
        </Link>
      ) : (
        <button type="button" onClick={onClick} className={`${cls} cursor-pointer border-0 bg-transparent`} data-testid={testId}>
          {inner}
        </button>
      )}
    </li>
  );
}

export function HubTitle({ children, sub }) {
  return (
    <div className="px-1">
      <h1 className="m-0 font-display text-xl font-bold text-ink-900">{children}</h1>
      {sub && <p className="m-0 mt-0.5 text-sm text-ink-600">{sub}</p>}
    </div>
  );
}

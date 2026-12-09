/**
 * The one page-header pattern (UI redesign 2026-12): title (Montserrat, the
 * login heading's face), an optional one-line description, and the page's
 * primary action(s) on the right. Wraps under the title on narrow screens so
 * nothing is cut off at 390 px.
 *
 * `title` renders as the page's single <h1>. Pages that already had a
 * Typography `Title` keep the same text, so tests that look for the heading
 * by role/name still find it.
 */
function PageHeader({ title, description, extra, eyebrow, className = "" }) {
  return (
    <div className={`app-page-header mb-6 flex flex-wrap items-start justify-between gap-x-6 gap-y-3 ${className}`}>
      <div className="min-w-0 flex-1">
        {eyebrow && <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-ink-500">{eyebrow}</div>}
        <h1 className="app-page-title m-0 font-display text-[22px] font-bold leading-8 text-ink-900 sm:text-2xl">{title}</h1>
        {description && <p className="mb-0 mt-1 max-w-3xl text-sm text-ink-600">{description}</p>}
      </div>
      {extra && <div className="flex max-w-full flex-wrap items-center gap-2">{extra}</div>}
    </div>
  );
}

export default PageHeader;

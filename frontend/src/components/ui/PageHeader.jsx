/**
 * The one page-header pattern (UI redesign 2026-12): title (Montserrat, the
 * login heading's face), an optional one-line description, and the page's
 * primary action(s) on the right. On a phone the title and the actions share
 * the first row (the actions drop below when they do not fit beside the whole
 * title) and the description has its own full-width row, so it is never
 * squeezed into a narrow column (2026-12-15).
 *
 * `title` renders as the page's single <h1>. Pages that already had a
 * Typography `Title` keep the same text, so tests that look for the heading
 * by role/name still find it.
 */
function PageHeader({ title, description, extra, eyebrow, className = "" }) {
  return (
    <div className={`app-page-header mb-6 flex flex-wrap items-start justify-between gap-x-6 gap-y-3 ${className}`}>
      <div className="contents sm:block sm:min-w-0 sm:flex-1">
        {eyebrow && <div className="mb-1 w-full text-xs font-semibold uppercase tracking-wider text-ink-600">{eyebrow}</div>}
        <h1 className="app-page-title m-0 grow font-display text-[22px] font-bold leading-8 text-ink-900 sm:text-2xl">{title}</h1>
        {description && <p className="order-last mb-0 w-full max-w-3xl sm:mt-1 text-sm text-ink-600">{description}</p>}
      </div>
      {extra && <div className="flex max-w-full flex-wrap items-center gap-2">{extra}</div>}
    </div>
  );
}

export default PageHeader;

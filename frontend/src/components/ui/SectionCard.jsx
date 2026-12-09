import { Button, Skeleton } from "antd";
import { ExclamationCircleOutlined, InboxOutlined, ReloadOutlined } from "@ant-design/icons";

/** Calm empty state: icon, one line, optional action. */
export function EmptyState({ title = "Nothing here yet", description, action, icon, compact = false }) {
  return (
    <div className={`flex flex-col items-center justify-center text-center ${compact ? "py-5" : "py-10"}`} data-testid="empty-state">
      <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-ink-100 text-lg text-ink-500">
        {icon || <InboxOutlined />}
      </div>
      <div className="text-sm font-medium text-ink-700">{title}</div>
      {description && <div className="mt-0.5 max-w-xs text-xs text-ink-500">{description}</div>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

/** Inline error for one card: says what failed and offers a retry. */
export function ErrorState({ message = "Couldn't load this", onRetry, compact = false }) {
  return (
    <div className={`flex flex-col items-center justify-center text-center ${compact ? "py-5" : "py-8"}`} role="alert">
      <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-danger-bg text-lg text-danger-fg">
        <ExclamationCircleOutlined />
      </div>
      <div className="text-sm font-medium text-ink-700">{message}</div>
      {onRetry && (
        <Button size="small" type="link" icon={<ReloadOutlined />} onClick={onRetry} className="mt-1">
          Try again
        </Button>
      )}
    </div>
  );
}

/**
 * The card every dashboard widget and page section sits in: title, optional
 * subtitle and header action, and built-in loading (skeleton), error and empty
 * states, so one failing request only ever affects its own card.
 */
function SectionCard({
  title,
  subtitle,
  icon,
  extra,
  isLoading,
  error,
  onRetry,
  isEmpty,
  emptyTitle,
  emptyDescription,
  emptyAction,
  skeletonRows = 3,
  fill = true,
  bodyClassName = "",
  className = "",
  children,
  ...rest
}) {
  let body = children;
  if (isLoading) body = <Skeleton active title={false} paragraph={{ rows: skeletonRows }} />;
  else if (error) body = <ErrorState compact onRetry={onRetry} message={typeof error === "string" ? error : undefined} />;
  else if (isEmpty) body = <EmptyState compact title={emptyTitle} description={emptyDescription} action={emptyAction} />;

  return (
    <section className={`app-section-card flex ${fill ? "h-full" : ""} flex-col rounded-xl border border-ink-200 bg-white shadow-card ${className}`} {...rest}>
      {(title || extra) && (
        <header className="flex items-start justify-between gap-3 px-5 pt-4">
          <div className="flex min-w-0 items-center gap-2.5">
            {icon && <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-navy-50 text-navy-700">{icon}</span>}
            <div className="min-w-0">
              {title && <h2 className="m-0 truncate text-[15px] font-semibold leading-6 text-ink-900">{title}</h2>}
              {subtitle && <div className="text-xs text-ink-500">{subtitle}</div>}
            </div>
          </div>
          {extra && <div className="flex shrink-0 items-center gap-2 text-sm">{extra}</div>}
        </header>
      )}
      <div className={`flex-1 px-5 pb-5 ${title || extra ? "pt-3" : "pt-5"} ${bodyClassName}`}>{body}</div>
    </section>
  );
}

export default SectionCard;

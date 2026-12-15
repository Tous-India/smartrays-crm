import { Button } from "antd";

/** "Couldn't load teams  Retry" inside an open dropdown. */
function LoadFailed({ what, onRetry }) {
  return (
    <div className="flex items-center justify-between gap-2 px-3 py-1.5 text-sm text-red-700" role="alert">
      <span>Couldn&apos;t load {what}</span>
      {/* mousedown would move the focus and close the dropdown before the click lands. */}
      <Button type="link" size="small" className="p-0" onMouseDown={(event) => event.preventDefault()} onClick={onRetry}>
        Retry
      </Button>
    </div>
  );
}

/**
 * Select props that say why a list has nothing in it (client, 15 Dec 2026: an
 * empty Team dropdown and no reason). Loading, failed and really empty each
 * read differently; a list that kept some options but could not load the rest
 * says so above them.
 *
 *   <Select options={options} {...pickerStatus({ what: "teams", options, isLoading, error, onRetry, empty })} />
 */
export function pickerStatus({ what, options, isLoading = false, error = null, onRetry, empty = "Nothing to pick yet" }) {
  if (options.length === 0) {
    return {
      loading: isLoading,
      notFoundContent: isLoading ? "Loading…" : error ? <LoadFailed what={what} onRetry={onRetry} /> : empty,
    };
  }

  return {
    loading: isLoading,
    notFoundContent: "No match",
    ...(error && !isLoading
      ? {
          dropdownRender: (menu) => (
            <>
              <LoadFailed what={what} onRetry={onRetry} />
              {menu}
            </>
          ),
        }
      : {}),
  };
}

export default pickerStatus;

import { useSyncExternalStore } from "react";
import { Button } from "antd";
import { ReloadOutlined } from "@ant-design/icons";
import { applyUpdate, isUpdateWaiting, subscribeUpdate } from "./serviceWorker";

/**
 * "Update available — Reload" (iPhone PWA, Step 1). Shown when a new build
 * has been downloaded and waits. Sits above the phone bottom tabs
 * (--app-bottom-nav, 0 when there are none) and the iPhone home bar.
 */
export default function UpdateAvailableBar() {
  const waiting = useSyncExternalStore(subscribeUpdate, isUpdateWaiting, () => false);
  if (!waiting) return null;
  return (
    <div
      role="status"
      data-testid="update-bar"
      className="fixed inset-x-0 z-[1100] flex justify-center px-3"
      style={{ bottom: "calc(var(--app-bottom-nav, 0px) + env(safe-area-inset-bottom, 0px) + 12px)" }}
    >
      <div className="flex items-center gap-3 rounded-xl bg-ink-900 py-2 pl-4 pr-2 text-sm text-white shadow-card">
        <span className="font-medium">Update available</span>
        <Button type="primary" size="small" icon={<ReloadOutlined />} onClick={applyUpdate} className="!h-8 !px-3 !font-semibold" data-testid="update-bar-reload">
          Reload
        </Button>
      </div>
    </div>
  );
}

import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "antd";
import { CloseOutlined, MobileOutlined } from "@ant-design/icons";
import useIsPhone from "../../hooks/useIsPhone";
import { isStandalone } from "./appDownload.utils";

const DISMISS_KEY = "smartrays.installAppBanner.dismissed";

function wasDismissed() {
  try {
    return localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * "Install the Smartrays app" (2026-12-10) — on the employee dashboard in a
 * phone browser only; iPhones too since 18 Dec 2026 (installed from Safari),
 * never once the app is open from the Home Screen. The cross hides it for
 * good on this browser.
 */
function InstallAppBanner() {
  const isPhone = useIsPhone();
  const [dismissed, setDismissed] = useState(wasDismissed);

  if (!isPhone || dismissed || isStandalone()) return null;

  function dismiss() {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* private mode: hidden for this visit */
    }
  }

  return (
    <div className="mb-4 flex items-center gap-3 rounded-xl border border-navy-100 bg-navy-50 px-3 py-2.5" role="region" aria-label="Install the app" data-testid="install-app-banner">
      <MobileOutlined className="text-xl text-navy-700" />
      <div className="min-w-0 flex-1 text-sm">
        <div className="font-semibold text-ink-900">Install the Smartrays app</div>
        <div className="text-ink-700">Attendance and work on your phone.</div>
      </div>
      <Link to="/app">
        <Button type="primary" size="small">
          Get app
        </Button>
      </Link>
      <Button type="text" size="small" icon={<CloseOutlined />} aria-label="Dismiss" onClick={dismiss} />
    </div>
  );
}

export default InstallAppBanner;

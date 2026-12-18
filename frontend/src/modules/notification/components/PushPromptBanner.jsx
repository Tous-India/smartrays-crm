import { useEffect, useState } from "react";
import { App, Button } from "antd";
import { BellOutlined } from "@ant-design/icons";
import { enablePush, getExistingSubscription, getPermissionState, getVapidPublicKey, isPushSupported } from "../pushSubscription";

const SNOOZE_KEY = "smartrays:push-prompt-snoozed-until";
const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;

function snoozed() {
  try {
    return Number(window.localStorage.getItem(SNOOZE_KEY) || 0) > Date.now();
  } catch {
    return false;
  }
}

/**
 * "Turn on notifications to get new tasks" (iPhone PWA, Step 3, 18 Dec 2026)
 * — on the phone Home screen when this browser can take push but has none.
 * The permission prompt opens ONLY from the button tap (iPhone requires a
 * tap; asking on load gets a reflexive "Don't Allow" that cannot be undone).
 * On an iPhone this only appears in the Home Screen app — Safari tabs have
 * no push. "Not now" hides it for 3 days.
 */
export default function PushPromptBanner() {
  const { message } = App.useApp();
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!isPushSupported() || !getVapidPublicKey() || snoozed()) return;
      if (getPermissionState() === "denied") return; // Me → shows how to fix it
      const existing = await getExistingSubscription();
      if (alive && !existing) setShow(true);
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (!show) return null;

  async function turnOn() {
    setBusy(true);
    const result = await enablePush();
    setBusy(false);
    if (result.ok) {
      setShow(false);
      message.success("Notifications are on");
    } else if (result.reason === "denied") {
      setShow(false);
      message.error("Notifications were blocked. Turn them on in Settings → Notifications → Smartrays CRM.");
    } else if (result.reason !== "dismissed") {
      message.error("Could not turn notifications on. Try again.");
    }
  }

  function notNow() {
    try {
      window.localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_MS));
    } catch {
      /* private mode */
    }
    setShow(false);
  }

  return (
    <div className="mx-auto mb-3 flex max-w-xl items-start gap-3 rounded-xl border border-navy-100 bg-navy-50 p-3" role="region" aria-label="Notifications" data-testid="push-prompt">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-lg text-navy-700">
        <BellOutlined />
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-[15px] font-semibold text-ink-900">Turn on notifications to get new tasks</div>
        <div className="text-xs text-ink-600">New complaints, services and approvals reach this phone even when the app is closed.</div>
        <div className="mt-2 flex gap-2">
          <Button type="primary" size="small" loading={busy} onClick={turnOn} className="!h-8 !px-3 !font-semibold" data-testid="push-prompt-on">
            Turn on
          </Button>
          <Button size="small" type="text" onClick={notNow} className="!h-8" data-testid="push-prompt-later">
            Not now
          </Button>
        </div>
      </div>
    </div>
  );
}

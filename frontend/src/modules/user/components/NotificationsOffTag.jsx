import { Tag, Tooltip } from "antd";

/**
 * "App notifications off" (18 Dec 2026). The server sends
 * `appNotificationsOff` to an admin only: true when no phone allows
 * notifications and no browser is subscribed, so a push cannot reach this
 * person. The bell inside the app still shows their new work.
 */
function NotificationsOffTag({ user, className = "" }) {
  if (!user?.isActive || user.appNotificationsOff !== true) return null;
  return (
    <Tooltip title="Pop-up notifications can't reach this person: they haven't turned on notifications in the app or browser. New work still appears in their bell.">
      <Tag color="warning" className={`m-0 ${className}`}>
        App notifications off
      </Tag>
    </Tooltip>
  );
}

export default NotificationsOffTag;

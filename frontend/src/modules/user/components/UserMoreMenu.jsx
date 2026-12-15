import { useState } from "react";
import { App, Button, Dropdown } from "antd";
import { BellOutlined, MoreOutlined } from "@ant-design/icons";
import { sendTestNotification } from "../api/userApi";

/**
 * The ⋯ menu on a user (owner, 15 Dec 2026). "Send test notification" sends
 * one push to that person's phones and creates no record; the server answers
 * with what happened ("Sent to 1 device", or why not).
 */
function UserMoreMenu({ user }) {
  const { message } = App.useApp();
  const [isSending, setIsSending] = useState(false);

  async function handleTest() {
    setIsSending(true);
    try {
      const result = (await sendTestNotification(user._id)).data.data;
      const show = result.sent > 0 && !result.reason ? message.success : message.warning;
      show(`${user.name}: ${result.message}`, 6);
    } catch (error) {
      message.error(error?.response?.data?.message || "Couldn't send the test notification");
    } finally {
      setIsSending(false);
    }
  }

  return (
    <Dropdown
      trigger={["click"]}
      menu={{ items: [{ key: "test-push", icon: <BellOutlined />, label: "Send test notification", onClick: handleTest }] }}
    >
      <Button type="text" size="small" icon={<MoreOutlined />} loading={isSending} aria-label={`More for ${user.name}`} />
    </Dropdown>
  );
}

export default UserMoreMenu;

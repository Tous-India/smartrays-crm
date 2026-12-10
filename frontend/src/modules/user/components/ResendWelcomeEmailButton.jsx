import { useState } from "react";
import { App, Button } from "antd";
import { MailOutlined } from "@ant-design/icons";
import { resendWelcomeEmail } from "../api/userApi";

/**
 * "Resend welcome email" on a user's page (admins, active accounts;
 * 2026-12-10). Sends a fresh one-time "Set your password" link (48 hours);
 * the earlier link stops working. The server answers { sent } — a failed
 * send is shown as a warning, not an error page.
 */
function ResendWelcomeEmailButton({ userId }) {
  const { message } = App.useApp();
  const [isSending, setIsSending] = useState(false);

  async function handleClick() {
    setIsSending(true);
    try {
      const response = await resendWelcomeEmail(userId);
      if (response.data?.data?.sent) {
        message.success("Welcome email sent");
      } else {
        message.warning("Email could not be sent");
      }
    } catch (error) {
      message.error(error.response?.data?.message || "Email could not be sent");
    } finally {
      setIsSending(false);
    }
  }

  return (
    <Button icon={<MailOutlined />} loading={isSending} onClick={handleClick} data-testid="resend-welcome-email">
      Resend welcome email
    </Button>
  );
}

export default ResendWelcomeEmailButton;

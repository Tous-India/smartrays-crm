import { useState } from "react";
import { Form, Input, Button, Alert } from "antd";
import useSessionStore from "../store/sessionStore";
import AuthLayout from "../components/AuthLayout";
import { AUTH_LABEL_CLASS, AUTH_SUBTITLE_CLASS, AUTH_TITLE_CLASS } from "../constants/authStyles.constants";

/**
 * First sign-in (owner, 15 Dec 2026). The office gives everyone the same first
 * password, so ProtectedRoute shows this in place of every page until the
 * person has set their own. The server refuses everything else meanwhile.
 */
function SetOwnPasswordPage() {
  const setOwnPassword = useSessionStore((state) => state.setOwnPassword);
  const logout = useSessionStore((state) => state.logout);
  const [errorMessage, setErrorMessage] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit({ newPassword }) {
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await setOwnPassword(newPassword);
    } catch (error) {
      setErrorMessage(error.response?.data?.message || "Your password could not be saved. Please try again.");
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout>
      <h1 className={AUTH_TITLE_CLASS}>Set your own password</h1>
      <p className={AUTH_SUBTITLE_CLASS}>Please set your own password to continue.</p>

      {errorMessage && <Alert type="error" message={errorMessage} showIcon className="!mt-6" data-testid="set-password-error" />}

      <Form layout="vertical" onFinish={handleSubmit} disabled={isSubmitting} requiredMark={false} className="app-compact-form !mt-6">
        <Form.Item
          label={<span className={AUTH_LABEL_CLASS}>New password</span>}
          name="newPassword"
          extra="At least 8 characters, and not the one you were given."
          rules={[
            { required: true, message: "New password is required" },
            { min: 8, message: "Password must be at least 8 characters" },
          ]}
        >
          <Input.Password autoComplete="new-password" size="large" />
        </Form.Item>
        <Form.Item
          label={<span className={AUTH_LABEL_CLASS}>Repeat new password</span>}
          name="repeatPassword"
          dependencies={["newPassword"]}
          rules={[
            { required: true, message: "Repeat the new password" },
            ({ getFieldValue }) => ({
              validator: (_, value) =>
                !value || value === getFieldValue("newPassword")
                  ? Promise.resolve()
                  : Promise.reject(new Error("The two passwords are not the same")),
            }),
          ]}
        >
          <Input.Password autoComplete="new-password" size="large" />
        </Form.Item>
        <Form.Item className="!mb-0">
          <Button type="primary" htmlType="submit" loading={isSubmitting} size="large" block className="auth-submit-button">
            Save and continue
          </Button>
        </Form.Item>
      </Form>

      <div className="mt-4 text-center">
        <Button type="link" onClick={logout}>
          Sign out
        </Button>
      </div>
    </AuthLayout>
  );
}

export default SetOwnPasswordPage;

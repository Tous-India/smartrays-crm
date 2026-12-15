import { resetUserDevice } from "./api/attendanceApi";

/**
 * One phone per employee (owner, 2026-12-11): asks, then clears the registered
 * phone, so the next check-in registers the phone used then. Shared by the
 * Users page and the ⋯ menu on the Today view. `modal` and `message` come from
 * the caller's App.useApp().
 */
export default function confirmPhoneReset({ modal, message, user, onDone }) {
  modal.confirm({
    title: `Reset ${user.name}'s phone?`,
    content: "Their next check-in will register the phone they use then, and their \"Different phone\" flags are cleared (for example after a reinstall).",
    okText: "Reset phone",
    onOk: async () => {
      try {
        await resetUserDevice(user._id);
        message.success("Phone reset");
        onDone?.();
      } catch {
        message.error("Could not reset the phone — please try again.");
      }
    },
  });
}

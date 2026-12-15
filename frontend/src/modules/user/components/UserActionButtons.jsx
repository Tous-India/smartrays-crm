import { useState } from "react";
import { App, Button, Tooltip, Space } from "antd";
import { EditOutlined, LockOutlined, StopOutlined, CheckCircleOutlined, DeleteOutlined, MobileOutlined } from "@ant-design/icons";
import { resetUserDevice } from "../../attendance/api/attendanceApi";
import UserMoreMenu from "./UserMoreMenu";

/**
 * One phone per employee (owner, 2026-12-11): the first app check-in
 * registers the phone; a check-in from another phone is flagged. When someone
 * really changes phones, the admin clears the registered one here and the
 * next check-in registers the new phone.
 */
function ResetPhoneButton({ user }) {
  const { message, modal } = App.useApp();
  const [cleared, setCleared] = useState(false);

  if (!user.boundDeviceId || cleared) {
    return null;
  }

  function confirmReset() {
    modal.confirm({
      title: `Reset ${user.name}'s phone?`,
      content: "Their next check-in will register the phone they use then, and their \"Different phone\" flags are cleared (for example after a reinstall).",
      okText: "Reset phone",
      onOk: async () => {
        try {
          await resetUserDevice(user._id);
          setCleared(true);
          message.success("Phone reset");
        } catch {
          message.error("Could not reset the phone — please try again.");
        }
      },
    });
  }

  return (
    <Tooltip title="Reset registered phone">
      <Button type="text" size="small" icon={<MobileOutlined />} aria-label="Reset phone" onClick={confirmReset} />
    </Tooltip>
  );
}

/**
 * The Edit/Reset Password/Deactivate/Reactivate/Delete icon+Tooltip button
 * set (§7.28/§7.31) — extracted (2026-07-31, §7.32) so the User Detail
 * page's header can reuse the exact same buttons `UserManagementPage.jsx`'s
 * Actions column already renders, rather than a second copy that could
 * quietly drift out of sync (different icon, different aria-label, a fix
 * applied to one but not the other). Purely presentational: every handler
 * is a callback prop, so each page keeps owning its own modals/state
 * (`UserFormModal`, `AdminResetPasswordModal`, `DeleteUserModal`,
 * `DeactivationReassignModal`) exactly as before — this component only
 * decides which buttons are visible for a given `user`/`currentUser`/
 * `isAdmin` combination and wires clicks to whatever the caller passed in.
 */
function UserActionButtons({
  user,
  currentUser,
  isAdmin,
  onEdit,
  onResetPassword,
  onDeactivateClick,
  onReactivate,
  onDelete,
}) {
  const canEdit = isAdmin || user._id === currentUser?._id;

  return (
    <Space wrap>
      {canEdit && (
        <Tooltip title="Edit">
          <Button type="text" size="small" icon={<EditOutlined />} aria-label="Edit" onClick={() => onEdit(user)} />
        </Tooltip>
      )}
      {isAdmin && (
        <Tooltip title="Reset Password">
          <Button
            type="text"
            size="small"
            icon={<LockOutlined />}
            aria-label="Reset Password"
            onClick={() => onResetPassword(user)}
          />
        </Tooltip>
      )}
      {isAdmin && <ResetPhoneButton user={user} />}
      {isAdmin && user.isActive && user._id !== currentUser?._id && (
        <Tooltip title="Deactivate">
          <Button
            danger
            type="text"
            size="small"
            icon={<StopOutlined />}
            aria-label="Deactivate"
            onClick={() => onDeactivateClick(user)}
          />
        </Tooltip>
      )}
      {isAdmin && !user.isActive && (
        <Tooltip title="Reactivate">
          <Button
            type="text"
            size="small"
            icon={<CheckCircleOutlined />}
            aria-label="Reactivate"
            onClick={() => onReactivate(user)}
          />
        </Tooltip>
      )}
      {isAdmin && !user.isActive && (
        <Tooltip title="Delete">
          <Button
            danger
            type="text"
            size="small"
            icon={<DeleteOutlined />}
            aria-label="Delete"
            onClick={() => onDelete(user)}
          />
        </Tooltip>
      )}
      {isAdmin && user.isActive && <UserMoreMenu user={user} />}
    </Space>
  );
}

export default UserActionButtons;

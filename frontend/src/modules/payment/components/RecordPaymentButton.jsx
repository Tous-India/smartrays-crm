import { useState } from "react";
import { App, Button } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import PermissionGate from "../../../routes/PermissionGate";
import { useRequestKeys } from "../../../utils/requestKey";
import { createPayment } from "../api/paymentApi";
import RecordPaymentModal from "./RecordPaymentModal";

/**
 * "+ Record payment" with its form, for whoever holds `payments.create`: the
 * Payments page and a customer's page. `onRecorded` reloads what is on screen.
 * The rest of the props go to the form (`users`, and the fixed customer).
 */
function RecordPaymentButton({ onRecorded, buttonProps, ...modalProps }) {
  const { message } = App.useApp();
  const { keyFor, forget } = useRequestKeys();
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // A refusal goes back to the form, which keeps the entry and says why.
  async function handleSubmit(payload) {
    setIsSubmitting(true);
    try {
      await createPayment(payload, { requestKey: keyFor(payload) });
      forget();
      message.success("Payment recorded");
      setIsOpen(false);
      onRecorded?.();
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <PermissionGate module="payments" action="create">
      <Button icon={<PlusOutlined />} {...buttonProps} onClick={() => setIsOpen(true)}>
        Record payment
      </Button>
      <RecordPaymentModal {...modalProps} open={isOpen} onCancel={() => setIsOpen(false)} onSubmit={handleSubmit} isSubmitting={isSubmitting} />
    </PermissionGate>
  );
}

export default RecordPaymentButton;

import { useState } from "react";
import { List, Tag, Button, Popconfirm, Space, App, Tooltip } from "antd";
import SectionCard, { EmptyState } from "../../../components/ui/SectionCard";
import { PlusOutlined, EditOutlined, DeleteOutlined } from "@ant-design/icons";
import PermissionGate from "../../../routes/PermissionGate";
import ContactFormModal from "./ContactFormModal";
import { createContact, updateContact, deleteContact } from "../api/customerApi";

/**
 * Contacts Section per leads-customer-functional-spec.md: list + add/edit/
 * remove, primary-contact flag.
 */
function CustomerContactsSection({ customerId, contacts, onChanged }) {
  const { message } = App.useApp();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingContact, setEditingContact] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(values) {
    setIsSubmitting(true);

    try {
      if (editingContact) {
        await updateContact(customerId, editingContact._id, values);
        message.success("Contact updated");
      } else {
        await createContact(customerId, values);
        message.success("Contact added");
      }

      setIsFormOpen(false);
      setEditingContact(null);
      onChanged();
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleRemove(contact) {
    await deleteContact(customerId, contact._id);
    message.success("Contact removed");
    onChanged();
  }

  return (
    <SectionCard
      title="Contacts"
      className="mb-4 !h-auto"
      extra={
        <PermissionGate module="customers" action="edit">
          <Button
            size="small"
            icon={<PlusOutlined />}
            onClick={() => {
              setEditingContact(null);
              setIsFormOpen(true);
            }}
          >
            Add Contact
          </Button>
        </PermissionGate>
      }
    >
      <List
        dataSource={contacts}
        locale={{ emptyText: <EmptyState compact title="No contacts yet" /> }}
        renderItem={(contact) => (
          <List.Item
            actions={[
              <PermissionGate key="edit" module="customers" action="edit">
                <Tooltip title="Edit contact">
                  <Button
                    type="text"
                    icon={<EditOutlined />}
                    aria-label="Edit contact"
                    onClick={() => {
                      setEditingContact(contact);
                      setIsFormOpen(true);
                    }}
                  />
                </Tooltip>
              </PermissionGate>,
              <PermissionGate key="delete" module="customers" action="edit">
                <Popconfirm title="Remove this contact?" okText="Remove" okType="danger" onConfirm={() => handleRemove(contact)}>
                  <Tooltip title="Remove contact">
                    <Button type="text" danger icon={<DeleteOutlined />} aria-label="Remove contact" />
                  </Tooltip>
                </Popconfirm>
              </PermissionGate>,
            ]}
          >
            <Space direction="vertical" size={0}>
              <Space>
                <span className="font-medium text-ink-900">{contact.name}</span>
                {contact.isPrimary && <Tag color="blue">Primary</Tag>}
              </Space>
              <span className="text-xs text-ink-500">
                {[contact.designation, contact.email, contact.phone].filter(Boolean).join(" · ") || "—"}
              </span>
            </Space>
          </List.Item>
        )}
      />

      <ContactFormModal
        open={isFormOpen}
        mode={editingContact ? "edit" : "create"}
        initialContact={editingContact}
        onCancel={() => {
          setIsFormOpen(false);
          setEditingContact(null);
        }}
        onSubmit={handleSubmit}
        isSubmitting={isSubmitting}
      />
    </SectionCard>
  );
}

export default CustomerContactsSection;

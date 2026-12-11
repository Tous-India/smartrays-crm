import { useMemo, useState } from "react";
import { App, Button, Checkbox, DatePicker, Form, Input, InputNumber, Modal, Radio, Upload } from "antd";
import { CameraOutlined, DeleteOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { createSiteSurvey, updateSiteSurvey, removeSiteSurveyRoofPhoto } from "../api/siteSurveyApi";
import {
  SURVEY_FIELD_LABELS as L,
  SYSTEM_TYPE_OPTIONS,
  BATTERY_TYPE_OPTIONS,
  DISCOM_OPTIONS,
  PLANT_TYPE_OPTIONS,
  YES_NO_OPTIONS,
} from "../constants/siteSurvey.constants";

const PHOTO_MAX_BYTES = 8 * 1024 * 1024;
const PHONE_PATTERN = /^\+?[0-9][0-9\s-]{8,16}[0-9]$/;

/** "English / हिंदी" label; the Hindi a little lighter. */
function Label({ en, hi, optional }) {
  return (
    <span>
      {en} <span className="text-ink-500">/ {hi}</span>
      {optional && <span className="ml-1 text-xs font-normal text-ink-400">(optional / वैकल्पिक)</span>}
    </span>
  );
}

/** Big, tap-friendly choice buttons that wrap on a 390 px phone. */
function Choice({ options, ...rest }) {
  return (
    <Radio.Group
      {...rest}
      optionType="button"
      buttonStyle="solid"
      size="large"
      className="!flex flex-wrap gap-2"
      options={options.map((option) => ({ value: option.value, label: option.hi === option.en ? option.en : `${option.en} / ${option.hi}` }))}
    />
  );
}

function toFormValues(survey, defaults) {
  if (!survey) {
    return {
      surveyDate: dayjs(),
      customerName: defaults?.customerName,
      email: defaults?.email,
      mobile: defaults?.mobile,
      billingAddress: defaults?.billingAddress,
      shippingSameAsBilling: true,
    };
  }
  return {
    ...survey,
    surveyDate: survey.surveyDate ? dayjs(survey.surveyDate) : null,
  };
}

/**
 * The site survey form (11 Dec 2026, owner's brief part 5) — Hindi and
 * English labels, big inputs, one column, works at 390 px. Opens empty for a
 * new survey on a lead/customer (prefilled from it), or with a saved survey
 * to edit; `readOnly` shows it without the save button (the person may view
 * but not change it — the server decides, via `survey.canEdit`).
 */
function SiteSurveyFormModal({ open, target, survey, defaults, readOnly = false, onClose, onSaved }) {
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [photo, setPhoto] = useState(null);
  const [photoError, setPhotoError] = useState(null);
  const [removedPhoto, setRemovedPhoto] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const systemType = Form.useWatch("systemType", form);
  const sameAsBilling = Form.useWatch("shippingSameAsBilling", form);
  const discom = Form.useWatch("discom", form);

  // The modal destroys its body when hidden, so the form mounts fresh on
  // every open and `initialValues` is always this survey's (or the defaults).
  const initialValues = useMemo(() => toFormValues(survey, defaults), [survey, defaults]);
  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  const savedPhotoUrl = !removedPhoto ? survey?.roofPhoto?.url : null;

  function close() {
    setPhoto(null);
    setPhotoError(null);
    setRemovedPhoto(false);
    onClose();
  }

  async function save(values) {
    setIsSaving(true);
    try {
      const payload = {
        ...values,
        surveyDate: values.surveyDate.format("YYYY-MM-DD"),
        shippingSameAsBilling: Boolean(values.shippingSameAsBilling),
      };
      // Optional fields the person emptied are sent as null, so they are cleared.
      Object.keys(payload).forEach((key) => {
        if (payload[key] === undefined || payload[key] === "") payload[key] = null;
      });

      let response;
      if (survey) {
        if (removedPhoto && !photo) await removeSiteSurveyRoofPhoto(survey._id);
        response = await updateSiteSurvey(survey._id, payload, photo);
      } else {
        response = await createSiteSurvey({ ...payload, [target.kind === "lead" ? "leadId" : "customerId"]: target.id }, photo);
      }
      message.success(survey ? "Survey updated / सर्वे अपडेट हुआ" : "Survey saved / सर्वे सेव हुआ");
      setPhoto(null);
      setRemovedPhoto(false);
      onSaved(response.data.data);
    } catch (error) {
      message.error(error.response?.data?.message || "Could not save the survey");
    } finally {
      setIsSaving(false);
    }
  }

  const required = (label) => [{ required: true, message: `${label.en} is required / ${label.hi} ज़रूरी है` }];

  return (
    <Modal
      open={open}
      title={readOnly ? "Site survey / साइट सर्वे" : survey ? "Edit site survey / सर्वे बदलें" : "New site survey / नया साइट सर्वे"}
      onCancel={close}
      width="min(720px, 100vw)"
      style={{ top: 12, maxWidth: "100vw", paddingBottom: 0 }}
      destroyOnHidden
      footer={
        readOnly
          ? [
              <Button key="close" size="large" onClick={close}>
                Close / बंद करें
              </Button>,
            ]
          : [
              <Button key="cancel" size="large" onClick={close}>
                Cancel / रद्द करें
              </Button>,
              <Button key="save" type="primary" size="large" loading={isSaving} onClick={() => form.submit()}>
                Save survey / सेव करें
              </Button>,
            ]
      }
    >
      <Form form={form} layout="vertical" size="large" onFinish={save} disabled={readOnly} initialValues={initialValues}>
        <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
          <Form.Item name="surveyDate" label={<Label {...L.surveyDate} />} rules={required(L.surveyDate)}>
            <DatePicker className="w-full" format="DD MMM YYYY" allowClear={false} inputReadOnly />
          </Form.Item>
          <Form.Item name="sanctionedLoadKw" label={<Label {...L.sanctionedLoadKw} />} rules={required(L.sanctionedLoadKw)}>
            <InputNumber className="!w-full" min={0} step={0.5} inputMode="decimal" />
          </Form.Item>
        </div>

        <Form.Item name="systemType" label={<Label {...L.systemType} />} rules={required(L.systemType)}>
          <Choice options={SYSTEM_TYPE_OPTIONS} />
        </Form.Item>

        {systemType === "hybrid" && (
          <div className="mb-4 rounded-lg border border-ink-200 bg-ink-50 px-3 pt-3" data-testid="hybrid-fields">
            <Form.Item name="backupRequired" label={<Label {...L.backupRequired} />} rules={required(L.backupRequired)}>
              <Choice options={YES_NO_OPTIONS} />
            </Form.Item>
            <Form.Item name="batteryType" label={<Label {...L.batteryType} />} rules={required(L.batteryType)}>
              <Choice options={BATTERY_TYPE_OPTIONS} />
            </Form.Item>
            <Form.Item name="criticalLoad" label={<Label {...L.criticalLoad} optional />}>
              <Input placeholder="e.g. fridge, 2 fans, lights" />
            </Form.Item>
          </div>
        )}

        <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
          <Form.Item name="customerName" label={<Label {...L.customerName} optional />}>
            <Input autoComplete="off" />
          </Form.Item>
          <Form.Item name="email" label={<Label {...L.email} optional />} rules={[{ type: "email", message: "Email is not valid / ईमेल सही नहीं है" }]}>
            <Input type="email" inputMode="email" autoComplete="off" />
          </Form.Item>
          <Form.Item
            name="mobile"
            label={<Label {...L.mobile} />}
            rules={[...required(L.mobile), { pattern: PHONE_PATTERN, message: "At least 10 digits / कम से कम 10 अंक" }]}
          >
            <Input type="tel" inputMode="tel" autoComplete="off" />
          </Form.Item>
          <Form.Item name="mobile2" label={<Label {...L.mobile2} optional />} rules={[{ pattern: PHONE_PATTERN, message: "At least 10 digits / कम से कम 10 अंक" }]}>
            <Input type="tel" inputMode="tel" autoComplete="off" />
          </Form.Item>
        </div>

        <Form.Item name="billingAddress" label={<Label {...L.billingAddress} />} rules={required(L.billingAddress)}>
          <Input.TextArea rows={2} />
        </Form.Item>
        <Form.Item name="shippingSameAsBilling" valuePropName="checked" className="!mb-2">
          <Checkbox className="text-base">
            <Label {...L.shippingSameAsBilling} />
          </Checkbox>
        </Form.Item>
        {!sameAsBilling && (
          <Form.Item name="shippingAddress" label={<Label {...L.shippingAddress} optional />}>
            <Input.TextArea rows={2} />
          </Form.Item>
        )}

        <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
          <Form.Item name="areaAvailable" label={<Label {...L.areaAvailable} optional />}>
            <Input placeholder="e.g. 800 sq ft" />
          </Form.Item>
          <Form.Item name="proposedCapacityKw" label={<Label {...L.proposedCapacityKw} />} rules={required(L.proposedCapacityKw)}>
            <InputNumber className="!w-full" min={0} step={0.5} inputMode="decimal" />
          </Form.Item>
        </div>

        <Form.Item name="netMeterRequired" label={<Label {...L.netMeterRequired} optional />}>
          <Choice options={YES_NO_OPTIONS} />
        </Form.Item>

        <Form.Item name="discom" label={<Label {...L.discom} optional />}>
          <Choice options={DISCOM_OPTIONS} />
        </Form.Item>
        {discom === "other" && (
          <Form.Item name="discomOther" label={<Label {...L.discomOther} />} rules={required(L.discomOther)}>
            <Input />
          </Form.Item>
        )}

        <Form.Item name="plantType" label={<Label {...L.plantType} optional />}>
          <Choice options={PLANT_TYPE_OPTIONS} />
        </Form.Item>

        <Form.Item label={<Label {...L.roofPhoto} optional />} validateStatus={photoError ? "error" : undefined} help={photoError}>
          {photo || savedPhotoUrl ? (
            <div className="flex items-center gap-3">
              <a href={preview || savedPhotoUrl} target="_blank" rel="noopener noreferrer">
                <img src={preview || savedPhotoUrl} alt="Roof" className="h-24 w-24 rounded-lg border border-ink-200 object-cover" />
              </a>
              {!readOnly && (
                <Button
                  icon={<DeleteOutlined />}
                  onClick={() => {
                    if (photo) setPhoto(null);
                    else setRemovedPhoto(true);
                  }}
                >
                  Remove / हटाएं
                </Button>
              )}
            </div>
          ) : readOnly ? (
            <span className="text-ink-500">No photo / कोई फोटो नहीं</span>
          ) : (
            <Upload
              accept="image/*"
              capture="environment"
              showUploadList={false}
              beforeUpload={(file) => {
                if (!file.type.startsWith("image/")) {
                  setPhotoError("Only a photo can be added / केवल फोटो");
                } else if (file.size > PHOTO_MAX_BYTES) {
                  setPhotoError("That photo is too large (8 MB at most) / फोटो बहुत बड़ी है");
                } else {
                  setPhoto(file);
                  setPhotoError(null);
                }
                return false;
              }}
            >
              <Button icon={<CameraOutlined />} size="large">
                Add roof photo / छत की फोटो जोड़ें
              </Button>
            </Upload>
          )}
        </Form.Item>

        <Form.Item name="specialInstruction" label={<Label {...L.specialInstruction} optional />}>
          <Input.TextArea rows={3} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

export default SiteSurveyFormModal;

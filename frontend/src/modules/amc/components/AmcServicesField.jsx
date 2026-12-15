import { Checkbox, Form, Input, InputNumber, Select } from "antd";
import { AMC_SERVICES } from "../constants/amcServices.constants";

/**
 * "Services included" on the AMC form (owner, 15 Dec 2026): tick a service,
 * then say how many visits a year and, if it is not the AMC's own staff, who
 * does it. Lives under the form's `services` value as
 * `{ [type]: { included, visitsPerYear, staffId, note } }`; `toServicesPayload`
 * and `toServicesFormValue` convert to and from what the server stores.
 */
function AmcServicesField({ form, staffOptions, error }) {
  const services = Form.useWatch("services", form) || {};

  function handleTick(service, included) {
    const path = ["services", service.type, "visitsPerYear"];
    if (included && form.getFieldValue(path) == null) {
      form.setFieldValue(path, service.usualVisits);
    }
  }

  return (
    <fieldset className="m-0 mb-4 min-w-0 border-0 p-0">
      <legend className="mb-2 p-0 text-sm text-ink-900">Services included</legend>
      <div className="divide-y divide-ink-200 rounded-lg border border-solid border-ink-200">
        {AMC_SERVICES.map((service) => {
          const value = services[service.type];
          return (
            <div key={service.type} className="px-3 py-2" data-testid={`amc-service-${service.type}`}>
              <div className="flex flex-col gap-2 sm:min-h-8 sm:flex-row sm:items-center sm:justify-between">
                <Form.Item name={["services", service.type, "included"]} valuePropName="checked" noStyle>
                  <Checkbox onChange={(event) => handleTick(service, event.target.checked)}>{service.label}</Checkbox>
                </Form.Item>
                {value?.included && (
                  <div className="flex items-center gap-2 pl-6 sm:pl-0">
                    <Form.Item name={["services", service.type, "visitsPerYear"]} noStyle>
                      <InputNumber
                        aria-label={`${service.label}: visits per year`}
                        min={0}
                        max={52}
                        precision={0}
                        style={{ width: 64 }}
                      />
                    </Form.Item>
                    <span className="w-[52px] shrink-0 text-xs text-ink-600">{value.visitsPerYear === 0 ? "on call" : "a year"}</span>
                    <Form.Item name={["services", service.type, "staffId"]} noStyle>
                      <Select
                        aria-label={`${service.label}: staff member`}
                        allowClear
                        showSearch
                        optionFilterProp="label"
                        placeholder="AMC staff"
                        options={staffOptions}
                        className="min-w-0 flex-1 sm:!w-[170px] sm:flex-none"
                      />
                    </Form.Item>
                  </div>
                )}
              </div>
              {service.type === "other" && value?.included && (
                <Form.Item
                  name={["services", "other", "note"]}
                  className="!mb-0 !mt-2 pl-6"
                  rules={[{ required: true, whitespace: true, message: "Please say what this service is" }]}
                >
                  <Input aria-label="Other: what is the service" placeholder="What is the service?" maxLength={120} />
                </Form.Item>
              )}
            </div>
          );
        })}
      </div>
      {error ? (
        <div role="alert" className="mt-1 text-sm text-danger-fg">
          {error}
        </div>
      ) : (
        <div className="mt-1 text-sm text-ink-500">Put 0 visits for a service given only when the customer calls.</div>
      )}
    </fieldset>
  );
}

export function toServicesPayload(services = {}) {
  return AMC_SERVICES.filter(({ type }) => services[type]?.included).map(({ type }) => ({
    type,
    visitsPerYear: services[type].visitsPerYear ?? null,
    staffId: services[type].staffId ?? null,
    note: type === "other" ? (services[type].note || "").trim() : "",
  }));
}

export function toServicesFormValue(servicesIncluded = []) {
  return Object.fromEntries(
    servicesIncluded.map((item) => [
      item.type,
      { included: true, visitsPerYear: item.visitsPerYear, staffId: item.staffId ? String(item.staffId) : undefined, note: item.note },
    ])
  );
}

export default AmcServicesField;

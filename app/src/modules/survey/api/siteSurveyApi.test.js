import apiClient from "../../../api/apiClient";
import { createSiteSurvey, listSiteSurveys, removeSurveyRoofPhoto, updateSiteSurvey } from "./siteSurveyApi";

jest.mock("../../../api/apiClient", () => ({ __esModule: true, default: { post: jest.fn(), patch: jest.fn(), get: jest.fn(), delete: jest.fn() } }));

/** The form parts as a plain object — React Native's FormData (getParts) or the test runner's standard one. */
function partsOf(form) {
  if (typeof form.getParts === "function") {
    return Object.fromEntries(form.getParts().map((part) => [part.fieldName, part.string ?? part]));
  }
  return Object.fromEntries(form.entries());
}

beforeEach(() => {
  jest.clearAllMocks();
  apiClient.post.mockResolvedValue({ data: { data: {} } });
  apiClient.patch.mockResolvedValue({ data: { data: {} } });
});

test("a new survey without a photo is JSON, with the Idempotency-Key", async () => {
  await createSiteSurvey({ leadId: "l1", sanctionedLoadKw: 5 }, { requestKey: "key-1" });
  const [url, body, config] = apiClient.post.mock.calls[0];
  expect(url).toBe("/site-surveys");
  expect(body).toEqual({ leadId: "l1", sanctionedLoadKw: 5 });
  expect(config.headers["Idempotency-Key"]).toBe("key-1");
});

test("with a roof photo it is one multipart request: the fields as text, the photo as roofPhoto", async () => {
  await createSiteSurvey({ customerId: "c1", backupRequired: false, batteryType: null, proposedCapacityKw: 4.5 }, { photoUri: "file:///roof.jpg", requestKey: "key-2" });
  const [, form, config] = apiClient.post.mock.calls[0];
  const parts = partsOf(form);
  expect(parts.customerId).toBe("c1");
  expect(parts.backupRequired).toBe("false");
  expect(parts.batteryType).toBe("");
  expect(parts.proposedCapacityKw).toBe("4.5");
  expect(parts.roofPhoto).toBeTruthy();
  expect(config.headers["Content-Type"]).toBe("multipart/form-data");
  expect(config.headers["Idempotency-Key"]).toBe("key-2");
});

test("change, list and remove the photo use their own paths", async () => {
  await updateSiteSurvey("s1", { mobile: "9810012345" });
  expect(apiClient.patch).toHaveBeenCalledWith("/site-surveys/s1", { mobile: "9810012345" }, {});
  await listSiteSurveys({ customerId: "c1" });
  expect(apiClient.get).toHaveBeenCalledWith("/site-surveys", { params: { customerId: "c1" } });
  await removeSurveyRoofPhoto("s1");
  expect(apiClient.delete).toHaveBeenCalledWith("/site-surveys/s1/roof-photo");
});

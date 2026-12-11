import Config from "react-native-config";

/**
 * "Open in CRM" for money work that does not fit a phone (2026-12-11, app
 * parity B4): a new project or a project's edit form (GST split, people,
 * due date), and running or approving payroll. The same web address the
 * admin's Home uses for the live map (HomeScreen#webLiveMapUrl); null when
 * the build has no WEB_APP_URL, and then the button is not shown.
 */
export function crmUrl(path) {
  if (!Config.WEB_APP_URL) return null;
  return `${Config.WEB_APP_URL.replace(/\/+$/, "")}/${String(path).replace(/^\/+/, "")}`;
}

/** The web's own pages for this module. */
export const CRM_PAGES = {
  projects: "projects",
  project: (projectId) => `projects/${projectId}`,
  payroll: "payroll",
};

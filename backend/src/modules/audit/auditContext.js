import { AsyncLocalStorage } from "node:async_hooks";

/**
 * The request's IP and user agent, available to the audit writer without
 * threading `req` through every service (14 Dec 2026). Optional context:
 * outside a request (a script, a cron job) it is simply empty.
 */
const storage = new AsyncLocalStorage();

export function auditContextMiddleware(req, res, next) {
  const userAgent = req.get("user-agent");
  storage.run(
    {
      ip: req.ip || null,
      userAgent: userAgent ? String(userAgent).slice(0, 300) : null,
    },
    next
  );
}

export function getAuditContext() {
  return storage.getStore() || {};
}

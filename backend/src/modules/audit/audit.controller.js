import asyncWrapper from "../../utils/asyncWrapper.js";
import ApiResponse from "../../utils/ApiResponse.js";
import { listAuditLog } from "./audit.service.js";

export const list = asyncWrapper(async (req, res) => {
  const { entityType, action, actorId, entityId, from, to, page, limit } = req.query;
  const result = await listAuditLog({ entityType, action, actorId, entityId, from, to, page, limit });

  res.status(200).json(new ApiResponse(200, result, "Audit log fetched successfully"));
});

import mongoose from "mongoose";

/**
 * AMC settings (owner, 2026-12-11) — one document for the whole company, the
 * same shape as attendanceSettings.model.js. Today it holds one switch:
 * create the AMC cleaning visits automatically. OFF until an admin turns it
 * on; with no document at all it reads as off.
 */
const amcSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: "company", unique: true },
    autoScheduleCleaning: { type: Boolean, default: false },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

const AmcSettings = mongoose.model("AmcSettings", amcSettingsSchema);

export async function getAmcSettings() {
  const stored = await AmcSettings.findOne({ key: "company" }).lean();
  return {
    autoScheduleCleaning: Boolean(stored?.autoScheduleCleaning),
    updatedBy: stored?.updatedBy ?? null,
    updatedAt: stored?.updatedAt ?? null,
  };
}

export async function saveAmcSettings({ autoScheduleCleaning }, userId) {
  await AmcSettings.findOneAndUpdate(
    { key: "company" },
    { $set: { autoScheduleCleaning: Boolean(autoScheduleCleaning), updatedBy: userId } },
    { upsert: true, setDefaultsOnInsert: true }
  );
  return getAmcSettings();
}

export default AmcSettings;

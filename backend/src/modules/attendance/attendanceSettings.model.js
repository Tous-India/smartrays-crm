import mongoose from "mongoose";

/**
 * Attendance settings (owner, 2026-12-11) — one document for the whole
 * company. Today it holds the OFFICE location: OFFICE staff who check in
 * outside this fence are flagged (never blocked). Until the admin sets it,
 * no office check runs at all.
 */
const attendanceSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: "company", unique: true },
    office: {
      type: new mongoose.Schema(
        {
          lat: { type: Number, required: true, min: -90, max: 90 },
          lng: { type: Number, required: true, min: -180, max: 180 },
          radiusMeters: { type: Number, required: true, min: 25, max: 5000 },
          label: { type: String, trim: true, default: "" },
        },
        { _id: false }
      ),
      default: null,
    },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

const AttendanceSettings = mongoose.model("AttendanceSettings", attendanceSettingsSchema);

export async function getAttendanceSettings() {
  return (await AttendanceSettings.findOne({ key: "company" }).lean()) || { key: "company", office: null };
}

export default AttendanceSettings;

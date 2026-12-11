import mongoose from "mongoose";

/**
 * One comp-off (a paid day off) earned by working on a Sunday (owner,
 * 2026-12-11). Credited only when the admin approves that Sunday's attendance;
 * spent by an approved leave of type comp_off. Comp-offs lapse on 31 March:
 * a credit counts only inside the April–March year of the Sunday it was
 * earned on, so nothing has to be wiped at year end — an old credit simply
 * stops counting and stays stored.
 */
const compOffSchema = new mongoose.Schema(
  {
    employeeId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    workedDate: { type: Date, required: true },
    attendanceId: { type: mongoose.Schema.Types.ObjectId, ref: "Attendance", required: true, unique: true },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    usedByLeaveId: { type: mongoose.Schema.Types.ObjectId, ref: "Leave", default: null },
  },
  { timestamps: true }
);

const CompOff = mongoose.model("CompOff", compOffSchema);

export default CompOff;

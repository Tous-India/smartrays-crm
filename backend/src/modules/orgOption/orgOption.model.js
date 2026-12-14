import mongoose from "mongoose";

/**
 * Designations and departments the ADMIN added (owner, 2026-12-14). The
 * built-ins are in orgOption.constants.js and are never stored here.
 *
 * `autoCreate`/`autoIndex` are off on purpose: deploying this code must not
 * create a collection or an index in the live database. The collection comes
 * into existence with the admin's first "Add designation" / "Add department",
 * and uniqueness is checked by the service (case-insensitive) before saving.
 */
const orgOptionSchema = new mongoose.Schema(
  {
    kind: {
      type: String,
      enum: ["designation", "department"],
      required: true,
    },
    // Stored on the user: the label itself for a designation, a lowercase
    // slug ("human_resources") for a department, like the built-in values.
    value: {
      type: String,
      required: true,
      trim: true,
    },
    label: {
      type: String,
      required: true,
      trim: true,
    },
    // Designations only — the role the user form pre-fills. Optional.
    suggestedRole: {
      type: String,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
    autoCreate: false,
    autoIndex: false,
  }
);

const OrgOption = mongoose.model("OrgOption", orgOptionSchema);

export default OrgOption;

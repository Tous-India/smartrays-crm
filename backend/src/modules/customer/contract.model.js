import mongoose from "mongoose";
import softDeletePlugin from "../../utils/softDelete.plugin.js";

// yearly contracts have no automation defined yet (§7.2/leads-customer-functional-spec.md
// only describe monthly→recurring-project and onetime→onetime-project automations) — see
// customer.service.js#applyContractAutomation.
const CONTRACT_TYPES = ["monthly", "onetime", "yearly"];
const PLANT_TYPES = ["residential", "commercial", "industrial", "other"];

const contractSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
    },
    type: {
      type: String,
      enum: CONTRACT_TYPES,
      required: true,
    },
    amount: {
      type: Number,
      min: 0,
      default: null,
    },
    // Optional free text, shown as "Note" since 15 Dec 2026. It was the
    // form's "Label" before that, so older contracts still show theirs.
    label: {
      type: String,
      trim: true,
    },
    // What kind of solar plant the contract is for (owner, 15 Dec 2026).
    // Optional: contracts saved before it have none and are never back-filled.
    plantType: {
      type: String,
      enum: [...PLANT_TYPES, null],
      default: undefined,
    },
    renewalDate: {
      type: Date,
      default: null,
    },
    termYears: {
      type: Number,
      min: 0,
      default: null,
    },
    // Yearly-contract-only (frontend/src/modules/customer/components/
    // ContractFormModal.jsx): when the contract started, so `renewalDate`
    // (the expiry) can be auto-calculated as startDate + termYears and the
    // admin still has a real record of the term's start, not just its end.
    // Optional on every other contract type, same as termYears already was.
    startDate: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Never removed, only hidden (owner, 15 Dec 2026): see softDelete.plugin.js.
contractSchema.plugin(softDeletePlugin);

const Contract = mongoose.model("Contract", contractSchema);

export default Contract;
export { CONTRACT_TYPES, PLANT_TYPES };

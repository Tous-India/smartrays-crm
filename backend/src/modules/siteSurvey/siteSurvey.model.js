import mongoose from "mongoose";

/**
 * Site survey (11 Dec 2026, owner's brief part 5): the form field staff fill
 * after a visit, saved ON a lead or a customer — exactly one of the two — and
 * optionally tied to the visit it came from. Its own collection: a survey is
 * never written into the lead or customer document.
 *
 * Stored values are plain words (on_grid, lead_acid, uhbvn ...); the labels
 * people read, in Hindi and English, live in the web/app constants.
 */
export const SYSTEM_TYPES = ["on_grid", "off_grid", "hybrid"];
export const BATTERY_TYPES = ["lead_acid", "lithium"];
export const DISCOMS = ["uhbvn", "dhbvn", "other"];
export const PLANT_TYPES = ["domestic", "commercial", "industrial"];

const siteSurveySchema = new mongoose.Schema(
  {
    leadId: { type: mongoose.Schema.Types.ObjectId, ref: "Lead" },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: "Customer" },
    visitId: { type: mongoose.Schema.Types.ObjectId, ref: "Visit" },

    surveyDate: { type: Date, required: true },
    // kW, as on the electricity bill.
    sanctionedLoadKw: { type: Number, required: true, min: 0 },

    systemType: { type: String, enum: SYSTEM_TYPES, required: true },
    // Hybrid only — cleared by the service for On-grid / Off-grid.
    backupRequired: { type: Boolean },
    batteryType: { type: String, enum: BATTERY_TYPES },
    criticalLoad: { type: String, trim: true },

    customerName: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true },
    mobile: { type: String, trim: true, required: true },
    mobile2: { type: String, trim: true },

    billingAddress: { type: String, trim: true, required: true },
    shippingSameAsBilling: { type: Boolean, default: false },
    shippingAddress: { type: String, trim: true },

    // Free text ("800 sq ft", "2 roofs, 40 x 20 ft") — field staff write it as they see it.
    areaAvailable: { type: String, trim: true },
    proposedCapacityKw: { type: Number, required: true, min: 0 },
    netMeterRequired: { type: Boolean },

    discom: { type: String, enum: DISCOMS },
    discomOther: { type: String, trim: true },

    plantType: { type: String, enum: PLANT_TYPES },

    roofPhoto: {
      type: new mongoose.Schema(
        {
          publicId: { type: String, required: true },
          uploadedAt: { type: Date, default: Date.now },
        },
        { _id: false }
      ),
      default: undefined,
    },

    specialInstruction: { type: String, trim: true },

    createdById: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    updatedById: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

siteSurveySchema.index({ leadId: 1, surveyDate: -1 });
siteSurveySchema.index({ customerId: 1, surveyDate: -1 });

const SiteSurvey = mongoose.model("SiteSurvey", siteSurveySchema);

export default SiteSurvey;

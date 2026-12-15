import mongoose from "mongoose";
import softDeletePlugin from "../../utils/softDelete.plugin.js";

const contactSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: null,
    },
    phone: {
      type: String,
      trim: true,
    },
    designation: {
      type: String,
      trim: true,
    },
    isPrimary: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Never removed, only hidden (owner, 15 Dec 2026): see softDelete.plugin.js.
contactSchema.plugin(softDeletePlugin);

const Contact = mongoose.model("Contact", contactSchema);

export default Contact;

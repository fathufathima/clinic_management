import mongoose from "mongoose";

const appointmentSchema = new mongoose.Schema(
  {
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    startAt: { type: Date, required: true },
    endAt: { type: Date, required: true },
    status: { type: String, enum: ["available", "booked"], default: "available", required: true }
  },
  { timestamps: true }
);

appointmentSchema.index({ doctor: 1, startAt: 1 }, { unique: true });

export default mongoose.model("Appointment", appointmentSchema);

import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phoneNumber: {
      type: String,
      trim: true,
      required: function () { return this.role !== "doctor"; },
      unique: true,
      sparse: true
    },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ["doctor", "receptionist", "patient"], required: true },
    specialty: {
      type: String,
      trim: true,
      maxlength: 100,
      required: function () { return this.role === "doctor"; }
    },
    mustChangePassword: { type: Boolean, default: false },
    tokenVersion: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.model("User", userSchema);

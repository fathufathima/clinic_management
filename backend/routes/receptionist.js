import { randomBytes } from "node:crypto";
import { Router } from "express";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";

const router = Router();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post("/doctors", authenticate, authorizeRoles("receptionist"), async (req, res, next) => {
  const body = req.body || {};
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const specialty = typeof body.specialty === "string" ? body.specialty.trim() : "";
  if (!name || name.length > 100 || !emailPattern.test(email) || email.length > 254
    || !specialty || specialty.length > 100) {
    return res.status(400).json({
      code: "invalid_input",
      message: "Enter a valid doctor name, email, and specialty."
    });
  }

  const temporaryPassword = randomBytes(24).toString("base64url");
  try {
    const passwordHash = await bcrypt.hash(temporaryPassword, 12);
    const doctor = await User.create({
      name,
      email,
      specialty,
      passwordHash,
      role: "doctor",
      mustChangePassword: true
    });
    return res.status(201).json({
      doctor: { id: doctor.id, name: doctor.name, email: doctor.email, specialty: doctor.specialty },
      temporaryPassword,
      message: "Share this temporary password with the doctor. It will not be shown again."
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ code: "duplicate_email", message: "An account with this email already exists." });
    }
    return next(error);
  }
});

export default router;

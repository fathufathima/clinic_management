import { Router } from "express";
import mongoose from "mongoose";
import Appointment from "../models/Appointment.js";
import User from "../models/User.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";

const router = Router();
const slotDurationMinutes = 30;
const maximumRangeMilliseconds = 90 * 24 * 60 * 60 * 1000;

function parseDateRange(query) {
  const from = query.from ? new Date(query.from) : new Date();
  const to = query.to ? new Date(query.to) : new Date(from.getTime() + maximumRangeMilliseconds);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())
    || to <= from || to.getTime() - from.getTime() > maximumRangeMilliseconds) {
    return null;
  }
  return { from, to };
}

function serializeSlot(slot) {
  return {
    id: slot._id?.toString() || slot.id,
    startAt: slot.startAt,
    endAt: slot.endAt,
    status: slot.status
  };
}

router.get("/", authenticate, authorizeRoles("patient", "receptionist"), async (req, res, next) => {
  try {
    const filter = { role: "doctor", mustChangePassword: { $ne: true } };
    if (typeof req.query.specialty === "string" && req.query.specialty.trim()) {
      filter.specialty = new RegExp(`^${req.query.specialty.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");
    }
    const doctors = await User.find(filter).select("name specialty").sort({ name: 1 }).lean();
    return res.json({
      doctors: doctors.map((doctor) => ({
        id: doctor._id.toString(),
        name: doctor.name,
        specialty: doctor.specialty
      }))
    });
  } catch (error) {
    return next(error);
  }
});

router.get("/me/availability", authenticate, authorizeRoles("doctor"), async (req, res, next) => {
  const range = parseDateRange(req.query);
  if (!range) {
    return res.status(400).json({ code: "invalid_date_range", message: "Choose a valid date range of up to 90 days." });
  }
  try {
    const slots = await Appointment.find({
      doctor: req.user.id,
      startAt: { $gte: range.from, $lt: range.to }
    }).sort({ startAt: 1 }).lean();
    return res.json({ slots: slots.map(serializeSlot) });
  } catch (error) {
    return next(error);
  }
});

router.post("/me/availability", authenticate, authorizeRoles("doctor"), async (req, res, next) => {
  const startAt = typeof req.body?.startAt === "string" ? new Date(req.body.startAt) : null;
  if (!startAt || Number.isNaN(startAt.getTime()) || startAt <= new Date()) {
    return res.status(400).json({ code: "invalid_start_time", message: "Choose a future start time." });
  }

  try {
    const endAt = new Date(startAt.getTime() + slotDurationMinutes * 60 * 1000);
    const overlappingSlot = await Appointment.exists({
      doctor: req.user.id,
      startAt: { $lt: endAt },
      endAt: { $gt: startAt }
    });
    if (overlappingSlot) {
      return res.status(409).json({
        code: "availability_overlaps",
        message: "This time overlaps an existing availability slot or appointment."
      });
    }
    const slot = await Appointment.create({
      doctor: req.user.id,
      startAt,
      endAt,
      status: "available"
    });
    return res.status(201).json({ slot: serializeSlot(slot) });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ code: "slot_already_exists", message: "You already have a slot at that time." });
    }
    return next(error);
  }
});

router.delete("/me/availability/:slotId", authenticate, authorizeRoles("doctor"), async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.slotId)) {
    return res.status(404).json({ code: "slot_not_found", message: "That availability slot was not found." });
  }
  try {
    const slot = await Appointment.findOneAndDelete({
      _id: req.params.slotId,
      doctor: req.user.id,
      status: "available"
    });
    if (slot) return res.json({ message: "Availability removed." });

    const existing = await Appointment.exists({ _id: req.params.slotId, doctor: req.user.id });
    if (existing) {
      return res.status(409).json({ code: "slot_already_booked", message: "A booked appointment cannot be removed." });
    }
    return res.status(404).json({ code: "slot_not_found", message: "That availability slot was not found." });
  } catch (error) {
    return next(error);
  }
});

router.get("/:doctorId/availability", authenticate, authorizeRoles("patient", "receptionist"), async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.doctorId)) {
    return res.status(404).json({ code: "doctor_not_found", message: "That doctor was not found." });
  }
  const range = parseDateRange(req.query);
  if (!range) {
    return res.status(400).json({ code: "invalid_date_range", message: "Choose a valid date range of up to 90 days." });
  }

  try {
    const doctor = await User.findOne({
      _id: req.params.doctorId,
      role: "doctor",
      mustChangePassword: { $ne: true }
    }).select("_id");
    if (!doctor) {
      return res.status(404).json({ code: "doctor_not_found", message: "That doctor was not found." });
    }
    const slots = await Appointment.find({
      doctor: doctor.id,
      status: "available",
      startAt: { $gte: range.from, $lt: range.to }
    }).sort({ startAt: 1 }).lean();
    return res.json({ slots: slots.map(serializeSlot) });
  } catch (error) {
    return next(error);
  }
});

export default router;

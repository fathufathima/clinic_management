import { Router } from "express";
import mongoose from "mongoose";
import Appointment from "../models/Appointment.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";

const router = Router();

router.get("/", authenticate, authorizeRoles("patient", "doctor"), async (req, res, next) => {
  try {
    const filter = req.user.role === "patient"
      ? { patient: req.user.id, status: "booked", startAt: { $gte: new Date() } }
      : { doctor: req.user.id, status: "booked", startAt: { $gte: new Date() } };
    const appointments = await Appointment.find(filter)
      .populate("doctor", "name specialty")
      .populate("patient", "name")
      .sort({ startAt: 1 })
      .lean();
    return res.json({ appointments });
  } catch (error) {
    return next(error);
  }
});

router.post("/:slotId", authenticate, authorizeRoles("patient"), async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.slotId)) {
    return res.status(404).json({ code: "slot_not_found", message: "That availability slot was not found." });
  }
  try {
    const appointment = await Appointment.findOneAndUpdate(
      { _id: req.params.slotId, status: "available", startAt: { $gt: new Date() } },
      { $set: { patient: req.user.id, status: "booked" } },
      { new: true, runValidators: true }
    ).populate("doctor", "name specialty");
    if (!appointment) {
      return res.status(409).json({
        code: "slot_unavailable",
        message: "That appointment time is no longer available. Choose another slot."
      });
    }
    return res.status(201).json({ appointment });
  } catch (error) {
    return next(error);
  }
});

export default router;

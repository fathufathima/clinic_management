import { Router } from "express";
import { authenticate, authorizeRoles } from "../middleware/auth.js";

const router = Router();
const portalContent = {
  doctor: {
    heading: "Your clinical day, at a glance",
    description: "Review your care team workspace and stay close to the patients who need you.",
    metrics: [
      { label: "Today's appointments", value: "Ready when you are", icon: "calendar" },
      { label: "Patient care", value: "Connected", icon: "users" },
      { label: "Clinical workspace", value: "Secure", icon: "clipboard" }
    ]
  },
  receptionist: {
    heading: "A smoother front desk starts here",
    description: "Welcome patients, keep the day moving, and make every visit feel a little easier.",
    metrics: [
      { label: "Check-in desk", value: "Ready", icon: "clipboard" },
      { label: "Care coordination", value: "Connected", icon: "users" },
      { label: "Today's schedule", value: "In view", icon: "calendar" }
    ]
  },
  patient: {
    heading: "Your care, all in one place",
    description: "A calmer way to stay connected with your care team and your health journey.",
    metrics: [
      { label: "Your care team", value: "Here for you", icon: "users" },
      { label: "Health records", value: "Private & secure", icon: "clipboard" },
      { label: "Next steps", value: "All in view", icon: "calendar" }
    ]
  }
};

router.get("/:role", authenticate, (req, res, next) => {
  const { role } = req.params;
  if (!portalContent[role]) {
    return res.status(404).json({ code: "not_found", message: "This care portal was not found." });
  }
  return next();
}, (req, res, next) => {
  authorizeRoles(req.params.role)(req, res, next);
}, (req, res) => {
  res.json({ user: { id: req.user.id, name: req.user.name, role: req.user.role }, ...portalContent[req.params.role] });
});

export default router;

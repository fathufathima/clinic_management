import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { authenticate } from "../middleware/auth.js";
import { isMsg91Failure, requestMsg91Widget } from "../services/msg91.js";

const router = Router();
const allowedRoles = new Set(["receptionist", "patient"]);
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^\+[1-9]\d{7,14}$/;
const otpCookieName = "carehub_signup_otp";
const otpLifetimeMs = 10 * 60 * 1000;
const sendCooldownMs = 60 * 1000;
const sendCooldowns = new Map();
const publicUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  phoneNumber: user.phoneNumber,
  role: user.role,
  specialty: user.specialty,
  mustChangePassword: Boolean(user.mustChangePassword)
});

function otpCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: otpLifetimeMs,
    path: "/api/auth"
  };
}

function readOtpToken(token, purpose) {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    return payload.purpose === purpose ? payload : null;
  } catch {
    return null;
  }
}

function createToken(user) {
  return jwt.sign(
    { role: user.role, tokenVersion: user.tokenVersion },
    process.env.JWT_SECRET,
    { subject: user.id, expiresIn: process.env.JWT_EXPIRES_IN || "1h" }
  );
}

function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 1000,
    path: "/"
  };
}

router.post("/send-otp", async (req, res, next) => {
  const phoneNumber = typeof req.body?.phoneNumber === "string" ? req.body.phoneNumber.trim() : "";
  const widgetId = typeof req.body?.widgetId === "string" ? req.body.widgetId.trim() : "";
  if (!phonePattern.test(phoneNumber) || !widgetId || widgetId.length > 200) {
    return res.status(400).json({
      code: "invalid_otp_request",
      message: "Enter a valid phone number in international format."
    });
  }
  if (!process.env.MSG_91_AUTH_KEY) {
    return res.status(503).json({
      code: "otp_not_configured",
      message: "Phone verification is not configured on this server."
    });
  }

  const now = Date.now();
  for (const [number, expiry] of sendCooldowns) {
    if (expiry <= now) sendCooldowns.delete(number);
  }
  const cooldownExpiry = sendCooldowns.get(phoneNumber);
  if (cooldownExpiry && cooldownExpiry > now) {
    return res.status(429).json({
      code: "otp_rate_limited",
      message: "Wait a minute before requesting another code."
    });
  }
  sendCooldowns.set(phoneNumber, now + sendCooldownMs);

  let result;
  try {
    result = await requestMsg91Widget("sendOtp", {
      widgetId,
      identifier: phoneNumber.slice(1)
    });
  } catch (error) {
    sendCooldowns.delete(phoneNumber);
    return next(error);
  }

  const body = result.data;
  const reqId = body?.reqId || body?.requestId || body?.data?.reqId || body?.data?.requestId
    || (body?.type === "success" ? body.message : undefined);
  if (isMsg91Failure(result) || typeof reqId !== "string" || !reqId) {
    sendCooldowns.delete(phoneNumber);
    return res.status(502).json({
      code: "otp_send_failed",
      message: "MSG91 could not send a verification code. Check the widget configuration and try again."
    });
  }

  const token = jwt.sign(
    { purpose: "signup-otp-challenge", phoneNumber, widgetId, reqId },
    process.env.JWT_SECRET,
    { expiresIn: "10m" }
  );
  res.cookie(otpCookieName, token, otpCookieOptions());
  return res.json({ message: "A 4-digit verification code was sent to your phone." });
});

router.post("/verify-otp", async (req, res, next) => {
  const otp = typeof req.body?.otp === "string" ? req.body.otp.trim() : "";
  if (!/^\d{4}$/.test(otp)) {
    return res.status(400).json({
      code: "invalid_otp",
      message: "Enter the 4-digit code."
    });
  }
  if (!process.env.MSG_91_AUTH_KEY) {
    return res.status(503).json({
      code: "otp_not_configured",
      message: "Phone verification is not configured on this server."
    });
  }
  const challenge = readOtpToken(req.cookies?.[otpCookieName], "signup-otp-challenge");
  if (!challenge || !phonePattern.test(challenge.phoneNumber)
    || typeof challenge.reqId !== "string" || typeof challenge.widgetId !== "string") {
    res.clearCookie(otpCookieName, otpCookieOptions());
    return res.status(401).json({
      code: "otp_challenge_expired",
      message: "Request a new verification code and try again."
    });
  }

  let result;
  try {
    result = await requestMsg91Widget("verifyOtp", {
      widgetId: challenge.widgetId,
      reqId: challenge.reqId,
      otp
    });
  } catch (error) {
    return next(error);
  }
  if (isMsg91Failure(result)) {
    return res.status(result.ok ? 400 : 502).json({
      code: result.ok ? "invalid_otp" : "otp_verification_failed",
      message: result.ok ? "That code is invalid or expired." : "MSG91 could not verify the code. Try again."
    });
  }

  const token = jwt.sign(
    { purpose: "signup-otp-verified", phoneNumber: challenge.phoneNumber },
    process.env.JWT_SECRET,
    { expiresIn: "10m" }
  );
  res.cookie(otpCookieName, token, otpCookieOptions());
  return res.json({
    phoneNumber: challenge.phoneNumber,
    message: "Phone number verified."
  });
});

router.post("/register", async (req, res, next) => {
  try {
    const body = req.body || {};
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const role = body.role;
    const phoneNumber = typeof body.phoneNumber === "string" ? body.phoneNumber.trim() : "";

    if (role === "doctor") {
      return res.status(403).json({
        code: "doctor_provisioned_by_receptionist",
        message: "Doctor accounts are created by a receptionist."
      });
    }
    if (!name || name.length > 100 || email.length > 254 || !emailPattern.test(email)
      || !phonePattern.test(phoneNumber) || password.length < 8
      || Buffer.byteLength(password, "utf8") > 72 || !allowedRoles.has(role)) {
      return res.status(400).json({
        code: "invalid_input",
        message: "Enter a valid name, email, phone number, role, and password of 8 to 72 bytes."
      });
    }

    const otpSession = readOtpToken(req.cookies?.[otpCookieName], "signup-otp-verified");
    if (!otpSession || otpSession.phoneNumber !== phoneNumber) {
      return res.status(403).json({
        code: "phone_verification_required",
        message: "Verify this phone number before creating your account."
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({ name, email, phoneNumber, passwordHash, role });
    res.clearCookie(otpCookieName, otpCookieOptions());
    return res.status(201).json({
      user: publicUser(user),
      message: "Your account is ready. Sign in to continue."
    });
  } catch (error) {
    if (error.code === 11000) {
      if (error.keyPattern?.phoneNumber) {
        return res.status(409).json({ code: "phone_number_in_use", message: "This phone number is already linked to an account." });
      }
      return res.status(409).json({ code: "duplicate_email", message: "An account with this email already exists." });
    }
    next(error);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const body = req.body || {};
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const requestedRole = body.role;
    const user = await User.findOne({ email }).select("+passwordHash");
    const validPassword = user && await bcrypt.compare(password, user.passwordHash);

    if (!validPassword) {
      return res.status(401).json({ code: "invalid_credentials", message: "The email or password is incorrect." });
    }
    if (requestedRole !== user.role) {
      return res.status(403).json({ code: "wrong_portal", message: `This account belongs to the ${user.role} portal.` });
    }
    res.cookie("carehub_session", createToken(user), sessionCookieOptions());
    return res.json({ user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

router.get("/me", authenticate, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

router.post("/change-password", authenticate, async (req, res, next) => {
  try {
    if (!req.user.mustChangePassword) {
      return res.status(403).json({
        code: "password_change_not_required",
        message: "A password change is not required for this account."
      });
    }
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    if (password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
      return res.status(400).json({
        code: "invalid_password",
        message: "Choose a password between 8 and 72 bytes."
      });
    }

    req.user.passwordHash = await bcrypt.hash(password, 12);
    req.user.mustChangePassword = false;
    req.user.tokenVersion += 1;
    await req.user.save({ validateBeforeSave: false });
    res.cookie("carehub_session", createToken(req.user), sessionCookieOptions());
    return res.json({ user: publicUser(req.user) });
  } catch (error) {
    return next(error);
  }
});

router.post("/logout", authenticate, async (req, res, next) => {
  try {
    req.user.tokenVersion += 1;
    await req.user.save({ validateBeforeSave: false });
    res.clearCookie("carehub_session", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/" });
    res.json({ message: "You have been signed out." });
  } catch (error) {
    next(error);
  }
});

export default router;

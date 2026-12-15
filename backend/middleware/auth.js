import jwt from "jsonwebtoken";
import User from "../models/User.js";

export async function authenticate(req, res, next) {
  const token = req.cookies?.carehub_session || req.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) {
    return res.status(401).json({ code: "unauthorized", message: "Sign in to continue." });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.sub);
    if (!user || payload.tokenVersion !== user.tokenVersion) {
      return res.status(401).json({ code: "unauthorized", message: "Your session is no longer valid." });
    }

    req.user = user;
    next();
  } catch (error) {
    const expired = error.name === "TokenExpiredError";
    if (expired || error.name === "JsonWebTokenError" || error.name === "NotBeforeError") {
      return res.status(401).json({
        code: expired ? "token_expired" : "unauthorized",
        message: expired ? "Your session has expired. Please sign in again." : "Your session is invalid."
      });
    }
    next(error);
  }
}

export function authorizeRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ code: "forbidden", message: "You do not have access to this resource." });
    }
    if (req.user.mustChangePassword) {
      return res.status(403).json({
        code: "password_change_required",
        message: "Change your temporary password before continuing."
      });
    }
    next();
  };
}

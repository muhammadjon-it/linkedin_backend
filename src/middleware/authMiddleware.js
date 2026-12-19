// Imports
import jwt from "jsonwebtoken";

// Middleware
export default function authMiddleware(req, res, next) {
  const authorization = req.get("Authorization") || "";
  const match = authorization.match(/^Bearer\s+(\S+)$/i);

  if (!match) {
    return res.status(401).json({ message: "Bearer token is required" });
  }

  // Verification
  let data;

  try {
    data = jwt.verify(match[1], process.env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    return res.status(401).json({ message: "Invalid or expired token" });
  }

  if (!data || typeof data.sub !== "string" || !data.sub || !Number.isFinite(data.exp)) {
    return res.status(401).json({ message: "Invalid token" });
  }

  req.userId = data.sub;
  return next();
}

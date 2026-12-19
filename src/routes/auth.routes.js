// Imports
import { Router } from "express";
import { register, login, getCurrentUser } from "../controllers/auth.controller.js";
import authMiddleware from "../middleware/authMiddleware.js";
import authRateLimit from "../middleware/authRateLimit.js";

// Routes
const router = Router();

router.post("/register", authRateLimit(10), register);
router.post("/login", authRateLimit(20), login);
router.get("/me", authMiddleware, getCurrentUser);

export default router;

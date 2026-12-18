// Imports
import { Router } from "express";
import { register, login, getCurrentUser } from "../controllers/auth.controller.js";
import authMiddleware from "../middleware/authMiddleware.js";

// Routes
const router = Router();

router.post("/register", register);
router.post("/login", login);
router.get("/me", authMiddleware, getCurrentUser);

export default router;

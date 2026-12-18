// Imports
import { Router } from "express";
import { applyForJob, getJob, getJobs } from "../controllers/jobs.controller.js";
import authMiddleware from "../middleware/authMiddleware.js";

// Routes
const router = Router();

router.use(authMiddleware);
router.get("/", getJobs);
router.get("/:id", getJob);
router.post("/:id/apply", applyForJob);

export default router;

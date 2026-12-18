// Imports
import { Router } from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import {
  getNotifications,
  markAllAsRead,
} from "../controllers/notifications.controller.js";

const router = Router();

// All notification routes need JWT token
router.use(authMiddleware);

// Notifications
router.get("/", getNotifications);
router.put("/read-all", markAllAsRead);

export default router;
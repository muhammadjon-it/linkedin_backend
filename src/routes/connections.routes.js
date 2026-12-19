// Imports
import { Router } from "express";
import {
  acceptRequest,
  declineRequest,
  getConnectionStatus,
  getConnections,
  getRequests,
  removeConnection,
  sendRequest,
} from "../controllers/connections.controller.js";
import authMiddleware from "../middleware/authMiddleware.js";

// Routes
const router = Router();

router.use(authMiddleware);
router.get("/", getConnections);
router.get("/requests", getRequests);
router.get("/status/:userId", getConnectionStatus);
router.post("/:userId", sendRequest);
router.put("/:id/accept", acceptRequest);
router.put("/:id/decline", declineRequest);
router.delete("/:id", removeConnection);

export default router;

// Imports
import { Router } from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import {
  getConversations,
  getMessages,
  sendMessage,
} from "../controllers/messages.controller.js";

const router = Router();

// All messaging routes need JWT token
router.use(authMiddleware);

// Conversations
router.get("/", getConversations);

// Messages of one chat
router.get("/:userId/messages", getMessages);
router.post("/:userId/messages", sendMessage);

export default router;
import { Router } from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import { clearHistory, getHistory, removeHistoryItem, saveHistoryItem } from "../controllers/searchHistory.controller.js";

const router = Router();

router.use(authMiddleware);
router.route("/history").get(getHistory).post(saveHistoryItem).delete(clearHistory);
router.delete("/history/:id", removeHistoryItem);

export default router;

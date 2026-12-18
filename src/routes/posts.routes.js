// Imports
import { Router } from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import {
  getPosts,
  createPost,
  updatePost,
  deletePost,
  toggleLike,
  getComments,
  addComment,
} from "../controllers/posts.controller.js";

const router = Router();

// All posts routes need JWT token
router.use(authMiddleware);

// Posts
router.get("/", getPosts);
router.post("/", createPost);
router.put("/:id", updatePost);
router.delete("/:id", deletePost);

// Like
router.post("/:id/like", toggleLike);

// Comments
router.get("/:id/comments", getComments);
router.post("/:id/comments", addComment);

export default router;
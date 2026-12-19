// Imports
import { Router } from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import parsePostMedia from "../middleware/postMediaUpload.js";
import {
  getPosts,
  createPost,
  updatePost,
  deletePost,
  toggleLike,
  getComments,
  addComment,
  checkUploadAccess,
  getSavedPosts,
  savePost,
  unsavePost,
  repostPost,
  undoRepost,
} from "../controllers/posts.controller.js";

const router = Router();

// All posts routes need JWT token
router.use(authMiddleware);

// Posts
router.get("/", getPosts);
router.get("/saved", getSavedPosts);
router.post("/", checkUploadAccess, parsePostMedia, createPost);
router.put("/:id", checkUploadAccess, parsePostMedia, updatePost);
router.delete("/:id", deletePost);

// Repost and save
router.post("/:id/repost", repostPost);
router.delete("/:id/repost", undoRepost);
router.put("/:id/save", savePost);
router.delete("/:id/save", unsavePost);

// Like
router.post("/:id/like", toggleLike);

// Comments
router.get("/:id/comments", getComments);
router.post("/:id/comments", addComment);

export default router;

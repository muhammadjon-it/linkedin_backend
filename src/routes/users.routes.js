// Imports
import { Router } from "express";
import {
  addEducation, addExperience, addSkill, deleteEducation, deleteExperience,
  deleteSkill, getProfile, getSuggestions, searchUsers, updateExperience, updateProfile,
} from "../controllers/users.controller.js";
import authMiddleware from "../middleware/authMiddleware.js";
import parseProfilePhotos from "../middleware/profilePhotoUpload.js";

const router = Router();

// Routes
router.use(authMiddleware);
router.put("/me", parseProfilePhotos, updateProfile);
router.post("/me/experience", addExperience);
router.put("/me/experience/:expId", updateExperience);
router.delete("/me/experience/:expId", deleteExperience);
router.post("/me/education", addEducation);
router.delete("/me/education/:eduId", deleteEducation);
router.post("/me/skills", addSkill);
router.delete("/me/skills", deleteSkill);
router.get("/search", searchUsers);
router.get("/suggestions", getSuggestions);
router.get("/:id", getProfile);

export default router;

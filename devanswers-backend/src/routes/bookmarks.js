import express from "express";
import {
  getBookmarkedQuestions,
  getBookmarkedIds,
} from "../controllers/bookmarkController.js";
import authenticate from "../middleware/authHandler.js";

const router = express.Router();

// Protected routes - authentication required
// /ids declared before any param route to avoid shadowing
router.get("/ids", authenticate, getBookmarkedIds);
router.get("/", authenticate, getBookmarkedQuestions);

export default router;

import express from "express";
import { protect, adminOnly } from "../middlewares/authMiddleware.js";
import {
  getUsers,
  getUserById,
  deleteUser,
  getTeamMembersStats
} from "../controllers/userController.js";

const router = express.Router();

// User Management Routes
router.get("/", protect, adminOnly, getUsers); // Get all users (Admin only)
router.get("/stats", protect, adminOnly, getTeamMembersStats); // Get team members stats
router.get("/:id", protect, getUserById); // Get a specific user by id
router.delete("/:id", protect, adminOnly, deleteUser) // Delete user (Admin Only)


export default router;
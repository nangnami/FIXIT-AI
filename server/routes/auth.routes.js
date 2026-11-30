import express from "express";

import {
    register,
    login,
    getCurrentUser,
    logout
} from "../controllers/auth.controller.js";

import {
    authenticate
} from "../middleware/auth.middleware.js";

const router = express.Router();

// Public routes

router.post("/register", register);

router.post("/login", login);

// Protected profile route

router.get("/me", authenticate, getCurrentUser);

// Logout also permits inactive accounts to end sessions

router.post("/logout", logout);

export default router;
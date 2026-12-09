import { rateLimit } from "../middleware/rate-limit.middleware.js";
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

import {
    forgotPassword,
    getRecoveryConfig
} from "../controllers/recovery.controller.js";

const router = express.Router();

// Public routes

router.post("/register", rateLimit("register"), register);

router.post("/login", rateLimit("login"), login);

router.post("/forgot-password", rateLimit("forgot_password"), forgotPassword);

router.get("/recovery-config", getRecoveryConfig);

// Protected profile route

router.get("/me", authenticate, getCurrentUser);

// Logout also permits inactive accounts to end sessions

router.post("/logout", logout);

export default router;
import { rateLimit } from "../middleware/rate-limit.middleware.js";
import express from "express";

import {
    getMyProfile,
    updateMyProfile,
    changeMyPassword
} from "../controllers/profile.controller.js";

import {
    authenticate,
    authorize
} from "../middleware/auth.middleware.js";

const router = express.Router();

router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});

router.use(authenticate);

router.use(authorize(
    "Admin",
    "Maintenance Staff",
    "Reporter"
));

router.get("/", getMyProfile);
router.patch("/", updateMyProfile);
router.patch("/password", rateLimit("change_password"), changeMyPassword);

export default router;
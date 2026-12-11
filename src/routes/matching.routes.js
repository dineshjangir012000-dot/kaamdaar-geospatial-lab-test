import express from "express";

import { findNearbyProviders } from "../controllers/matching.controller.js";

const router = express.Router();

router.post("/find-providers", findNearbyProviders);

export default router;

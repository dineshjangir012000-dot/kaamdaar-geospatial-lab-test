import express from "express";

import {
  getAllProviders,
  registerProvider,
  updateProviderLocation,
} from "../controllers/provider.controller.js";

const router = express.Router();

router.get("/", getAllProviders);
router.post("/register", registerProvider);

router.patch("/:providerId/location", updateProviderLocation);

export default router;

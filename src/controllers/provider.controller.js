import mongoose from "mongoose";

import Provider from "../models/Provider.js";

import {
  generateH3Index,
  validateCoordinates,
} from "../services/geo/h3.service.js";

// Escape special regex characters in search input
const escapeRegex = (value) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

// Parse boolean query parameters safely
const parseBoolean = (value) => {
  if (value === "true") return true;
  if (value === "false") return false;
  return null;
};

// Register provider
export const registerProvider = async (req, res) => {
  try {
    const { name, mobile, services, latitude, longitude, is_online } = req.body;

    // Required field validation
    if (
      !name ||
      !mobile ||
      !Array.isArray(services) ||
      services.length === 0 ||
      typeof latitude !== "number" ||
      typeof longitude !== "number"
    ) {
      return res.status(400).json({
        success: false,
        code: "MISSING_REQUIRED_FIELDS",
        message: "Name, mobile, services and valid coordinates are required.",
      });
    }

    if (
      !services.every(
        (service) => typeof service === "string" && service.trim().length > 0,
      )
    ) {
      return res.status(400).json({
        success: false,
        code: "INVALID_SERVICES",
        message: "Services must contain valid strings.",
      });
    }

    validateCoordinates(latitude, longitude);

    // Check duplicate mobile
    const existingProvider = await Provider.findOne({
      mobile: mobile.trim(),
    });

    if (existingProvider) {
      return res.status(409).json({
        success: false,
        code: "PROVIDER_ALREADY_EXISTS",
        message: "Provider with this mobile already exists.",
      });
    }

    // Generate H3 index
    const h3Index = generateH3Index(latitude, longitude);

    // Create provider
    const provider = await Provider.create({
      name,
      mobile: mobile.trim(),
      services: services.map((service) => service.trim().toUpperCase()),
      is_online: is_online === true,
      is_active: true,
      is_busy: false,
      location: {
        type: "Point",
        coordinates: [longitude, latitude],
      },
      h3Index,
      lastLocationAt: new Date(),
    });

    return res.status(201).json({
      success: true,
      message: "Provider registered successfully.",
      data: provider,
    });
  } catch (error) {
    if (
      error.message.includes("Latitude") ||
      error.message.includes("Longitude")
    ) {
      return res.status(400).json({
        success: false,
        code: "INVALID_COORDINATES",
        message: error.message,
      });
    }

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        code: "DUPLICATE_PROVIDER",
        message: "Provider mobile already exists.",
      });
    }

    console.error("Register provider error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to register provider.",
    });
  }
};

// Update provider location
export const updateProviderLocation = async (req, res) => {
  try {
    const { providerId } = req.params;
    const { latitude, longitude } = req.body;

    if (!mongoose.Types.ObjectId.isValid(providerId)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_PROVIDER_ID",
        message: "Invalid provider ID.",
      });
    }

    if (typeof latitude !== "number" || typeof longitude !== "number") {
      return res.status(400).json({
        success: false,
        code: "INVALID_COORDINATES",
        message: "Latitude and longitude must be numbers.",
      });
    }

    validateCoordinates(latitude, longitude);

    const provider = await Provider.findOne({
      _id: providerId,
      is_active: true,
    });

    if (!provider) {
      return res.status(404).json({
        success: false,
        code: "PROVIDER_NOT_FOUND",
        message: "Provider not found or inactive.",
      });
    }

    // Generate new H3 index
    const h3Index = generateH3Index(latitude, longitude);

    provider.location = {
      type: "Point",
      coordinates: [longitude, latitude],
    };

    provider.h3Index = h3Index;
    provider.lastLocationAt = new Date();

    await provider.save();

    return res.status(200).json({
      success: true,
      message: "Provider location updated successfully.",
      data: {
        providerId: provider._id,
        latitude,
        longitude,
        h3Index: provider.h3Index,
        lastLocationAt: provider.lastLocationAt,
      },
    });
  } catch (error) {
    if (
      error.message.includes("Latitude") ||
      error.message.includes("Longitude")
    ) {
      return res.status(400).json({
        success: false,
        code: "INVALID_COORDINATES",
        message: error.message,
      });
    }

    console.error("Update provider location error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update provider location.",
    });
  }
};

export const getAllProviders = async (req, res) => {
  try {
    const { page, limit } = req.query;

    if (page === undefined && limit === undefined) {
      const providers = await Provider.find()
        .select("-__v")
        .sort({ createdAt: -1, _id: -1 })
        .lean();

      return res.status(200).json({
        success: true,
        code: "PROVIDERS_FETCHED",
        message: "All providers fetched successfully.",
        data: providers,
        total: providers.length,
      });
    }

    if (page === undefined || limit === undefined) {
      return res.status(400).json({
        success: false,
        code: "INVALID_PAGINATION",
        message: "Both page and limit are required.",
      });
    }

    const pageNumber = Number(page);
    const limitNumber = Number(limit);

    if (
      !Number.isSafeInteger(pageNumber) ||
      !Number.isSafeInteger(limitNumber) ||
      pageNumber < 1 ||
      limitNumber < 1 ||
      limitNumber > 100
    ) {
      return res.status(400).json({
        success: false,
        code: "INVALID_PAGINATION",
        message:
          "Page must be a positive integer and limit must be between 1 and 100.",
      });
    }

    const skip = (pageNumber - 1) * limitNumber;

    const [providers, totalProviders] = await Promise.all([
      Provider.find()
        .select("-__v")
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limitNumber)
        .lean(),

      Provider.countDocuments(),
    ]);

    const totalPages = Math.ceil(totalProviders / limitNumber);

    return res.status(200).json({
      success: true,
      code: "PROVIDERS_FETCHED",
      message: "Providers fetched successfully.",
      data: providers,
      pagination: {
        total: totalProviders,
        page: pageNumber,
        limit: limitNumber,
        totalPages,
        hasNextPage: pageNumber < totalPages,
        hasPreviousPage: pageNumber > 1 && pageNumber <= totalPages,
      },
    });
  } catch (error) {
    console.error("Get All Providers Error:", error);

    return res.status(500).json({
      success: false,
      code: "PROVIDERS_FETCH_FAILED",
      message: "Failed to fetch providers.",
    });
  }
};

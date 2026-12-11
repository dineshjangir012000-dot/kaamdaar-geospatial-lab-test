import mongoose from "mongoose";

import Customer from "../models/Customer.js";

import {
  generateH3Index,
  validateCoordinates,
} from "../services/geo/h3.service.js";

// Register customer
export const registerCustomer = async (req, res) => {
  try {
    const { name, platform, mobile, latitude, longitude } = req.body;

    // Required fields
    if (
      !name ||
      !platform ||
      typeof latitude !== "number" ||
      typeof longitude !== "number"
    ) {
      return res.status(400).json({
        success: false,
        code: "MISSING_REQUIRED_FIELDS",
        message: "Name, platform, latitude and longitude are required.",
      });
    }

    if (!["WEB", "ANDROID", "IOS"].includes(platform)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_PLATFORM",
        message: "Invalid customer platform.",
      });
    }

    validateCoordinates(latitude, longitude);

    // Generate H3 index
    const h3Index = generateH3Index(latitude, longitude);

    // Save customer
    const customer = await Customer.create({
      name,
      platform,
      mobile,
      location: {
        type: "Point",
        coordinates: [longitude, latitude],
      },
      h3Index,
      locationUpdatedAt: new Date(),
    });

    return res.status(201).json({
      success: true,
      message: "Customer registered successfully.",
      data: customer,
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

    console.error("Register customer error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to register customer.",
    });
  }
};

// Update customer location
export const updateCustomerLocation = async (req, res) => {
  try {
    const { customerId } = req.params;
    const { latitude, longitude } = req.body;

    // Validate customer ID
    if (!mongoose.Types.ObjectId.isValid(customerId)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_CUSTOMER_ID",
        message: "Invalid customer ID.",
      });
    }

    // Validate coordinates
    if (typeof latitude !== "number" || typeof longitude !== "number") {
      return res.status(400).json({
        success: false,
        code: "INVALID_COORDINATES",
        message: "Latitude and longitude must be numbers.",
      });
    }

    validateCoordinates(latitude, longitude);

    // Find customer
    const customer = await Customer.findOne({
      _id: customerId,
      is_active: true,
    });

    if (!customer) {
      return res.status(404).json({
        success: false,
        code: "CUSTOMER_NOT_FOUND",
        message: "Customer not found or inactive.",
      });
    }

    // Generate new H3 index
    const h3Index = generateH3Index(latitude, longitude);

    // Update location
    customer.location = {
      type: "Point",
      coordinates: [longitude, latitude],
    };

    customer.h3Index = h3Index;
    customer.locationUpdatedAt = new Date();

    await customer.save();

    return res.status(200).json({
      success: true,
      message: "Customer location updated successfully.",
      data: {
        customerId: customer._id,
        latitude,
        longitude,
        h3Index: customer.h3Index,
        locationUpdatedAt: customer.locationUpdatedAt,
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

    console.error("Update customer location error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update customer location.",
    });
  }
};

export const getAllCustomers = async (req, res) => {
  try {
    const { page, limit, platform, search, is_active } = req.query;

    // STEP 1: Validate platform
    const allowedPlatforms = ["WEB", "ANDROID", "IOS"];

    if (
      platform !== undefined &&
      (typeof platform !== "string" ||
        !allowedPlatforms.includes(platform.toUpperCase()))
    ) {
      return res.status(400).json({
        success: false,
        code: "INVALID_PLATFORM",
        message: "Platform must be WEB, ANDROID or IOS.",
      });
    }

    // STEP 2: Validate active filter
    if (is_active !== undefined && !["true", "false"].includes(is_active)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_ACTIVE_FILTER",
        message: "is_active must be true or false.",
      });
    }

    // STEP 3: Validate search
    if (
      search !== undefined &&
      (typeof search !== "string" ||
        !search.trim() ||
        search.trim().length > 100)
    ) {
      return res.status(400).json({
        success: false,
        code: "INVALID_SEARCH",
        message: "Search must be between 1 and 100 characters.",
      });
    }

    // STEP 4: Build MongoDB filter
    const filter = {};

    if (platform !== undefined) {
      filter.platform = platform.toUpperCase();
    }

    if (is_active !== undefined) {
      filter.is_active = is_active === "true";
    }

    if (search !== undefined) {
      const escapedSearch = search
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

      filter.$or = [
        {
          name: {
            $regex: escapedSearch,
            $options: "i",
          },
        },
        {
          mobile: {
            $regex: escapedSearch,
            $options: "i",
          },
        },
      ];
    }

    // STEP 5: Fetch all customers without pagination
    if (page === undefined && limit === undefined) {
      const customers = await Customer.find(filter)
        .select("-__v")
        .sort({ createdAt: -1, _id: -1 })
        .lean();

      return res.status(200).json({
        success: true,
        code: "CUSTOMERS_FETCHED",
        message: "All customers fetched successfully.",
        data: customers,
        total: customers.length,
      });
    }

    // STEP 6: Validate pagination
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

    // STEP 7: Calculate skip
    const skip = (pageNumber - 1) * limitNumber;

    // STEP 8: Fetch customers and total count
    const [customers, totalCustomers] = await Promise.all([
      Customer.find(filter)
        .select("-__v")
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limitNumber)
        .lean(),

      Customer.countDocuments(filter),
    ]);

    // STEP 9: Calculate pagination
    const totalPages = Math.ceil(totalCustomers / limitNumber);

    return res.status(200).json({
      success: true,
      code: "CUSTOMERS_FETCHED",
      message: "Customers fetched successfully.",
      data: customers,
      pagination: {
        total: totalCustomers,
        page: pageNumber,
        limit: limitNumber,
        totalPages,
        hasNextPage: pageNumber < totalPages,
        hasPreviousPage: pageNumber > 1 && pageNumber <= totalPages,
      },
    });
  } catch (error) {
    console.error("Get All Customers Error:", error);

    return res.status(500).json({
      success: false,
      code: "CUSTOMERS_FETCH_FAILED",
      message: "Unable to fetch customers.",
    });
  }
};

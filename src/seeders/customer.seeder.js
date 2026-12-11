import "dotenv/config";
import mongoose from "mongoose";

import connectDB from "../config/db.js";
import Customer from "../models/Customer.js";
import { generateH3Index } from "../services/geo/h3.service.js";


// Demo locations around Jaipur
// Coordinates are [longitude, latitude] in GeoJSON.
const customerData = [
  // WEB CUSTOMERS
  {
    name: "Aarav Sharma",
    mobile: "9000000001",
    platform: "WEB",
    services: ["PLUMBING", "PIPE_REPAIR"],
    latitude: 26.9124,
    longitude: 75.7873,
  },
  {
    name: "Priya Verma",
    mobile: "9000000002",
    platform: "WEB",
    services: ["ELECTRICAL", "FAN_REPAIR"],
    latitude: 26.915,
    longitude: 75.79,
  },
  {
    name: "Rohit Kumar",
    mobile: "9000000003",
    platform: "WEB",
    services: ["CLEANING", "AC_REPAIR"],
    latitude: 26.92,
    longitude: 75.78,
  },
  {
    name: "Anjali Singh",
    mobile: "9000000004",
    platform: "WEB",
    services: ["PLUMBING", "ELECTRICAL"],
    latitude: 26.905,
    longitude: 75.8,
  },
  {
    name: "Vivek Gupta",
    mobile: "9000000005",
    platform: "WEB",
    services: ["AC_REPAIR", "FAN_REPAIR"],
    latitude: 26.93,
    longitude: 75.795,
  },
  {
    name: "Neha Sharma",
    mobile: "9000000006",
    platform: "WEB",
    services: ["CLEANING", "PIPE_REPAIR"],
    latitude: 26.9,
    longitude: 75.77,
  },
  {
    name: "Kunal Meena",
    mobile: "9000000007",
    platform: "WEB",
    services: ["PLUMBING", "AC_REPAIR"],
    latitude: 26.94,
    longitude: 75.8,
  },
  {
    name: "Pooja Jain",
    mobile: "9000000008",
    platform: "WEB",
    services: ["ELECTRICAL", "CLEANING"],
    latitude: 26.925,
    longitude: 75.81,
  },
  {
    name: "Manish Yadav",
    mobile: "9000000009",
    platform: "WEB",
    services: ["PIPE_REPAIR", "FAN_REPAIR"],
    latitude: 26.89,
    longitude: 75.79,
  },
  {
    name: "Sneha Gupta",
    mobile: "9000000010",
    platform: "WEB",
    services: ["PLUMBING", "CLEANING"],
    latitude: 26.95,
    longitude: 75.78,
  },

  // ANDROID CUSTOMERS
  {
    name: "Aditya Sharma",
    mobile: "9000000011",
    platform: "ANDROID",
    services: ["ELECTRICAL", "AC_REPAIR"],
    latitude: 26.91,
    longitude: 75.82,
  },
  {
    name: "Simran Kaur",
    mobile: "9000000012",
    platform: "ANDROID",
    services: ["PLUMBING", "PIPE_REPAIR"],
    latitude: 26.935,
    longitude: 75.815,
  },
  {
    name: "Mohit Verma",
    mobile: "9000000013",
    platform: "ANDROID",
    services: ["CLEANING", "FAN_REPAIR"],
    latitude: 26.88,
    longitude: 75.8,
  },
  {
    name: "Ritika Singh",
    mobile: "9000000014",
    platform: "ANDROID",
    services: ["ELECTRICAL", "PLUMBING"],
    latitude: 26.96,
    longitude: 75.81,
  },
  {
    name: "Deepak Meena",
    mobile: "9000000015",
    platform: "ANDROID",
    services: ["AC_REPAIR", "CLEANING"],
    latitude: 26.915,
    longitude: 75.75,
  },
  {
    name: "Nisha Jain",
    mobile: "9000000016",
    platform: "ANDROID",
    services: ["PIPE_REPAIR", "ELECTRICAL"],
    latitude: 26.89,
    longitude: 75.76,
  },
  {
    name: "Arjun Yadav",
    mobile: "9000000017",
    platform: "ANDROID",
    services: ["PLUMBING", "FAN_REPAIR"],
    latitude: 26.97,
    longitude: 75.79,
  },
  {
    name: "Kavita Sharma",
    mobile: "9000000018",
    platform: "ANDROID",
    services: ["CLEANING", "ELECTRICAL"],
    latitude: 26.925,
    longitude: 75.74,
  },
  {
    name: "Sahil Gupta",
    mobile: "9000000019",
    platform: "ANDROID",
    services: ["AC_REPAIR", "PIPE_REPAIR"],
    latitude: 26.875,
    longitude: 75.78,
  },
  {
    name: "Meena Kumari",
    mobile: "9000000020",
    platform: "ANDROID",
    services: ["PLUMBING", "CLEANING"],
    latitude: 26.945,
    longitude: 75.83,
  },
];

const seedCustomers = async () => {
  try {
    await connectDB();

    console.log("MongoDB connected successfully.");

    const operations = customerData.map((customer) => {
      const { latitude, longitude, ...customerDetails } = customer;

      // Generate H3 index using customer coordinates
      const h3Index = generateH3Index(latitude, longitude);

      return {
        updateOne: {
          filter: {
            mobile: customer.mobile,
          },

          update: {
            $set: {
              ...customerDetails,

              requestedService: customer.services[0],

              location: {
                type: "Point",
                coordinates: [longitude, latitude],
              },

              h3Index,
              is_active: true,
              locationUpdatedAt: new Date(),
            },
          },

          upsert: true,
        },
      };
    });

    const result = await Customer.bulkWrite(operations);

    console.log("Customer seeding completed successfully.");

    console.log({
      totalCustomers: customerData.length,
      webCustomers: customerData.filter((item) => item.platform === "WEB")
        .length,
      androidCustomers: customerData.filter(
        (item) => item.platform === "ANDROID",
      ).length,
      inserted: result.upsertedCount,
      updated: result.modifiedCount,
      matched: result.matchedCount,
    });
  } catch (error) {
    console.error("Customer Seeder Error:", error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
    console.log("MongoDB disconnected.");
  }
};

seedCustomers();

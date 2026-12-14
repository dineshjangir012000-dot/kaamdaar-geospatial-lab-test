import dotenv from "dotenv";
dotenv.config();

import mongoose from "mongoose";
import connectDB from "../config/db.js";
import Provider from "../models/Provider.js";
import { generateH3Index } from "../services/geo/h3.service.js";

const providerData = [
  {
    name: "Amit Sharma",
    mobile: "9000000001",
    services: ["PLUMBING", "PIPE_REPAIR"],
    latitude: 26.913,
    longitude: 75.788,
    is_online: true,
    is_busy: false,
  },
  {
    name: "Rahul Kumar",
    mobile: "9000000002",
    services: ["ELECTRICAL"],
    latitude: 26.915,
    longitude: 75.79,
    is_online: true,
    is_busy: false,
  },
  {
    name: "Vijay Singh",
    mobile: "9000000003",
    services: ["PLUMBING"],
    latitude: 26.92,
    longitude: 75.795,
    is_online: true,
    is_busy: false,
  },
  {
    name: "Mohit Verma",
    mobile: "9000000004",
    services: ["CLEANING"],
    latitude: 26.925,
    longitude: 75.8,
    is_online: false,
    is_busy: false,
  },
  {
    name: "Suresh Meena",
    mobile: "9000000005",
    services: ["PLUMBING", "PIPE_REPAIR"],
    latitude: 26.91,
    longitude: 75.785,
    is_online: true,
    is_busy: false,
  },
  {
    name: "Rohit Jain",
    mobile: "9000000006",
    services: ["ELECTRICAL", "FAN_REPAIR"],
    latitude: 26.93,
    longitude: 75.81,
    is_online: true,
    is_busy: false,
  },
  {
    name: "Deepak Yadav",
    mobile: "9000000007",
    services: ["AC_REPAIR"],
    latitude: 26.94,
    longitude: 75.82,
    is_online: true,
    is_busy: false,
  },
  {
    name: "Anil Sharma",
    mobile: "9000000008",
    services: ["PLUMBING"],
    latitude: 26.905,
    longitude: 75.78,
    is_online: true,
    is_busy: false,
  },
  {
    name: "Manoj Gupta",
    mobile: "9000000009",
    services: ["CLEANING"],
    latitude: 26.935,
    longitude: 75.815,
    is_online: true,
    is_busy: false,
  },
  {
    name: "Karan Singh",
    mobile: "9000000010",
    services: ["ELECTRICAL"],
    latitude: 26.918,
    longitude: 75.792,
    is_online: true,
    is_busy: false,
  },
  {
    name: "Pankaj Kumar",
    mobile: "9000000011",
    services: ["PLUMBING"],
    latitude: 26.912,
    longitude: 75.789,
    is_online: true,
    is_busy: false,
  },
  {
    name: "Arjun Meena",
    mobile: "9000000012",
    services: ["AC_REPAIR"],
    latitude: 26.945,
    longitude: 75.825,
    is_online: false,
    is_busy: false,
  },
  {
    name: "Nitin Sharma",
    mobile: "9000000013",
    services: ["ELECTRICAL"],
    latitude: 26.922,
    longitude: 75.797,
    is_online: true,
    is_busy: false,
  },
  {
    name: "Sachin Verma",
    mobile: "9000000014",
    services: ["PLUMBING", "PIPE_REPAIR"],
    latitude: 26.908,
    longitude: 75.783,
    is_online: true,
    is_busy: false,
  },
  {
    name: "Ajay Singh",
    mobile: "9000000015",
    services: ["CLEANING"],
    latitude: 26.95,
    longitude: 75.83,
    is_online: true,
    is_busy: false,
  },
  {
    name: "Vikas Jain",
    mobile: "9000000016",
    services: ["PLUMBING"],
    latitude: 26.916,
    longitude: 75.791,
    is_online: true,
    is_busy: false,
  },
  {
    name: "Sunil Kumar",
    mobile: "9000000017",
    services: ["ELECTRICAL"],
    latitude: 26.928,
    longitude: 75.805,
    is_online: true,
    is_busy: false,
  },
  {
    name: "Ramesh Yadav",
    mobile: "9000000018",
    services: ["AC_REPAIR"],
    latitude: 26.938,
    longitude: 75.818,
    is_online: true,
    is_busy: false,
  },
  {
    name: "Gaurav Sharma",
    mobile: "9000000019",
    services: ["PLUMBING", "PIPE_REPAIR"],
    latitude: 26.911,
    longitude: 75.786,
    is_online: true,
    is_busy: false,
  },
  {
    name: "Harish Meena",
    mobile: "9000000020",
    services: ["CLEANING"],
    latitude: 26.932,
    longitude: 75.812,
    is_online: true,
    is_busy: false,
  },
];

const seedProviders = async () => {
  try {
    await connectDB();

    const providers = providerData.map((provider) => {
      const h3Index = generateH3Index(provider.latitude, provider.longitude);

      return {
        name: provider.name,
        mobile: provider.mobile,
        services: provider.services,
        is_active: true,
        is_online: provider.is_online,
        is_busy: provider.is_busy,

        location: {
          type: "Point",
          coordinates: [provider.longitude, provider.latitude],
        },

        h3Index,
        lastLocationAt: new Date(),
      };
    });

    // Idempotent seeding: insert only missing mobiles
    const result = await Provider.bulkWrite(
      providers.map((provider) => ({
        updateOne: {
          filter: { mobile: provider.mobile },
          update: { $setOnInsert: provider },
          upsert: true,
        },
      })),
    );

    console.log("Provider seeding completed.");

    console.log("Inserted:", result.upsertedCount);
    console.log(
      "Already existing:",
      providerData.length - result.upsertedCount,
    );
  } catch (error) {
    console.error("Provider seeding failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

seedProviders();

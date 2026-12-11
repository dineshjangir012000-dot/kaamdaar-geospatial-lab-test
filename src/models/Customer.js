import mongoose from "mongoose";

const customerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    platform: {
      type: String,
      enum: ["WEB", "ANDROID", "IOS"],
      required: true,
    },

    mobile: {
      type: String,
      trim: true,
    },

    // Services selected by the customer
    services: {
      type: [String],
      default: [],
      validate: {
        validator: function (services) {
          const allowedServices = [
            "PLUMBING",
            "PIPE_REPAIR",
            "ELECTRICAL",
            "CLEANING",
            "FAN_REPAIR",
            "AC_REPAIR",
          ];

          return (
            Array.isArray(services) &&
            services.every((service) => allowedServices.includes(service))
          );
        },
        message: "Invalid customer services.",
      },
    },

    location: {
      type: {
        type: String,
        enum: ["Point"],
        default: "Point",
      },

      coordinates: {
        type: [Number],
        required: true,
        validate: {
          validator: function (coordinates) {
            return (
              Array.isArray(coordinates) &&
              coordinates.length === 2 &&
              coordinates.every(Number.isFinite) &&
              coordinates[0] >= -180 &&
              coordinates[0] <= 180 &&
              coordinates[1] >= -90 &&
              coordinates[1] <= 90
            );
          },
          message: "Invalid GeoJSON coordinates.",
        },
      },
    },

    requestedService: {
      type: String,
      trim: true,
      uppercase: true,
      default: null,
    },

    h3Index: {
      type: String,
      default: null,
    },

    locationUpdatedAt: {
      type: Date,
      default: Date.now,
    },

    is_active: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  },
);

customerSchema.index({
  location: "2dsphere",
});

customerSchema.index({
  h3Index: 1,
});

customerSchema.index({
  platform: 1,
});

customerSchema.index({
  is_active: 1,
});

const Customer = mongoose.model("Customer", customerSchema);

export default Customer;

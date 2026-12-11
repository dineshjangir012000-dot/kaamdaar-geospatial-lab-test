import mongoose from "mongoose";

const providerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    mobile: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    services: {
      type: [String],
      required: true,
      default: [],
    },

    is_active: {
      type: Boolean,
      default: true,
    },

    is_online: {
      type: Boolean,
      default: false,
    },

    is_busy: {
      type: Boolean,
      default: false,
    },

    // Tracks which search currently reserved this provider
    activeSearchId: {
      type: String,
      default: null,
    },

    // When the provider was reserved
    reservedAt: {
      type: Date,
      default: null,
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

    h3Index: {
      type: String,
      default: null,
    },

    lastLocationAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  },
);

providerSchema.index({
  location: "2dsphere",
});

providerSchema.index({
  h3Index: 1,
});

providerSchema.index({
  is_active: 1,
  is_online: 1,
  is_busy: 1,
  h3Index: 1,
});

const Provider = mongoose.model("Provider", providerSchema);

export default Provider;

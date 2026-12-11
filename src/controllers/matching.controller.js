import mongoose from "mongoose";
import { randomUUID } from "crypto";

import Customer from "../models/Customer.js";

import { searchProvidersInRing } from "../services/matching/providerSearch.service.js";
import { createAcceptanceWindow } from "../services/matching/offerManager.service.js";
import { calculateMaxSearchK } from "../services/geo/h3.service.js";

const SEARCH_RADIUS_KM = 5;
const ACCEPTANCE_WINDOW_SECONDS = 60;

export const findNearbyProviders = async (req, res) => {
  try {
    // STEP 1: Validate request
    const { customerId, service } = req.body;

    if (!customerId || !service) {
      return res.status(400).json({
        success: false,
        code: "MISSING_REQUIRED_FIELDS",
        message: "Customer ID and service are required.",
      });
    }

    if (!mongoose.isValidObjectId(customerId)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_CUSTOMER_ID",
        message: "Invalid customer ID.",
      });
    }

    if (
      typeof service !== "string" ||
      !service.trim() ||
      service.trim().length > 100
    ) {
      return res.status(400).json({
        success: false,
        code: "INVALID_SERVICE",
        message: "Please provide a valid service.",
      });
    }

    const normalizedService = service.trim().toUpperCase();

    // STEP 2: Get Socket.IO instance
    const io = req.app.get("io");

    if (!io) {
      throw new Error("Socket.IO instance is not available.");
    }

    // STEP 3: Find customer
    const customer = await Customer.findOne({
      _id: customerId,
      is_active: true,
    }).lean();

    if (!customer) {
      return res.status(404).json({
        success: false,
        code: "CUSTOMER_NOT_FOUND",
        message: "Active customer not found.",
      });
    }

    if (
      !customer.location?.coordinates ||
      customer.location.coordinates.length !== 2 ||
      !customer.h3Index
    ) {
      return res.status(400).json({
        success: false,
        code: "CUSTOMER_LOCATION_INVALID",
        message: "Customer location or H3 index is missing.",
      });
    }

    // STEP 4: Prepare search
    const customerRoom = `customer:${customerId}`;

    const maxSearchK = calculateMaxSearchK(SEARCH_RADIUS_KM);

    const alreadyNotifiedProviderIds = [];
    const searchRounds = [];

    io.to(customerRoom).emit("provider_search_started", {
      message: "Searching for nearby service providers.",
      service: normalizedService,
      searchRadiusKm: SEARCH_RADIUS_KM,
      acceptanceWindowSeconds: ACCEPTANCE_WINDOW_SECONDS,
    });

    console.log(`Starting provider search for customer ${customerId}`);

    console.log("Maximum H3 search K:", maxSearchK);

    // STEP 5: Progressive H3 search
    for (let k = 1; k <= maxSearchK; k++) {
      console.log(`Searching H3 ring: ${k}`);

      io.to(customerRoom).emit("provider_search_progress", {
        message: `Searching nearby providers in area ${k}.`,
        currentH3K: k,
        maxSearchK,
      });

      // Search only this round's newly added cells
      const result = await searchProvidersInRing({
        customerLocation: customer.location,
        customerH3Index: customer.h3Index,
        service: normalizedService,
        k,
        alreadyNotifiedProviderIds,
      });

      searchRounds.push({
        k,
        searchedCellsCount: result.searchedCellsCount,
        candidateProvidersCount: result.candidateProvidersCount,
        eligibleProvidersCount: result.eligibleProvidersCount,
      });

      // STEP 6: No eligible providers in this ring
      if (result.providers.length === 0) {
        io.to(customerRoom).emit("provider_search_round_empty", {
          message: `No eligible providers found in H3 ring ${k}. Expanding search.`,
          currentH3K: k,
        });

        // Don't waste 60 seconds when there are no providers.
        continue;
      }

      // STEP 7: Remember providers already notified
      const providerIds = result.providers.map((provider) =>
        String(provider.providerId),
      );

      alreadyNotifiedProviderIds.push(...providerIds);

      // One search ID identifies this round's offers
      const searchId = randomUUID();

      const expiresAt = new Date(Date.now() + ACCEPTANCE_WINDOW_SECONDS * 1000);

      // STEP 8: Start acceptance window BEFORE sending offers
      const acceptancePromise = createAcceptanceWindow({
        searchId,
        providerIds,
        timeoutMs: ACCEPTANCE_WINDOW_SECONDS * 1000,
      });

      // STEP 9: Notify eligible providers
      for (const provider of result.providers) {
        const providerRoom = `provider:${provider.providerId}`;

        io.to(providerRoom).emit("new_booking_offer", {
          searchId,
          customerId: String(customerId),
          service: normalizedService,
          distanceKm: provider.distanceKm,
          expiresAt,
          acceptanceWindowSeconds: ACCEPTANCE_WINDOW_SECONDS,
          message: "A new service request is available.",
        });
      }

      // STEP 10: Notify customer about found providers

      // STEP 10: Notify customer about found providers
      io.to(customerRoom).emit("nearby_providers_found", {
        message: "We found eligible providers near your location.",
        currentH3K: k,

        providers: result.providers.map((provider) => ({
          providerId: String(provider.providerId),
          name: provider.name,

          location: {
            latitude: provider.latitude,
            longitude: provider.longitude,
          },

          distanceKm: provider.distanceKm,
          services: provider.services,

          status: "OFFER_SENT",
        })),

        acceptanceWindowSeconds: ACCEPTANCE_WINDOW_SECONDS,
        expiresAt,
      });

      console.log(
        `${result.providers.length} providers notified in round ${k}`,
      );

      // STEP 11: Wait for provider acceptance or timeout
      const acceptanceResult = await acceptancePromise;

      // STEP 12: Provider accepted
      if (acceptanceResult.accepted) {
        const acceptedProvider = result.providers.find(
          (provider) =>
            String(provider.providerId) === acceptanceResult.providerId,
        );

        io.to(customerRoom).emit("provider_assigned", {
          message: "Your service provider has accepted the request.",

          provider: {
            providerId: String(acceptedProvider.providerId),
            name: acceptedProvider.name,

            location: {
              latitude: acceptedProvider.latitude,
              longitude: acceptedProvider.longitude,
            },

            distanceKm: acceptedProvider.distanceKm,
            services: acceptedProvider.services,

            status: "ACCEPTED",
          },
        });

        // Close this search for the customer
        io.to(customerRoom).emit("provider_search_completed", {
          status: "PROVIDER_ASSIGNED",
          message: "Provider successfully assigned.",
        });

        return res.status(200).json({
          success: true,
          code: "PROVIDER_ASSIGNED",
          message: "A provider accepted the service request.",
          customerId,
          service: normalizedService,
          currentH3K: k,
          provider: {
            providerId: String(acceptedProvider.providerId),
            name: acceptedProvider.name,

            location: {
              latitude: acceptedProvider.latitude,
              longitude: acceptedProvider.longitude,
            },

            distanceKm: acceptedProvider.distanceKm,
            services: acceptedProvider.services,
            h3Index: acceptedProvider.h3Index,
            h3K: acceptedProvider.h3K,
          },
          searchRounds,
        });
      }

      // STEP 13: Nobody accepted
      io.to(customerRoom).emit("provider_offer_window_expired", {
        message: "No provider accepted in this round. Expanding search.",
        currentH3K: k,
      });

      console.log(`No provider accepted in round ${k}.`);

      // Loop continues to the next H3 ring
    }

    // STEP 14: Maximum search area exhausted
    io.to(customerRoom).emit("provider_search_completed", {
      status: "NO_PROVIDER_ACCEPTED",
      message:
        "We couldn't find a provider who accepted your request within the searched area.",
      searchRadiusKm: SEARCH_RADIUS_KM,
      maxSearchK,
    });

    return res.status(200).json({
      success: true,
      code: "NO_PROVIDER_ACCEPTED",
      message:
        "No provider accepted the service request within the searched area.",
      customerId,
      service: normalizedService,
      searchRadiusKm: SEARCH_RADIUS_KM,
      maxSearchK,
      searchRounds,
    });
  } catch (error) {
    console.error("Progressive provider search error:", error);

    const io = req.app.get("io");

    if (io && req.body?.customerId) {
      io.to(`customer:${req.body.customerId}`).emit("provider_search_failed", {
        message: "Unable to complete provider search.",
      });
    }

    return res.status(500).json({
      success: false,
      code: "PROVIDER_SEARCH_FAILED",
      message: "Unable to complete provider search.",
    });
  }
};

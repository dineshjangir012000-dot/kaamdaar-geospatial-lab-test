import Provider from "../../models/Provider.js";

import { validateH3Index, getNeighboringH3Cells } from "../geo/h3.service.js";

import { calculateDistanceKm } from "../geo/distance.service.js";

const MAX_SEARCH_RADIUS_KM = 5;

export const searchProvidersInRing = async ({
  customerLocation,
  customerH3Index,
  service,
  k,
  alreadyNotifiedProviderIds = [],
}) => {
  // STEP 1: Validate input
  if (!validateH3Index(customerH3Index)) {
    throw new Error("Invalid customer H3 index.");
  }

  if (
    !customerLocation ||
    !Array.isArray(customerLocation.coordinates) ||
    customerLocation.coordinates.length !== 2
  ) {
    throw new Error("Valid customer location is required.");
  }

  if (!service || typeof service !== "string" || !service.trim()) {
    throw new Error("Valid service is required.");
  }

  if (!Number.isInteger(k) || k < 1) {
    throw new Error("H3 k must be a positive integer.");
  }

  const [customerLongitude, customerLatitude] = customerLocation.coordinates;

  // STEP 2: Get cells for the current H3 round
  const currentCells = getNeighboringH3Cells(customerH3Index, k);

  // STEP 3: Identify only newly added cells
  let newCells = currentCells;

  if (k > 1) {
    const previousCells = getNeighboringH3Cells(customerH3Index, k - 1);

    const previousCellSet = new Set(previousCells);

    newCells = currentCells.filter((cell) => !previousCellSet.has(cell));
  }

  // STEP 4: Find providers in newly added cells
  const providers = await Provider.find({
    h3Index: { $in: newCells },

    services: service.trim().toUpperCase(),

    is_active: true,
    is_online: true,
    is_busy: false,
  })
    .select("name mobile services location h3Index lastLocationAt")
    .lean();

  // STEP 5: Exclude providers already notified
  const notifiedIds = new Set(
    alreadyNotifiedProviderIds.map((id) => String(id)),
  );

  const newProviders = providers.filter(
    (provider) => !notifiedIds.has(String(provider._id)),
  );

  // STEP 6: Calculate exact distance
  const eligibleProviders = newProviders
    .map((provider) => {
      const coordinates = provider.location?.coordinates;

      if (!Array.isArray(coordinates) || coordinates.length !== 2) {
        return null;
      }

      const [providerLongitude, providerLatitude] = coordinates;

      const exactDistanceKm = calculateDistanceKm(
        customerLatitude,
        customerLongitude,
        providerLatitude,
        providerLongitude,
      );

      if (exactDistanceKm > MAX_SEARCH_RADIUS_KM) {
        return null;
      }

      return {
        providerId: provider._id,
        name: provider.name,
        mobile: provider.mobile,
        services: provider.services,

        latitude: providerLatitude,
        longitude: providerLongitude,

        h3Index: provider.h3Index,
        h3K: k,

        exactDistanceKm,
        distanceKm: Number(exactDistanceKm.toFixed(2)),
      };
    })
    .filter(Boolean)
    // Sort using actual unrounded distance
    .sort((a, b) => a.exactDistanceKm - b.exactDistanceKm);

  // STEP 7: Return this round's results
  return {
    h3K: k,

    searchedCellsCount: newCells.length,

    candidateProvidersCount: providers.length,

    eligibleProvidersCount: eligibleProviders.length,

    providers: eligibleProviders,
  };
};

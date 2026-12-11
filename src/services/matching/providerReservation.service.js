import Provider from "../../models/Provider.js";

// ==========================================
// RESERVE PROVIDER
// ==========================================

export const reserveProviderForSearch = async ({ providerId, searchId }) => {
  if (!providerId || !searchId) {
    throw new Error("Provider ID and search ID are required.");
  }

  const provider = await Provider.findOneAndUpdate(
    {
      _id: providerId,
      is_active: true,
      is_online: true,
      is_busy: false,
    },
    {
      $set: {
        is_busy: true,
        activeSearchId: searchId,
        reservedAt: new Date(),
      },
    },
    {
      returnDocument : 'after',
      runValidators: true,
    },
  ).select("_id name is_busy activeSearchId reservedAt");

  // null means provider was unavailable or already reserved
  if (!provider) {
    return {
      reserved: false,
      message: "Provider is unavailable or already reserved.",
    };
  }

  return {
    reserved: true,
    provider,
  };
};

// ==========================================
// RELEASE PROVIDER RESERVATION
// ==========================================

export const releaseProviderReservation = async ({ providerId, searchId }) => {
  if (!providerId || !searchId) {
    throw new Error("Provider ID and search ID are required.");
  }

  const provider = await Provider.findOneAndUpdate(
    {
      _id: providerId,
      is_busy: true,
      activeSearchId: searchId,
    },
    {
      $set: {
        is_busy: false,
        activeSearchId: null,
        reservedAt: null,
      },
    },
    {
      returnDocument : "after",
      runValidators: true,
    },
  ).select("_id name is_busy activeSearchId");

  // No matching reservation means nothing was released
  if (!provider) {
    return {
      released: false,
      message: "No matching provider reservation was found.",
    };
  }

  return {
    released: true,
    provider,
  };
};

const activeOffers = new Map();

// ==========================================
// CREATE ACCEPTANCE WINDOW
// ==========================================

export const createAcceptanceWindow = ({
  searchId,
  providerIds,
  timeoutMs = 60_000,
}) => {
  return new Promise((resolve) => {
    const offer = {
      providerIds: new Set(providerIds.map(String)),
      acceptedProviderId: null,
      resolve,
      timer: null,
    };

    offer.timer = setTimeout(() => {
      activeOffers.delete(searchId);

      resolve({
        accepted: false,
        reason: "OFFER_WINDOW_EXPIRED",
      });
    }, timeoutMs);

    activeOffers.set(searchId, offer);
  });
};

// ==========================================
// PROVIDER ACCEPT OFFER
// ==========================================

export const acceptProviderOffer = ({ searchId, providerId }) => {
  const offer = activeOffers.get(searchId);

  // Check whether offer is active
  if (!offer) {
    return {
      accepted: false,
      message: "This offer is no longer active.",
    };
  }

  // Check whether provider received this offer
  if (!offer.providerIds.has(String(providerId))) {
    return {
      accepted: false,
      message: "This provider was not offered this request.",
    };
  }

  // Check whether another provider already accepted
  if (offer.acceptedProviderId) {
    return {
      accepted: false,
      message: "Another provider has already accepted.",
    };
  }

  // First valid provider wins
  offer.acceptedProviderId = String(providerId);

  // Collect all other providers before deleting the offer
  const otherProviderIds = [...offer.providerIds].filter(
    (id) => id !== String(providerId),
  );

  // Stop acceptance timer
  clearTimeout(offer.timer);

  // Remove offer from active offers
  activeOffers.delete(searchId);

  // Resolve matching controller's promise
  offer.resolve({
    accepted: true,
    providerId: String(providerId),
  });

  return {
    accepted: true,
    message: "Offer accepted successfully.",
    searchId,
    providerId: String(providerId),
    otherProviderIds,
  };
};

import { io } from "socket.io-client";

const BASE_URL = "http://192.168.1.44:5000";

const AUTO_ACCEPT_NEAREST = true;

// Give all provider sockets time to receive their offers.
const OFFER_COLLECTION_DELAY = 300;

// Shared test state across all provider socket connections.
const pendingOffers = new Map();

// ==========================================
// FETCH PROVIDERS
// ==========================================

const fetchProviders = async () => {
  try {
    console.log("\nFetching providers from API...");

    const response = await fetch(`${BASE_URL}/api/providers`);
    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Unable to fetch providers.");
    }

    if (!Array.isArray(result.data) || result.data.length === 0) {
      throw new Error("No providers found.");
    }

    return result.data;
  } catch (error) {
    console.error("Fetch providers error:", error.message);
    process.exit(1);
  }
};

// ==========================================
// COLLECT OFFERS AND SELECT NEAREST
// ==========================================

const collectOffer = ({ offer, provider, socket }) => {
  const searchId = offer.searchId;

  if (!searchId || !Number.isFinite(offer.distanceKm)) {
    console.error("Invalid offer received:", provider.name);
    return;
  }

  let search = pendingOffers.get(searchId);

  if (!search) {
    search = {
      offers: [],
      decisionMade: false,
      timer: null,
    };

    pendingOffers.set(searchId, search);
  }

  // Prevent duplicate offers from the same provider.
  const alreadyReceived = search.offers.some(
    (item) => String(item.provider._id) === String(provider._id),
  );

  if (alreadyReceived || search.decisionMade) {
    return;
  }

  search.offers.push({
    provider,
    socket,
    offer,
    distanceKm: offer.distanceKm,
  });

  console.log(`Offer collected: ${provider.name} - ${offer.distanceKm} KM`);

  // Start only one collection timer per search.
  if (!search.timer) {
    search.timer = setTimeout(() => {
      if (search.decisionMade) return;

      // Sort using actual distance received from backend.
      search.offers.sort(
        (a, b) =>
          a.distanceKm - b.distanceKm ||
          String(a.provider._id).localeCompare(String(b.provider._id)),
      );

      const nearestProvider = search.offers[0];

      if (!nearestProvider) {
        pendingOffers.delete(searchId);
        return;
      }

      // Only one simulated provider accepts.
      search.decisionMade = true;

      console.log("\n================================");
      console.log("NEAREST PROVIDER SELECTED");
      console.log("================================");

      console.log("Provider:", nearestProvider.provider.name);

      console.log("Distance:", nearestProvider.distanceKm, "KM");

      console.log("\nProvider distance ranking:");

      search.offers.forEach((item, index) => {
        console.log(
          `${index + 1}. ${item.provider.name} - ${item.distanceKm} KM`,
        );
      });

      if (!AUTO_ACCEPT_NEAREST) {
        console.log("\nAutomatic acceptance disabled.");
        return;
      }

      console.log("\nNearest provider automatically accepting...");

      nearestProvider.socket.emit(
        "provider_accept_offer",
        { searchId },
        (acknowledgement) => {
          console.log("\nAcceptance response:");
          console.log(acknowledgement);

          pendingOffers.delete(searchId);
        },
      );
    }, OFFER_COLLECTION_DELAY);
  }
};

// ==========================================
// CONNECT PROVIDER SOCKET
// ==========================================

const connectProvider = (provider) => {
  const providerId = String(provider._id);

  const socket = io(BASE_URL);

  socket.on("connect", () => {
    console.log(`\nProvider connected: ${provider.name}`);

    console.log("Provider ID:", providerId);

    socket.emit("join_provider_room", providerId);
  });

  socket.on("room_joined", (data) => {
    console.log(`Room joined successfully: ${provider.name}`, data.room);
  });

  socket.on("socket_error", (error) => {
    console.error(`Socket error (${provider.name}):`, error);
  });

  // ==========================================
  // NEW BOOKING OFFER
  // ==========================================

  socket.on("new_booking_offer", (offer) => {
    console.log("\n================================");
    console.log("NEW BOOKING OFFER RECEIVED");
    console.log("================================");

    console.log("Provider:", provider.name);
    console.log("Provider ID:", providerId);
    console.log("Search ID:", offer.searchId);
    console.log("Customer ID:", offer.customerId);
    console.log("Service:", offer.service);
    console.log("Distance:", offer.distanceKm, "KM");
    console.log("Expires At:", offer.expiresAt);

    if (AUTO_ACCEPT_NEAREST) {
      collectOffer({
        offer,
        provider,
        socket,
      });
    } else {
      console.log("\nAutomatic acceptance disabled.");
    }
  });

  // ==========================================
  // BOOKING OFFER CLOSED
  // ==========================================

  socket.on("booking_offer_closed", (data) => {
    console.log("\n================================");
    console.log("BOOKING OFFER CLOSED");
    console.log("================================");

    console.log("Search ID:", data.searchId);
    console.log("Accepted Provider:", data.acceptedProviderId);
    console.log("Message:", data.message);
  });

  socket.on("disconnect", (reason) => {
    console.log(`Provider disconnected: ${provider.name}. Reason: ${reason}`);
  });

  socket.on("connect_error", (error) => {
    console.error(`Connection error (${provider.name}):`, error.message);
  });

  return socket;
};

// ==========================================
// START ALL PROVIDER SOCKETS
// ==========================================

const startProviderSockets = async () => {
  const providers = await fetchProviders();

  console.log("\nTotal providers fetched:", providers.length);

  console.log("\nConnecting provider sockets...\n");

  const sockets = [];

  for (const provider of providers) {
    if (!provider._id) {
      console.log("Skipping provider without ID:", provider.name);
      continue;
    }

    sockets.push(connectProvider(provider));
  }

  console.log(`\nStarted ${sockets.length} provider socket connections.`);
};

startProviderSockets();

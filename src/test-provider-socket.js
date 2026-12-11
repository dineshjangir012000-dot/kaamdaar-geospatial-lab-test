import { io } from "socket.io-client";

const BASE_URL = "http://192.168.1.13:5000";

// Keep false initially. We will test automatic acceptance separately.
const AUTO_ACCEPT = true;

const fetchProviders = async () => {
  try {
    console.log("\nFetching providers from API...");

    const response = await fetch(`${BASE_URL}/api/providers`);
    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Unable to fetch providers.");
    }

    if (!Array.isArray(result.data) || result.data.length === 0) {
      throw new Error("No providers found in the database.");
    }

    return result.data;
  } catch (error) {
    console.error("Fetch providers error:", error.message);
    process.exit(1);
  }
};

const connectProvider = (provider) => {
  const providerId = provider._id;

  const socket = io(BASE_URL);

  socket.on("connect", () => {
    console.log(`\nProvider connected: ${provider.name}`);
    console.log("Provider ID:", providerId);
    console.log("Socket ID:", socket.id);

    // Join this provider's personal room.
    socket.emit("join_provider_room", providerId);
  });

  socket.on("room_joined", (data) => {
    console.log(`Room joined successfully: ${provider.name}`, data.room);
  });

  socket.on("socket_error", (error) => {
    console.error(`Socket error (${provider.name}):`, error);
  });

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
    console.log("Message:", offer.message);
    console.log("Expires At:", offer.expiresAt);

    if (AUTO_ACCEPT) {
      console.log("\nAutomatically accepting offer...");

      socket.emit(
        "provider_accept_offer",
        { searchId: offer.searchId },
        (acknowledgement) => {
          console.log("Acceptance response:", acknowledgement);
        },
      );
    } else {
      console.log("\nAutomatic acceptance is disabled.");
      console.log("Waiting for manual acceptance.");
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

    const socket = connectProvider(provider);
    sockets.push(socket);
  }

  console.log(`\nStarted ${sockets.length} provider socket connections.`);
};

startProviderSockets();

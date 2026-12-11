import dotenv from "dotenv";
dotenv.config();

import http from "http";
import { Server } from "socket.io";

import app from "./app.js";
import connectDB from "./config/db.js";

import { acceptProviderOffer } from "./services/matching/offerManager.service.js";

import {
  reserveProviderForSearch,
  releaseProviderReservation,
} from "./services/matching/providerReservation.service.js";

const PORT = process.env.PORT || 5000;

// STEP 1: Create HTTP server
const server = http.createServer(app);

// STEP 2: Initialize Socket.IO
const io = new Server(server, {
  cors: {
    origin: true,
    credentials: true,
  },
});

// STEP 3: Make Socket.IO accessible inside Express controllers
app.set("io", io);

// STEP 4: Handle Socket.IO connections
io.on("connection", (socket) => {
  console.log("Socket connected:", socket.id);

  // ==========================================
  // CUSTOMER ROOM
  // ==========================================

  socket.on("join_customer_room", (customerId) => {
    try {
      // Validate customer ID
      if (
        typeof customerId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(customerId)
      ) {
        return socket.emit("socket_error", {
          message: "Invalid customer ID.",
        });
      }

      const room = `customer:${customerId}`;

      // Join customer-specific room
      socket.join(room);

      console.log(`Customer ${customerId} joined room: ${room}`);

      socket.emit("room_joined", {
        success: true,
        room,
      });
    } catch (error) {
      console.error("Customer room join error:", error.message);

      socket.emit("socket_error", {
        message: "Unable to join customer room.",
      });
    }
  });

  // ==========================================
  // PROVIDER ROOM
  // ==========================================

  socket.on("join_provider_room", (providerId) => {
    try {
      // Validate provider ID
      if (
        typeof providerId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(providerId)
      ) {
        return socket.emit("socket_error", {
          message: "Invalid provider ID.",
        });
      }

      const room = `provider:${providerId}`;

      // Join provider-specific room
      socket.join(room);

      // Store provider ID on this socket
      socket.data.providerId = providerId;

      console.log(`Provider ${providerId} joined room: ${room}`);

      socket.emit("room_joined", {
        success: true,
        room,
      });
    } catch (error) {
      console.error("Provider room join error:", error.message);

      socket.emit("socket_error", {
        message: "Unable to join provider room.",
      });
    }
  });

  // ==========================================
  // PROVIDER ACCEPT OFFER WITH DB RESERVATION
  // ==========================================

  socket.on("provider_accept_offer", async (data, acknowledge) => {
    const providerId = socket.data.providerId;
    const searchId = data?.searchId;

    let reservationAcquired = false;
    let acceptanceCommitted = false;

    try {
      // STEP 1: Validate provider identity
      if (!providerId) {
        const result = {
          accepted: false,
          message: "Please join your provider room first.",
        };

        if (typeof acknowledge === "function") {
          acknowledge(result);
        }

        return;
      }

      // STEP 2: Validate search ID
      if (typeof searchId !== "string" || !searchId.trim()) {
        const result = {
          accepted: false,
          message: "Invalid search ID.",
        };

        if (typeof acknowledge === "function") {
          acknowledge(result);
        }

        return;
      }

      // STEP 3: Atomically reserve provider in MongoDB
      const reservation = await reserveProviderForSearch({
        providerId,
        searchId,
      });

      if (!reservation.reserved) {
        const result = {
          accepted: false,
          code: "PROVIDER_UNAVAILABLE",
          message: reservation.message,
        };

        console.log(
          `Provider ${providerId} could not reserve search ${searchId}: ${reservation.message}`,
        );

        if (typeof acknowledge === "function") {
          acknowledge(result);
        }

        return;
      }

      reservationAcquired = true;

      console.log(
        `Provider ${providerId} reserved successfully for search ${searchId}`,
      );

      // STEP 4: Check whether this provider wins the offer
      const result = acceptProviderOffer({
        searchId,
        providerId,
      });

      // STEP 5: If offer acceptance failed, release reservation
      if (!result.accepted) {
        const releaseResult = await releaseProviderReservation({
          providerId,
          searchId,
        });

        reservationAcquired = false;

        console.log(
          `Provider ${providerId} reservation released:`,
          releaseResult.released,
        );

        if (typeof acknowledge === "function") {
          acknowledge(result);
        }

        console.log(
          `Provider ${providerId} acceptance rejected: ${result.message}`,
        );

        return;
      }

      // STEP 6: Acceptance is now committed
      // Keep provider reserved until booking completion/cancellation.
      acceptanceCommitted = true;

      if (typeof acknowledge === "function") {
        acknowledge(result);
      }

      console.log(`Provider ${providerId} accepted search ${searchId}`);

      // STEP 7: Close the offer for all other providers
      result.otherProviderIds.forEach((otherProviderId) => {
        io.to(`provider:${otherProviderId}`).emit("booking_offer_closed", {
          searchId,
          status: "CLOSED",
          acceptedProviderId: providerId,
          message: "Another provider has already accepted this request.",
        });
      });

      console.log(
        `Closed offer notification sent to ${result.otherProviderIds.length} other providers.`,
      );
    } catch (error) {
      console.error("Provider offer acceptance error:", error);

      // Release only if reservation was acquired but acceptance
      // was not successfully committed.
      if (reservationAcquired && !acceptanceCommitted) {
        try {
          await releaseProviderReservation({
            providerId,
            searchId,
          });
        } catch (releaseError) {
          console.error(
            "Provider reservation cleanup failed:",
            releaseError.message,
          );
        }
      }

      if (typeof acknowledge === "function") {
        acknowledge({
          accepted: false,
          code: "ACCEPTANCE_FAILED",
          message: "Unable to process offer acceptance.",
        });
      }
    }
  });

  // ==========================================
  // SOCKET DISCONNECTION
  // ==========================================

  socket.on("disconnect", (reason) => {
    console.log(`Socket disconnected: ${socket.id}, reason: ${reason}`);
  });
});

// ==========================================
// STEP 5: Start application
// ==========================================

const startServer = async () => {
  try {
    await connectDB();

    server.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Application startup failed:", error.message);

    process.exit(1);
  }
};

startServer();

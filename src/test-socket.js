import { io } from "socket.io-client";

// Get customer ID from command-line argument
const CUSTOMER_ID = process.argv[2];

// Validate customer ID
if (!CUSTOMER_ID || !/^[a-fA-F0-9]{24}$/.test(CUSTOMER_ID)) {
  console.error("Please provide a valid customer ID.");

  console.log("Usage: node src/test-socket.js CUSTOMER_ID");

  process.exit(1);
}

// Connect to Socket.IO server
const socket = io("http://192.168.1.13:5000");

socket.on("connect", () => {
  console.log("Customer connected:", socket.id);
  console.log("Customer ID:", CUSTOMER_ID);

  // Join specific customer room
  socket.emit("join_customer_room", CUSTOMER_ID);
});

socket.on("room_joined", (data) => {
  console.log("Customer room joined:", data);
});

socket.on("socket_error", (error) => {
  console.log("Socket error:", error);
});

// Search started
socket.on("provider_search_started", (data) => {
  console.log("\nProvider search started:");
  console.log(data);
});

// Search progress
socket.on("provider_search_progress", (data) => {
  console.log("\nProvider search progress:");
  console.log(data);
});

// Eligible providers found
socket.on("nearby_providers_found", (data) => {
  console.log("\nEligible providers received:");
  console.dir(data, { depth: null });
});

// Offer window expired
socket.on("provider_offer_window_expired", (data) => {
  console.log("\nProvider offer window expired:");
  console.log(data);
});

// Provider assigned
socket.on("provider_assigned", (data) => {
  console.log("\nProvider assigned successfully:");
  console.dir(data, { depth: null });
});

// Search completed
socket.on("provider_search_completed", (data) => {
  console.log("\nProvider search completed:");
  console.log(data);
});

// Search failed
socket.on("provider_search_failed", (data) => {
  console.log("\nProvider search failed:");
  console.log(data);
});

socket.on("disconnect", (reason) => {
  console.log("Customer disconnected:", reason);
});

socket.on("connect_error", (error) => {
  console.error("Socket connection error:", error.message);
});

import { calculateDistanceKm } from "./services/geo/distance.service.js";

const distance = calculateDistanceKm(26.9124, 75.7873, 26.92, 75.8);

console.log("Distance:", distance.toFixed(2), "KM");

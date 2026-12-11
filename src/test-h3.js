import dotenv from "dotenv";
dotenv.config();

import {
  generateH3Index,
  getNeighboringH3Cells,
  getH3CellCenter,
  getH3Resolution,
} from "./services/geo/h3.service.js";

try {
  // Customer coordinates (Jaipur)
  const latitude = 26.9124;
  const longitude = 75.7873;

  // Generate H3 index
  const h3Index = generateH3Index(latitude, longitude);

  console.log("\nCustomer H3 Index:");
  console.log(h3Index);

  // Get neighboring cells
  const neighboringCells = getNeighboringH3Cells(h3Index, 1);

  console.log("\nNeighboring H3 Cells:");
  console.log(neighboringCells);

  console.log("\nTotal Cells:", neighboringCells.length);

  // Get cell center
  const center = getH3CellCenter(h3Index);

  console.log("\nH3 Cell Center:");
  console.log(center);

  console.log("\nH3 Resolution:");
  console.log(getH3Resolution());
} catch (error) {
  console.error("H3 Test Failed:", error.message);
}

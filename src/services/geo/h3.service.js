import {
  latLngToCell,
  gridDisk,
  isValidCell,
  getResolution,
  cellToLatLng,
  getHexagonEdgeLengthAvg,
} from "h3-js";

// H3 resolution
const H3_RESOLUTION = Number(process.env.H3_RESOLUTION || 8);

// Validate configured resolution
if (
  !Number.isInteger(H3_RESOLUTION) ||
  H3_RESOLUTION < 0 ||
  H3_RESOLUTION > 15
) {
  throw new Error("Invalid H3 resolution. Use a value between 0 and 15.");
}

// Validate coordinates
export const validateCoordinates = (latitude, longitude) => {
  if (
    typeof latitude !== "number" ||
    typeof longitude !== "number" ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    throw new Error("Latitude and longitude must be valid numbers.");
  }

  if (latitude < -90 || latitude > 90) {
    throw new Error("Latitude must be between -90 and 90.");
  }

  if (longitude < -180 || longitude > 180) {
    throw new Error("Longitude must be between -180 and 180.");
  }

  return true;
};

// Generate H3 index
export const generateH3Index = (latitude, longitude) => {
  validateCoordinates(latitude, longitude);

  const h3Index = latLngToCell(latitude, longitude, H3_RESOLUTION);

  return h3Index;
};

// Validate H3 index
export const validateH3Index = (h3Index) => {
  if (typeof h3Index !== "string" || !isValidCell(h3Index)) {
    return false;
  }

  return true;
};

// Find neighboring H3 cells
export const getNeighboringH3Cells = (h3Index, k = 1) => {
  if (!validateH3Index(h3Index)) {
    throw new Error("Invalid H3 index.");
  }

  if (!Number.isInteger(k) || k < 0) {
    throw new Error("Neighbor radius must be a non-negative integer.");
  }

  if (getResolution(h3Index) !== H3_RESOLUTION) {
    throw new Error(
      "H3 index resolution does not match configured resolution.",
    );
  }

  return gridDisk(h3Index, k);
};

// Get center coordinates of an H3 cell
export const getH3CellCenter = (h3Index) => {
  if (!validateH3Index(h3Index)) {
    throw new Error("Invalid H3 index.");
  }

  const [latitude, longitude] = cellToLatLng(h3Index);

  return {
    latitude,
    longitude,
  };
};

// Export configured resolution
export const getH3Resolution = () => H3_RESOLUTION;

export const calculateMaxSearchK = (radiusKm) => {
  if (
    typeof radiusKm !== "number" ||
    !Number.isFinite(radiusKm) ||
    radiusKm <= 0
  ) {
    throw new Error("Invalid search radius.");
  }

  const edgeLengthKm = getHexagonEdgeLengthAvg(H3_RESOLUTION, "km");

  const centerSpacingKm = Math.sqrt(3) * edgeLengthKm;

  // Conservative estimate with an additional cell margin.
  return Math.ceil(radiusKm / centerSpacingKm) + 2;
};

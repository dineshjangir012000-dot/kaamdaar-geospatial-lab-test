import express from "express";
import cors from "cors";
import helmet from "helmet";

import customerRoutes from "./routes/customer.routes.js";
import providerRoutes from "./routes/provider.routes.js";
import matchingRoutes from "./routes/matching.routes.js";

const app = express();

app.use(helmet());

app.use(
  cors({
    origin: true,
    credentials: true,
  }),
);

app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));

app.use("/api/customers", customerRoutes);

app.use("/api/providers", providerRoutes);

app.use("/api/matching", matchingRoutes);

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Kaamdaar Geospatial API is running.",
  });
});

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "API is healthy.",
    timestamp: new Date().toISOString(),
  });
});

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API route not found.",
  });
});

export default app;

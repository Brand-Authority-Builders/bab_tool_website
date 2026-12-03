import express from "express";
import cors from "cors";
import dotenv from "dotenv";

import peopleRoutes from "./routes/people.routes";
import companyRoutes from "./routes/company.routes";
import filtersRoutes from "./routes/filters.routes";
import listsRoutes from "./routes/lists.routes";
import enrichmentRoutes from "./routes/enrichment.routes";
import companySearchIndustryRoutes from "./routes/company-search-industry.routes";
import companySearchTypeRoutes from "./routes/company-search-type.routes";
import companySearchMxRoutes from "./routes/company-search-mx.routes";
import companySearchLastFundingTypeRoutes from "./routes/company-search-last-funding-type.routes";

dotenv.config();

const app = express();

const configuredFrontendOrigins = [
  ...(process.env.FRONTEND_URL || "").split(","),
  ...(process.env.FRONTEND_URLS || "").split(","),
].map((origin) => origin.trim()).filter(Boolean);

const allowedOrigins = [
  "http://localhost:3000",
  "http://localhost:3001",
  "http://127.0.0.1:3000",
  "http://127.0.0.1:3001",
  ...configuredFrontendOrigins,
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`CORS blocked: ${origin}`));
      }
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: [
  "Content-Type",
  "Authorization",
  "token",
  "X-Workspace-Id",
  "X-Free-Search-Id",
],
    credentials: true,
  })
);

app.use(express.json({ limit: "10mb" }));

app.get("/", (_req, res) => {
  res.json({
    success: true,
    message: "ContactOut backend is running on AWS Lambda",
  });
});

app.use("/api/people", peopleRoutes);
app.use("/api/companies", companyRoutes);
app.use("/api/filters", filtersRoutes);
app.use("/api/lists", listsRoutes);
app.use("/api/enrichment", enrichmentRoutes);
app.use("/api/company-filters/industry", companySearchIndustryRoutes);
app.use("/api/company-filters/type", companySearchTypeRoutes);
app.use("/api/company-filters/mx", companySearchMxRoutes);
app.use(
  "/api/company-filters/last-funding-type",
  companySearchLastFundingTypeRoutes
);

export default app;
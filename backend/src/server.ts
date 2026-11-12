
import express from "express";
import cors from "cors";
import dotenv from "dotenv";

import peopleRoutes from "./routes/people.routes";
import companyRoutes from "./routes/company.routes";
import filtersRoutes from "./routes/filters.routes";
import listsRoutes from "./routes/lists.routes";
import enrichmentRoutes from "./routes/enrichment.routes";

dotenv.config();

const app = express();

const PORT = process.env.PORT || 5001;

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
].filter(Boolean) as string[];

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
    ],
    credentials: true,
  })
);

app.use(express.json({ limit: "10mb" }));

app.get("/", (_req, res) => {
  res.json({
    success: true,
    message: "ContactOut backend is running",
  });
});

app.use("/api/people", peopleRoutes);
app.use("/api/companies", companyRoutes);
app.use("/api/filters", filtersRoutes);
app.use("/api/lists", listsRoutes);
app.use("/api/enrichment", enrichmentRoutes);

// // Local development only.
// // Vercel handles incoming requests through the exported Express app.
// if (!process.env.VERCEL) {
//   app.listen(PORT, () => {
//     console.log(`Backend running at http://localhost:${PORT}`);
//   });
// }

// export default app;

app.listen(PORT, () => {
  console.log(`Backend running on port ${PORT}`);
});

export default app;

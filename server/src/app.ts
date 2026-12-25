import cors from "cors";
import express from "express";

import errorHandler from "./middleware/errorHandler";
import logger from "./middleware/logger";
import { databaseStatus } from "./models/database";
import routes from "./routes";

const app = express();
const allowedOrigins = (process.env.CORS_ORIGINS ?? "http://localhost:8099,https://ift-1.brojs.ru")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      callback(null, Boolean(origin && allowedOrigins.includes(origin)));
    },
    credentials: true,
  }),
);

app.use(express.json({ limit: "8mb" }));
app.use(logger);
app.get("/api/health", async (_req, res) => {
  const database = await databaseStatus();
  res
    .set("Cache-Control", "no-store")
    .status(database === "ready" ? 200 : 503)
    .json({ database });
});
app.use("/api", routes);
app.use(errorHandler);

export default app;

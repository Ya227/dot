import dotenv from "dotenv";

dotenv.config();

import app from "./app";
import { databaseStatus } from "./models/database";
import { assertJwtConfiguration } from "./utils/jwt";

assertJwtConfiguration();

const PORT = process.env.PORT || 3001;

app.listen(PORT, async () => {
  console.log(`Сервер запущен на порту ${PORT}`);
  console.log(`Режим: ${process.env.NODE_ENV || "development"}`);
  console.log("PostgreSQL:", await databaseStatus());
});

import "dotenv/config";
import { z } from "zod";
import { createApp } from "./app";
import { createPrismaClient } from "./config/prisma";
import { AiService } from "./services/ai.service";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("Falta la variable de entorno DATABASE_URL.");
}

const port = z.coerce.number().int().min(1).max(65535).parse(process.env.PORT || 3000);
const host = process.env.HOST || "127.0.0.1";
const prisma = createPrismaClient(databaseUrl);
const aiService = new AiService({
  apiKey: process.env.LLM_API_KEY,
  model: process.env.LLM_MODEL,
});
const app = createApp(prisma, process.env.CORS_ORIGIN || undefined, aiService);

app.listen(port, host, (error) => {
  if (error) {
    throw error;
  }

  console.log(`Servidor disponible en ${host}:${port}.`);
});

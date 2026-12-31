import cors from "cors";
import express from "express";
import type { PrismaClient } from "../generated/prisma/client";
import { AiController } from "./controllers/ai.controller";
import { RequestController } from "./controllers/request.controller";
import { errorMiddleware } from "./middlewares/error.middleware";
import { createAiRouter } from "./routes/ai.routes";
import { createRequestRouter } from "./routes/request.routes";
import { AiService } from "./services/ai.service";
import { RequestService } from "./services/request.service";

export function createApp(
  prisma: PrismaClient,
  corsOrigin = "http://localhost:5173",
  aiService = new AiService(),
) {
  const app = express();
  const controller = new RequestController(new RequestService(prisma));

  app.use(cors({ origin: corsOrigin }));
  app.use(express.json());
  app.use("/api/requests", createRequestRouter(controller));
  app.use("/api/ai", createAiRouter(new AiController(aiService)));
  app.use((_request, response) => {
    response.status(404).json({ error: "Ruta no encontrada.", details: [] });
  });
  app.use(errorMiddleware);

  return app;
}

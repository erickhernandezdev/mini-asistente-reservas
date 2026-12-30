import cors from "cors";
import express from "express";
import type { PrismaClient } from "../generated/prisma/client";
import { RequestController } from "./controllers/request.controller";
import { errorMiddleware } from "./middlewares/error.middleware";
import { createRequestRouter } from "./routes/request.routes";
import { RequestService } from "./services/request.service";

export function createApp(prisma: PrismaClient, corsOrigin = "http://localhost:5173") {
  const app = express();
  const controller = new RequestController(new RequestService(prisma));

  app.use(cors({ origin: corsOrigin }));
  app.use(express.json());
  app.use("/api/requests", createRequestRouter(controller));
  app.use((_request, response) => {
    response.status(404).json({ error: "Ruta no encontrada.", details: [] });
  });
  app.use(errorMiddleware);

  return app;
}

import { Router } from "express";
import { AiController } from "../controllers/ai.controller";

export function createAiRouter(controller: AiController): Router {
  const router = Router();
  router.post("/classify", controller.classify);
  return router;
}

import { Router } from "express";
import { RequestController } from "../controllers/request.controller";

export function createRequestRouter(controller: RequestController): Router {
  const router = Router();

  router.get("/", controller.list);
  router.get("/:id", controller.find);
  router.post("/", controller.create);
  router.patch("/:id", controller.update);
  router.delete("/:id", controller.delete);

  return router;
}

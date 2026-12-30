import type { Request, Response } from "express";
import {
  createRequestSchema,
  requestFiltersSchema,
  requestIdSchema,
  updateRequestSchema,
} from "../schemas/request.schema";
import { RequestService } from "../services/request.service";
import { NotFoundError } from "../middlewares/error.middleware";

export class RequestController {
  constructor(private readonly service: RequestService) {}

  list = async (request: Request, response: Response): Promise<void> => {
    const filters = requestFiltersSchema.parse(request.query);
    response.json(await this.service.list(filters));
  };

  find = async (request: Request, response: Response): Promise<void> => {
    const id = requestIdSchema.parse(request.params.id);
    const result = await this.service.find(id);

    if (!result) {
      throw new NotFoundError("Solicitud no encontrada.");
    }

    response.json(result);
  };

  create = async (request: Request, response: Response): Promise<void> => {
    const data = createRequestSchema.parse(request.body);
    response.status(201).json(await this.service.create(data));
  };

  update = async (request: Request, response: Response): Promise<void> => {
    const id = requestIdSchema.parse(request.params.id);
    const data = updateRequestSchema.parse(request.body);
    response.json(await this.service.update(id, data));
  };

  delete = async (request: Request, response: Response): Promise<void> => {
    const id = requestIdSchema.parse(request.params.id);
    await this.service.delete(id);
    response.json({ deleted: true, id });
  };
}

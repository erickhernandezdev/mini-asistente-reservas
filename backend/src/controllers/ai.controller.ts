import type { Request, Response } from "express";
import { classifyRequestSchema } from "../schemas/ai.schema";
import { AiService } from "../services/ai.service";

export class AiController {
  constructor(private readonly service: AiService) {}

  classify = async (request: Request, response: Response): Promise<void> => {
    const { description } = classifyRequestSchema.parse(request.body);
    response.json(await this.service.classify(description));
  };
}

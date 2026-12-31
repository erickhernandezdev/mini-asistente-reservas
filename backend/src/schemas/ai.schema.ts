import { z } from "zod";
import { categorySchema, descriptionSchema, prioritySchema } from "./request.schema";

export const classifyRequestSchema = z.strictObject({
  description: descriptionSchema,
});

export const classificationSchema = z.strictObject({
  category: categorySchema,
  priority: prioritySchema,
});

export type Classification = z.infer<typeof classificationSchema>;

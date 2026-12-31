import { z } from "zod";

export const categorySchema = z.enum(["limpieza", "restaurante", "transporte", "otro"]);
export const prioritySchema = z.enum(["baja", "media", "alta"]);
export const descriptionSchema = z.string().trim().min(5).max(512);
const statusSchema = z.enum(["pendiente", "en_progreso", "resuelta"]);

const requestFields = z.strictObject({
  guestName: z.string().trim().min(2).max(60),
  room: z.string().trim().min(1).max(8),
  description: descriptionSchema,
  category: categorySchema,
  priority: prioritySchema,
  // El valor por defecto solo se aplica al crear; en PATCH sobrescribiría el estado.
  status: statusSchema.optional(),
});

export const createRequestSchema = requestFields.extend({
  status: statusSchema.default("pendiente"),
});

export const updateRequestSchema = requestFields
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Debe proporcionarse al menos un campo para actualizar.",
  });

export const requestFiltersSchema = z.strictObject({
  status: statusSchema.optional(),
  category: categorySchema.optional(),
});

export const requestIdSchema = z
  .string()
  .regex(/^\d+$/, "El ID debe ser un entero positivo.")
  .transform(Number)
  .pipe(z.number().int().min(1).max(2147483647));

export type CreateRequest = z.infer<typeof createRequestSchema>;
export type UpdateRequest = z.infer<typeof updateRequestSchema>;
export type RequestFilters = z.infer<typeof requestFiltersSchema>;

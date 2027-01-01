import { z } from "zod";

export const categorySchema = z.enum(["limpieza", "restaurante", "transporte", "otro"]);
export const prioritySchema = z.enum(["baja", "media", "alta"]);
export const descriptionSchema = z.string().trim().normalize("NFC").min(5).max(512);
const statusSchema = z.enum(["pendiente", "en_progreso", "resuelta"]);

const requestFields = z.strictObject({
  guestName: z.string().trim().normalize("NFC").min(2).max(60),
  room: z.string().trim().normalize("NFC").min(1).max(8),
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

const positiveInt = (max: number, fallback: number, message: string) =>
  z.string()
    .regex(/^\d+$/, message)
    .transform(Number)
    .pipe(z.number().int().min(1).max(max))
    .default(fallback);

export const requestFiltersSchema = z.strictObject({
  status: statusSchema.optional(),
  category: categorySchema.optional(),
  search: z.string().trim().normalize("NFC").max(60).optional(),
  page: positiveInt(Number.MAX_SAFE_INTEGER, 1, "La página debe ser un entero positivo."),
  pageSize: positiveInt(50, 6, "El tamaño de página debe ser un entero positivo."),
});

export const requestIdSchema = z
  .string()
  .regex(/^\d+$/, "El ID debe ser un entero positivo.")
  .transform(Number)
  .pipe(z.number().int().min(1).max(2147483647));

export type CreateRequest = z.infer<typeof createRequestSchema>;
export type UpdateRequest = z.infer<typeof updateRequestSchema>;
export type RequestFilters = z.infer<typeof requestFiltersSchema>;

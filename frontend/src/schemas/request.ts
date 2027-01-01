import { z } from "zod";
import { categories, priorities, statuses } from "../types/request";

export const descriptionSchema = z
  .string()
  .trim()
  .min(
    5,
    "La descripción debe tener al menos 5 caracteres, sin contar espacios al principio o al final.",
  )
  .max(512, "La descripción no puede superar los 512 caracteres.");

export const requestSchema = z.object({
  guestName: z
    .string()
    .trim()
    .min(
      2,
      "El nombre debe tener al menos 2 caracteres, sin contar espacios al principio o al final.",
    )
    .max(60, "El nombre no puede superar los 60 caracteres."),
  room: z
    .string()
    .trim()
    .min(1, "Introduce la habitación.")
    .max(8, "La habitación no puede superar los 8 caracteres."),
  description: descriptionSchema,
  category: z.enum(categories, { error: "Selecciona una categoría." }),
  priority: z.enum(priorities, { error: "Selecciona una prioridad." }),
  status: z.enum(statuses),
});

export type ValidRequest = z.output<typeof requestSchema>;
export type RequestChanges = Partial<ValidRequest>;

export const requestRecordSchema = requestSchema.extend({
  id: z.number().int().positive(),
  createdAt: z.iso.datetime({ offset: true }),
  updatedAt: z.iso.datetime({ offset: true }),
});

export const paginatedRequestsSchema = z.object({
  items: z.array(requestRecordSchema),
  page: z.number().int().positive(),
  pageSize: z.number().int().min(1).max(50),
  total: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
});

export const classificationSchema = requestSchema.pick({
  category: true,
  priority: true,
});

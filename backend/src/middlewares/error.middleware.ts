import type { ErrorRequestHandler } from "express";
import { z } from "zod";
import { Prisma } from "../../generated/prisma/client";
import { NotFoundError, ServiceUnavailableError } from "../errors";

z.config(z.locales.es());

export const errorMiddleware: ErrorRequestHandler = (
  error: unknown,
  _request,
  response,
  _next,
) => {
  if (response.headersSent) {
    _next(error);
    return;
  }

  if (error instanceof ServiceUnavailableError) {
    response.status(503).json({ error: "Servicio de clasificación no disponible.", details: [] });
    return;
  }

  if (error instanceof z.ZodError) {
    response.status(400).json({
      error: "Datos de entrada inválidos.",
      details: error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
    return;
  }

  if (
    error instanceof SyntaxError &&
    "type" in error &&
    error.type === "entity.parse.failed"
  ) {
    response.status(400).json({ error: "JSON inválido.", details: [] });
    return;
  }

  if (
    error instanceof NotFoundError ||
    (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025")
  ) {
    const message = error instanceof NotFoundError ? error.message : "Solicitud no encontrada.";
    response.status(404).json({ error: message, details: [] });
    return;
  }

  if (
    error instanceof Error &&
    "status" in error &&
    typeof error.status === "number" &&
    error.status >= 400 &&
    error.status < 500
  ) {
    response.status(error.status).json({ error: "Solicitud no válida.", details: [] });
    return;
  }

  console.error(
    "Error interno:",
    error instanceof Error ? error.name : typeof error,
    error instanceof Error && "code" in error ? error.code : "",
  );
  response.status(500).json({ error: "Error interno del servidor.", details: [] });
};

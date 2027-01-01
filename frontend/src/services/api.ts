import { z } from "zod";
import {
  classificationSchema,
  paginatedRequestsSchema,
  requestRecordSchema,
} from "../schemas/request";
import type { RequestChanges, ValidRequest } from "../schemas/request";
import type { Filters } from "../types/request";

const baseUrl = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api"
).replace(/\/+$/, "");

export class ApiError extends Error {
  readonly status: number;
  readonly timedOut: boolean;
  constructor(message: string, status: number, timedOut = false) {
    super(message);
    this.status = status;
    this.timedOut = timedOut;
  }
}

async function request<T>(
  path: string,
  schema: z.ZodType<T>,
  options: RequestInit = {},
  timeoutMs = 10_000,
): Promise<T> {
  const controller = new AbortController();
  const signal = options.signal;
  const cancel = () => controller.abort();
  if (signal?.aborted) cancel();
  else signal?.addEventListener("abort", cancel, { once: true });
  let timedOut = false;
  const timeout = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  try {
    const response = await fetch(`${baseUrl}${path}`, {
      ...options,
      signal: controller.signal,
    });
    let body: unknown;
    try {
      body = await response.json();
    } catch (error) {
      if (controller.signal.aborted) throw error;
      throw new ApiError(
        "La respuesta del servidor no es válida.",
        response.status,
      );
    }
    if (!response.ok) {
      const errorBody = z.object({ error: z.string() }).safeParse(body);
      throw new ApiError(
        errorBody.success
          ? errorBody.data.error
          : "Ocurrió un error. Inténtalo de nuevo.",
        response.status,
      );
    }
    const result = schema.safeParse(body);
    if (!result.success)
      throw new ApiError(
        "La respuesta del servidor no es válida.",
        response.status,
      );
    return result.data;
  } catch (error) {
    if (timedOut)
      throw new ApiError("El servidor tardó demasiado en responder.", 0, true);
    if (signal?.aborted) throw error;
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      "No se pudo conectar con el servidor. Inténtalo de nuevo.",
      0,
    );
  } finally {
    window.clearTimeout(timeout);
    signal?.removeEventListener("abort", cancel);
  }
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

const PAGE_SIZE = 6;

export const api = {
  list(filters: Filters, search: string, page: number, signal: AbortSignal) {
    const params = new URLSearchParams();
    if (filters.status) params.set("status", filters.status);
    if (filters.category) params.set("category", filters.category);
    if (search) params.set("search", search);
    params.set("page", String(page));
    params.set("pageSize", String(PAGE_SIZE));
    return request(
      `/requests?${params}`,
      paginatedRequestsSchema,
      { signal },
    );
  },
  create(data: ValidRequest) {
    return request("/requests", requestRecordSchema, json("POST", data));
  },
  update(id: number, data: RequestChanges) {
    return request(`/requests/${id}`, requestRecordSchema, json("PATCH", data));
  },
  delete(id: number) {
    return request(
      `/requests/${id}`,
      z.object({ deleted: z.literal(true), id: z.number().int().positive() }),
      { method: "DELETE" },
    );
  },
  classify(description: string, signal: AbortSignal) {
    return request(
      "/ai/classify",
      classificationSchema,
      { ...json("POST", { description }), signal },
      15_000,
    );
  },
};

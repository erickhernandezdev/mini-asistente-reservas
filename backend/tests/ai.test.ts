import request from "supertest";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import { createPrismaClient } from "../src/config/prisma";
import { AiService } from "../src/services/ai.service";
import { applyMigrations } from "./helpers/database";

const prisma = createPrismaClient(":memory:");
const fetchMock = vi.fn<typeof fetch>();
const aiService = new AiService({ apiKey: "clave-de-prueba", fetch: fetchMock });
const app = createApp(prisma, undefined, aiService);
const description = "El huésped solicita un taxi en 20 minutos.";
const result = { category: "transporte", priority: "alta" };

function providerResponse(content: unknown = JSON.stringify(result), finishReason = "stop"): Response {
  return Response.json({ choices: [{ finish_reason: finishReason, message: { content } }] });
}

function expectUnavailable(body: unknown): void {
  expect(body).toEqual({ error: "Servicio de clasificación no disponible.", details: [] });
}

beforeAll(async () => {
  await applyMigrations(prisma);
});

beforeEach(async () => {
  fetchMock.mockReset();
  await prisma.request.deleteMany();
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("POST /api/ai/classify", () => {
  it("clasifica el texto recortado sin modificar solicitudes existentes", async () => {
    const existing = await prisma.request.create({
      data: {
        guestName: "Nombre ficticio",
        room: "101",
        description: "Solicita toallas.",
        category: "limpieza",
        priority: "baja",
      },
    });
    fetchMock.mockResolvedValueOnce(providerResponse());

    const response = await request(app)
      .post("/api/ai/classify")
      .send({ description: `  ${description}  ` })
      .expect(200);

    expect(response.body).toEqual(result);
    expect(await prisma.request.findMany()).toEqual([existing]);
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, options] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect(options?.headers).toEqual({
      Authorization: "Bearer clave-de-prueba",
      "Content-Type": "application/json",
    });
    const body = JSON.parse(String(options?.body)) as {
      model: string;
      messages: Array<{ role: string; content: string }>;
      response_format: { type: string; json_schema: { strict: boolean; schema: unknown } };
      provider: { require_parameters: boolean };
    };
    expect(body.model).toBe("nvidia/nemotron-3.5-super-vl:free");
    expect(body.messages[1]).toEqual({ role: "user", content: description });
    expect(body.response_format).toMatchObject({
      type: "json_schema",
      json_schema: {
        strict: true,
        schema: {
          properties: {
            category: { enum: ["limpieza", "restaurante", "transporte", "otro"] },
            priority: { enum: ["baja", "media", "alta"] },
          },
          additionalProperties: false,
        },
      },
    });
    expect(body.provider.require_parameters).toBe(true);
  });

  it.each([5, 512])("acepta una descripción de %i caracteres", async (length) => {
    fetchMock.mockResolvedValueOnce(providerResponse());
    await request(app).post("/api/ai/classify").send({ description: "a".repeat(length) }).expect(200);
  });

  it("envía definiciones y ejemplos, incluyendo averías en la categoría otro", async () => {
    fetchMock.mockResolvedValueOnce(providerResponse(JSON.stringify({ category: "otro", priority: "media" })));
    const response = await request(app)
      .post("/api/ai/classify")
      .send({ description: "Se rompió la tubería del lavatorio del baño" })
      .expect(200);

    expect(response.body).toEqual({ category: "otro", priority: "media" });
    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as {
      messages: Array<{ role: string; content: string }>;
    };
    const systemPrompt = body.messages.find((message) => message.role === "system")?.content;
    expect(systemPrompt).toEqual(expect.any(String));
    expect(systemPrompt?.length).toBeGreaterThan(0);
  });

  it.each([
    ["cuerpo vacío", {}],
    ["descripción vacía", { description: "" }],
    ["solo espacios", { description: "     " }],
    ["descripción corta", { description: " hola " }],
    ["descripción larga", { description: "a".repeat(513) }],
    ["descripción nula", { description: null }],
    ["tipo incorrecto", { description: 12345 }],
    ["campo adicional", { description, room: "101" }],
  ])("rechaza %s antes de llamar al proveedor", async (_label, body) => {
    const response = await request(app).post("/api/ai/classify").send(body).expect(400);
    expect(response.body).toEqual({ error: expect.any(String), details: expect.any(Array) });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await prisma.request.count()).toBe(0);
  });

  it("rechaza JSON malformado antes de llamar al proveedor", async () => {
    const response = await request(app)
      .post("/api/ai/classify")
      .set("Content-Type", "application/json")
      .send('{"description":')
      .expect(400);
    expect(response.body).toEqual({ error: "JSON inválido.", details: [] });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([undefined, "", "   "])("responde 503 si la clave falta o está vacía", async (apiKey) => {
    const noKeyApp = createApp(prisma, undefined, new AiService({ apiKey, fetch: fetchMock }));
    const response = await request(noKeyApp).post("/api/ai/classify").send({ description }).expect(503);
    expectUnavailable(response.body);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("usa el modelo configurado sin cambiar el contrato", async () => {
    const configuredApp = createApp(prisma, undefined, new AiService({
      apiKey: "clave-de-prueba",
      model: "proveedor/modelo",
      fetch: fetchMock,
    }));
    fetchMock.mockResolvedValueOnce(providerResponse());
    const response = await request(configuredApp).post("/api/ai/classify").send({ description }).expect(200);
    expect(response.body).toEqual(result);
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toMatchObject({ model: "proveedor/modelo" });
  });

  it.each([
    ["HTTP 401", () => new Response(null, { status: 401 })],
    ["HTTP 429", () => new Response(null, { status: 429 })],
    ["HTTP 500", () => new Response(null, { status: 500 })],
    ["respuesta externa no JSON", () => new Response("no es JSON")],
    ["respuesta externa sin choices", () => Response.json({})],
    ["choices vacío", () => Response.json({ choices: [] })],
    ["respuesta truncada", () => providerResponse(JSON.stringify(result), "length")],
    ["contenido nulo", () => providerResponse(null)],
    ["JSON del modelo inválido", () => providerResponse("{invalido")],
    ["categoría inválida", () => providerResponse(JSON.stringify({ ...result, category: "taxi" }))],
    ["prioridad inválida", () => providerResponse(JSON.stringify({ ...result, priority: "urgente" }))],
    ["campo ausente", () => providerResponse(JSON.stringify({ category: "transporte" }))],
    ["campo adicional", () => providerResponse(JSON.stringify({ ...result, explanation: "texto" }))],
  ])("responde 503 ante %s sin escribir en BD", async (_label, makeResponse) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const existing = await prisma.request.create({
      data: {
        guestName: "Nombre ficticio", room: "101", description: "Solicita toallas.",
        category: "limpieza", priority: "baja",
      },
    });
    fetchMock.mockResolvedValueOnce(makeResponse());
    const response = await request(app).post("/api/ai/classify").send({ description }).expect(503);
    expectUnavailable(response.body);
    expect(await prisma.request.findMany()).toEqual([existing]);
    expect(log).toHaveBeenCalledOnce();
  });

  it.each([401, 429, 500])("registra el estado HTTP %i sin detalles del proveedor", async (status) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockResolvedValueOnce(new Response("clave-de-prueba y descripción privada", { status }));

    await request(app).post("/api/ai/classify").send({ description }).expect(503);

    expect(log).toHaveBeenCalledExactlyOnceWith("Fallo de clasificación IA:", {
      tipo: "http", estadoHttp: status,
    });
  });

  it("registra una respuesta inválida sin incluir su contenido", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockResolvedValueOnce(providerResponse("clave-de-prueba y descripción privada"));

    await request(app).post("/api/ai/classify").send({ description }).expect(503);

    expect(log).toHaveBeenCalledExactlyOnceWith("Fallo de clasificación IA:", {
      tipo: "respuesta inválida", estadoHttp: 200,
    });
  });

  it("oculta los detalles de fallos de red", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const error = new Error(`clave-de-prueba ${description}`);
    error.name = `clave-de-prueba ${description}`;
    fetchMock.mockRejectedValueOnce(error);

    const response = await request(app).post("/api/ai/classify").send({ description }).expect(503);
    expectUnavailable(response.body);
    expect(log).toHaveBeenCalledExactlyOnceWith("Fallo de clasificación IA:", { tipo: "red" });
  });

  it("cancela la llamada al agotarse el timeout y responde 503", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const timeoutApp = createApp(prisma, undefined, new AiService({
      apiKey: "clave-de-prueba", timeoutMs: 20, fetch: fetchMock,
    }));
    fetchMock.mockImplementationOnce((_url, options) => new Promise((_resolve, reject) => {
      options?.signal?.addEventListener("abort", () => reject(new Error("timeout")), { once: true });
    }));
    const response = await request(timeoutApp).post("/api/ai/classify").send({ description }).expect(503);
    expectUnavailable(response.body);
    expect(log).toHaveBeenCalledExactlyOnceWith("Fallo de clasificación IA:", { tipo: "timeout" });
    expect(fetchMock.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
    expect(await prisma.request.count()).toBe(0);
  });
});

import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import { createPrismaClient } from "../src/config/prisma";

const prisma = createPrismaClient(":memory:");
const app = createApp(prisma);
const validRequest = {
  guestName: "Carlos Méndez",
  room: "304",
  description: "Necesitamos toallas extra.",
  category: "limpieza",
  priority: "media",
};

beforeAll(async () => {
  const migrationsPath = resolve("prisma/migrations");
  const migrations = readdirSync(migrationsPath, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  for (const migration of migrations) {
    const sql = readFileSync(resolve(migrationsPath, migration, "migration.sql"), "utf8");
    for (const statement of sql.split(/;\s*$/m).filter((part) => part.trim())) {
      await prisma.$executeRawUnsafe(statement);
    }
  }
});

beforeEach(async () => {
  await prisma.request.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});

function expectError(body: unknown): void {
  expect(body).toEqual({
    error: expect.any(String),
    details: expect.any(Array),
  });
}

async function createFixture() {
  return prisma.request.create({ data: validRequest });
}

describe("POST /api/requests", () => {
  it("crea una solicitud, recorta textos y aplica el estado predeterminado", async () => {
    const response = await request(app)
      .post("/api/requests")
      .send({
        ...validRequest,
        guestName: "  Carlos Méndez  ",
        room: "  304  ",
        description: "  Necesitamos toallas extra.  ",
      })
      .expect(201);

    expect(response.body).toMatchObject({
      ...validRequest,
      id: expect.any(Number),
      status: "pendiente",
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
    expect(Number.isNaN(Date.parse(response.body.createdAt))).toBe(false);
    expect(Number.isNaN(Date.parse(response.body.updatedAt))).toBe(false);
    expect(await prisma.request.count()).toBe(1);
  });

  it("permite especificar un estado válido", async () => {
    const response = await request(app)
      .post("/api/requests")
      .send({ ...validRequest, status: "resuelta" })
      .expect(201);
    expect(response.body.status).toBe("resuelta");
  });

  it.each([
    ["nombre ausente", { guestName: undefined }],
    ["nombre corto después de recortar", { guestName: " a " }],
    ["habitación vacía", { room: "   " }],
    ["descripción corta", { description: " hola " }],
    ["categoría ausente", { category: undefined }],
    ["categoría inválida", { category: "recepcion" }],
    ["prioridad ausente", { priority: undefined }],
    ["prioridad inválida", { priority: "urgente" }],
    ["estado inválido", { status: "cerrada" }],
    ["estado nulo", { status: null }],
    ["tipo incorrecto", { room: 304 }],
    ["campo desconocido", { id: 8 }],
  ])("rechaza %s", async (_label, changes) => {
    const response = await request(app)
      .post("/api/requests")
      .send({ ...validRequest, ...changes })
      .expect(400);
    expectError(response.body);
    expect(response.body.details.length).toBeGreaterThan(0);
    expect(await prisma.request.count()).toBe(0);
  });

  it.each([
    ["guestName", 60],
    ["room", 8],
    ["description", 512],
  ])("limita %s a %i caracteres", async (field, max) => {
    await request(app)
      .post("/api/requests")
      .send({ ...validRequest, [field]: "a".repeat(max) })
      .expect(201);
    await request(app)
      .post("/api/requests")
      .send({ ...validRequest, [field]: "a".repeat(max + 1) })
      .expect(400);
  });

  it("rechaza JSON malformado con el formato estándar", async () => {
    const response = await request(app)
      .post("/api/requests")
      .set("Content-Type", "application/json")
      .send('{"guestName":')
      .expect(400);
    expectError(response.body);
  });
});

describe("GET /api/requests", () => {
  it("devuelve una lista vacía", async () => {
    const response = await request(app).get("/api/requests").expect(200);
    expect(response.body).toEqual([]);
  });

  it("ordena por fecha descendente y por ID descendente en empates", async () => {
    const older = await prisma.request.create({
      data: { ...validRequest, createdAt: new Date("2025-01-01T00:00:00Z") },
    });
    const newer = await prisma.request.create({
      data: { ...validRequest, createdAt: new Date("2025-02-01T00:00:00Z") },
    });
    const tied = await prisma.request.create({
      data: { ...validRequest, createdAt: new Date("2025-02-01T00:00:00Z") },
    });

    const response = await request(app).get("/api/requests").expect(200);
    expect(response.body.map((item: { id: number }) => item.id)).toEqual([
      tied.id,
      newer.id,
      older.id,
    ]);
  });

  it("filtra por estado, categoría y ambos a la vez", async () => {
    const matching = await prisma.request.create({
      data: { ...validRequest, status: "en_progreso" },
    });
    const otherStatus = await prisma.request.create({ data: validRequest });
    const otherCategory = await prisma.request.create({
      data: { ...validRequest, category: "otro", status: "en_progreso" },
    });

    const byStatus = await request(app)
      .get("/api/requests")
      .query({ status: "en_progreso" })
      .expect(200);
    expect(byStatus.body.map((item: { id: number }) => item.id).sort()).toEqual(
      [matching.id, otherCategory.id].sort(),
    );

    const byCategory = await request(app)
      .get("/api/requests")
      .query({ category: "limpieza" })
      .expect(200);
    expect(byCategory.body.map((item: { id: number }) => item.id).sort()).toEqual(
      [matching.id, otherStatus.id].sort(),
    );

    const combined = await request(app)
      .get("/api/requests")
      .query({ status: "en_progreso", category: "limpieza" })
      .expect(200);
    expect(combined.body.map((item: { id: number }) => item.id)).toEqual([matching.id]);
  });

  it.each([
    "?status=invalido",
    "?category=invalida",
    "?status=",
    "?status=pendiente&status=resuelta",
    "?otro=valor",
  ])("rechaza filtros inválidos: %s", async (query) => {
    const response = await request(app).get(`/api/requests${query}`).expect(400);
    expectError(response.body);
  });
});

describe("GET /api/requests/:id", () => {
  it("devuelve la solicitud existente", async () => {
    const fixture = await createFixture();
    const response = await request(app).get(`/api/requests/${fixture.id}`).expect(200);
    expect(response.body).toMatchObject({ ...validRequest, id: fixture.id });
  });

  it("devuelve 404 para una solicitud inexistente", async () => {
    const response = await request(app).get("/api/requests/12345").expect(404);
    expectError(response.body);
  });
});

describe("PATCH /api/requests/:id", () => {
  it("actualiza parcialmente, recorta y conserva los demás campos", async () => {
    const fixture = await prisma.request.create({
      data: { ...validRequest, updatedAt: new Date("2025-01-01T00:00:00Z") },
    });
    const response = await request(app)
      .patch(`/api/requests/${fixture.id}`)
      .send({ guestName: "  María Pérez  ", status: "en_progreso" })
      .expect(200);

    expect(response.body).toMatchObject({
      ...validRequest,
      id: fixture.id,
      guestName: "María Pérez",
      status: "en_progreso",
    });
    expect(response.body.createdAt).toBe(fixture.createdAt.toISOString());
    expect(Date.parse(response.body.updatedAt)).toBeGreaterThan(fixture.updatedAt.getTime());
  });

  it.each([
    ["cuerpo vacío", {}],
    ["nombre corto", { guestName: "a" }],
    ["habitación vacía", { room: " " }],
    ["descripción corta", { description: "hola" }],
    ["categoría inválida", { category: "otra" }],
    ["prioridad inválida", { priority: "urgente" }],
    ["estado inválido", { status: "cerrada" }],
    ["campo nulo", { room: null }],
    ["campo desconocido", { id: 10 }],
    ["campo válido y desconocido", { status: "resuelta", createdAt: "2025-01-01" }],
  ])("rechaza %s sin modificar la solicitud", async (_label, body) => {
    const fixture = await createFixture();
    const response = await request(app)
      .patch(`/api/requests/${fixture.id}`)
      .send(body)
      .expect(400);
    expectError(response.body);
    expect(await prisma.request.findUnique({ where: { id: fixture.id } })).toEqual(fixture);
  });

  it("devuelve 404 para una solicitud inexistente", async () => {
    const response = await request(app)
      .patch("/api/requests/12345")
      .send({ status: "resuelta" })
      .expect(404);
    expectError(response.body);
  });
});

describe("DELETE /api/requests/:id", () => {
  it("elimina la solicitud y devuelve su ID", async () => {
    const fixture = await createFixture();
    const response = await request(app).delete(`/api/requests/${fixture.id}`).expect(200);
    expect(response.body).toEqual({ deleted: true, id: fixture.id });
    expect(await prisma.request.findUnique({ where: { id: fixture.id } })).toBeNull();
  });

  it("devuelve 404 para una solicitud inexistente", async () => {
    const response = await request(app).delete("/api/requests/12345").expect(404);
    expectError(response.body);
  });
});

describe.each(["get", "patch", "delete"] as const)("IDs inválidos en %s", (method) => {
  it.each(["0", "-1", "1.5", "abc", "2147483648", "999999999999999999999"])(
    "rechaza %s",
    async (id) => {
      const call = request(app)[method](`/api/requests/${id}`);
      const response = await (method === "patch" ? call.send({ status: "resuelta" }) : call).expect(400);
      expectError(response.body);
    },
  );
});

it("no implementa todavía el endpoint de clasificación", async () => {
  const response = await request(app)
    .post("/api/ai/classify")
    .send({ description: "Solicita un taxi" })
    .expect(404);
  expectError(response.body);
  expect(await prisma.request.count()).toBe(0);
});

it("oculta los detalles de errores inesperados", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const failure = vi.spyOn(prisma.request, "findMany").mockRejectedValueOnce(new Error("dato interno"));
  try {
    const response = await request(app).get("/api/requests").expect(500);
    expect(response.body).toEqual({ error: "Error interno del servidor.", details: [] });
  } finally {
    expect(log).toHaveBeenCalledWith("Error interno:", "Error", "");
    expect(JSON.stringify(log.mock.calls)).not.toContain("dato interno");
    failure.mockRestore();
    log.mockRestore();
  }
});

it.each([
  ["cuerpo demasiado grande", 413, "application/json", JSON.stringify({ description: "a".repeat(200000) })],
  ["charset no soportado", 415, "application/json; charset=latin9", "{}"],
])("responde a %s con %i", async (_label, status, contentType, body) => {
  const response = await request(app)
    .post("/api/requests")
    .set("Content-Type", contentType)
    .send(body)
    .expect(status);
  expectError(response.body);
});

it("responde 400 a una URL mal codificada", async () => {
  const response = await request(app).get("/api/requests/%E0%A4%A").expect(400);
  expectError(response.body);
});

it("solo autoriza el origen del frontend", async () => {
  const response = await request(app)
    .get("/api/requests")
    .set("Origin", "http://otro.example")
    .expect(200);
  expect(response.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
});

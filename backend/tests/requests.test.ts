import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import { createPrismaClient } from "../src/config/prisma";
import { RequestService } from "../src/services/request.service";
import { applyMigrations } from "./helpers/database";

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
  await applyMigrations(prisma);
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

  it("normaliza los campos de texto a NFC antes de validar y guardar", async () => {
    const response = await request(app)
      .post("/api/requests")
      .send({
        ...validRequest,
        guestName: `  ${"e\u0301".repeat(60)}  `,
        room: ` ${"e\u0301".repeat(8)} `,
        description: ` ${"e\u0301".repeat(512)} `,
      })
      .expect(201);

    const expected = {
      guestName: "é".repeat(60),
      room: "é".repeat(8),
      description: "é".repeat(512),
    };
    expect(response.body).toMatchObject(expected);
    expect(await prisma.request.findUnique({ where: { id: response.body.id } })).toMatchObject(expected);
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
    expect(response.body).toEqual({ items: [], page: 1, pageSize: 6, total: 0, totalPages: 0 });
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
    expect(response.body.items.map((item: { id: number }) => item.id)).toEqual([
      tied.id,
      newer.id,
      older.id,
    ]);
  });

  it("devuelve los mismos campos y fechas que el detalle", async () => {
    const fixture = await createFixture();
    const list = await request(app).get("/api/requests").expect(200);
    const detail = await request(app).get(`/api/requests/${fixture.id}`).expect(200);

    expect(list.body.items).toEqual([detail.body]);
    expect(list.body.items[0].createdAt).toBe(fixture.createdAt.toISOString());
    expect(list.body.items[0].updatedAt).toBe(fixture.updatedAt.toISOString());
  });

  it("conserva las fechas almacenadas con el formato predeterminado de SQLite", async () => {
    await prisma.$executeRaw`
      INSERT INTO "Request" ("guestName", "room", "description", "category", "priority", "updatedAt")
      VALUES ('Prueba', '101', 'Descripción', 'otro', 'baja', CURRENT_TIMESTAMP)
    `;
    const list = await request(app).get("/api/requests").expect(200);
    const detail = await request(app).get(`/api/requests/${list.body.items[0].id}`).expect(200);

    expect(list.body.items).toEqual([detail.body]);
  });

  it.each([
    ["entero", 1735689600000],
    ["ISO sin zona horaria", "2025-01-01T00:00:00"],
    ["ISO con zona horaria", "2025-01-01T00:00:00+02:00"],
  ])("conserva las fechas en formato %s", async (_label, date) => {
    await prisma.$executeRaw`
      INSERT INTO "Request" ("guestName", "room", "description", "category", "priority", "createdAt", "updatedAt")
      VALUES ('Prueba', '101', 'Descripción', 'otro', 'baja', ${date}, ${date})
    `;
    const list = await request(app).get("/api/requests").expect(200);
    const detail = await request(app).get(`/api/requests/${list.body.items[0].id}`).expect(200);

    expect(list.body.items).toEqual([detail.body]);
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
    expect(byStatus.body.items.map((item: { id: number }) => item.id).sort()).toEqual(
      [matching.id, otherCategory.id].sort(),
    );

    const byCategory = await request(app)
      .get("/api/requests")
      .query({ category: "limpieza" })
      .expect(200);
    expect(byCategory.body.items.map((item: { id: number }) => item.id).sort()).toEqual(
      [matching.id, otherStatus.id].sort(),
    );

    const combined = await request(app)
      .get("/api/requests")
      .query({ status: "en_progreso", category: "limpieza" })
      .expect(200);
    expect(combined.body.items.map((item: { id: number }) => item.id)).toEqual([matching.id]);
  });

  it("pagina el conjunto completo en orden estable y conserva los totales fuera de rango", async () => {
    const fixtures = [];
    for (let i = 0; i < 13; i++) {
      fixtures.push(await prisma.request.create({
        data: { ...validRequest, createdAt: new Date("2025-02-01T00:00:00Z") },
      }));
    }
    const expectedIds = fixtures.map((item) => item.id).reverse();
    for (const [page, expected] of [
      [1, expectedIds.slice(0, 6)],
      [2, expectedIds.slice(6, 12)],
      [3, expectedIds.slice(12)],
      [4, []],
    ] as const) {
      const response = await request(app).get("/api/requests").query({ page }).expect(200);
      expect(response.body).toMatchObject({ page, pageSize: 6, total: 13, totalPages: 3 });
      expect(response.body.items.map((item: { id: number }) => item.id)).toEqual(expected);
    }

    const largestPage = await request(app).get("/api/requests")
      .query({ page: String(Number.MAX_SAFE_INTEGER), pageSize: 50 }).expect(200);
    expect(largestPage.body).toEqual({
      items: [], page: Number.MAX_SAFE_INTEGER, pageSize: 50, total: 13, totalPages: 1,
    });
    const single = await request(app).get("/api/requests").query({ pageSize: 1 }).expect(200);
    expect(single.body).toMatchObject({ page: 1, pageSize: 1, total: 13, totalPages: 13 });
    expect(single.body.items).toHaveLength(1);
  });

  it("busca parcialmente en los tres campos y combina búsqueda y filtros antes de paginar", async () => {
    const name = await prisma.request.create({
      data: { ...validRequest, guestName: "ANA Sol", room: "101", description: "Servicio normal", status: "resuelta" },
    });
    const room = await prisma.request.create({
      data: { ...validRequest, guestName: "Otra Persona", room: "ANA-2", description: "Servicio normal", status: "resuelta" },
    });
    const description = await prisma.request.create({
      data: { ...validRequest, guestName: "Otra Persona", room: "102", description: "Necesito una BANANA", status: "resuelta" },
    });
    await prisma.request.create({
      data: { ...validRequest, guestName: "Ana Extra", category: "otro", status: "resuelta" },
    });
    await prisma.request.create({
      data: { ...validRequest, guestName: "Ana Pendiente", status: "pendiente" },
    });

    const response = await request(app).get("/api/requests")
      .query({ search: "  aNa  ", status: "resuelta", category: "limpieza", pageSize: 2 }).expect(200);
    expect(response.body).toMatchObject({ page: 1, pageSize: 2, total: 3, totalPages: 2 });
    expect(response.body.items.map((item: { id: number }) => item.id)).toEqual([description.id, room.id]);
    const second = await request(app).get("/api/requests")
      .query({ search: "aNa", status: "resuelta", category: "limpieza", pageSize: 2, page: 2 }).expect(200);
    expect(second.body.items.map((item: { id: number }) => item.id)).toEqual([name.id]);
    expect(second.body.total).toBe(3);
  });

  it("distingue tildes y mayúsculas acentuadas, pero ignora mayúsculas ASCII", async () => {
    const accented = await prisma.request.create({ data: { ...validRequest, guestName: "Méndez" } });
    const uppercaseAccent = await prisma.request.create({ data: { ...validRequest, guestName: "MÉNDEZ" } });
    const plain = await prisma.request.create({ data: { ...validRequest, guestName: "Mendez" } });
    for (const [search, expected] of [["MENDEZ", plain.id], ["mÉndez", uppercaseAccent.id], ["MÉNDEZ", uppercaseAccent.id], ["méndez", accented.id]] as const) {
      const response = await request(app).get("/api/requests").query({ search }).expect(200);
      expect(response.body.items.map((item: { id: number }) => item.id)).toEqual([expected]);
    }
  });

  it("normaliza la búsqueda y encuentra texto NFC en los tres campos", async () => {
    const created = await request(app).post("/api/requests").send({
      ...validRequest,
      guestName: "Me\u0301ndez",
      room: "A\u0301-1",
      description: "Solicita cafe\u0301 caliente",
    }).expect(201);

    for (const search of ["Méndez", "Me\u0301ndez", "A\u0301-1", "cafe\u0301"]) {
      const response = await request(app).get("/api/requests").query({ search }).expect(200);
      expect(response.body.items.map((item: { id: number }) => item.id)).toEqual([created.body.id]);
    }
    const unaccented = await request(app).get("/api/requests").query({ search: "Mendez" }).expect(200);
    expect(unaccented.body.items).toEqual([]);
    await request(app).get("/api/requests").query({ search: "e\u0301".repeat(60) }).expect(200);
    await request(app).get("/api/requests").query({ search: "e\u0301".repeat(61) }).expect(400);
  });

  it.each(["%", "_", "\\"])("busca el carácter especial %s literalmente", async (search) => {
    const matching = await prisma.request.create({
      data: { ...validRequest, description: `Texto con ${search} literal` },
    });
    await prisma.request.create({ data: { ...validRequest, description: "Texto sin caracter especial" } });
    const response = await request(app).get("/api/requests").query({ search }).expect(200);
    expect(response.body.items.map((item: { id: number }) => item.id)).toEqual([matching.id]);
  });

  it("considera la búsqueda vacía como ausente y aplica el límite tras recortar", async () => {
    await createFixture();
    for (const search of ["", "   "]) {
      const response = await request(app).get("/api/requests").query({ search }).expect(200);
      expect(response.body.total).toBe(1);
    }
    await request(app).get("/api/requests").query({ search: ` ${"a".repeat(60)} ` }).expect(200);
    await request(app).get("/api/requests").query({ search: "a".repeat(61) }).expect(400);
  });

  it("trata las expresiones SQL en la búsqueda como texto", async () => {
    await createFixture();
    const response = await request(app).get("/api/requests")
      .query({ search: "' OR 1=1 --" }).expect(200);
    expect(response.body).toEqual({ items: [], page: 1, pageSize: 6, total: 0, totalPages: 0 });
  });

  it.each([
    "?status=invalido",
    "?category=invalida",
    "?status=",
    "?status=pendiente&status=resuelta",
    "?otro=valor",
    "?search=a&search=b",
    "?page=",
    "?page=0",
    "?page=-1",
    "?page=1.5",
    "?page=1e2",
    "?page=9007199254740992",
    "?page=1&page=2",
    "?pageSize=",
    "?pageSize=0",
    "?pageSize=51",
    "?pageSize=-1",
    "?pageSize=1.5",
    "?pageSize=1&pageSize=2",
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

  it("normaliza los campos de texto al actualizar", async () => {
    const fixture = await createFixture();
    const response = await request(app)
      .patch(`/api/requests/${fixture.id}`)
      .send({ guestName: "Jose\u0301", room: "A\u0301-1", description: "Solicita cafe\u0301" })
      .expect(200);
    const expected = { guestName: "José", room: "Á-1", description: "Solicita café" };
    expect(response.body).toMatchObject(expected);
    expect(await prisma.request.findUnique({ where: { id: fixture.id } })).toMatchObject(expected);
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

it("oculta los detalles de errores inesperados", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const failure = vi.spyOn(RequestService.prototype, "list").mockRejectedValueOnce(new Error("dato interno"));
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

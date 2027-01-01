import { Prisma, PrismaClient } from "../../generated/prisma/client";
import type { Request } from "../../generated/prisma/client";
import type {
  CreateRequest,
  RequestFilters,
  UpdateRequest,
} from "../schemas/request.schema";

type RawRequest = Omit<Request, "createdAt" | "updatedAt"> & {
  createdAt: string;
  updatedAt: string;
};

function parseStoredDate(value: string): Date {
  // SQLite puede guardar milisegundos o texto sin zona; Prisma los interpreta en UTC.
  const iso = value.replace(" ", "T");
  const date = /^-?\d+$/.test(value)
    ? new Date(Number(value))
    : new Date(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(iso) ? iso : `${iso}Z`);
  if (Number.isNaN(date.getTime())) throw new Error("Fecha inválida en la base de datos.");
  return date;
}

function buildWhere(filters: RequestFilters): Prisma.Sql {
  const conditions: Prisma.Sql[] = [];
  if (filters.status !== undefined) conditions.push(Prisma.sql`"status" = ${filters.status}`);
  if (filters.category !== undefined) conditions.push(Prisma.sql`"category" = ${filters.category}`);
  if (filters.search) {
    // SQLite lower() convierte ASCII sin alterar los caracteres acentuados; instr() no usa comodines.
    conditions.push(Prisma.sql`(
      instr(lower("guestName"), lower(${filters.search})) > 0 OR
      instr(lower("room"), lower(${filters.search})) > 0 OR
      instr(lower("description"), lower(${filters.search})) > 0
    )`);
  }
  return conditions.length > 0
    ? Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}`
    : Prisma.empty;
}

export class RequestService {
  constructor(private readonly prisma: PrismaClient) {}

  async list(filters: RequestFilters) {
    const where = buildWhere(filters);
    const [{ total: count }] = await this.prisma.$queryRaw<[{ total: bigint }]>`
      SELECT COUNT(*) AS total FROM "Request" ${where}
    `;
    const total = Number(count);
    const totalPages = Math.ceil(total / filters.pageSize);
    // Evita calcular un desplazamiento enorme para páginas fuera de rango.
    const items = filters.page <= totalPages
      ? (await this.prisma.$queryRaw<RawRequest[]>`
          SELECT "id", "guestName", "room", "description", "category", "priority", "status",
            CAST("createdAt" AS TEXT) AS "createdAt", CAST("updatedAt" AS TEXT) AS "updatedAt"
          FROM "Request" ${where}
          ORDER BY "Request"."createdAt" DESC, "Request"."id" DESC
          LIMIT ${filters.pageSize} OFFSET ${(filters.page - 1) * filters.pageSize}
        `).map((item) => ({
          ...item,
          createdAt: parseStoredDate(item.createdAt),
          updatedAt: parseStoredDate(item.updatedAt),
        }))
      : [];

    return { items, page: filters.page, pageSize: filters.pageSize, total, totalPages };
  }

  find(id: number) {
    return this.prisma.request.findUnique({ where: { id } });
  }

  create(data: CreateRequest) {
    return this.prisma.request.create({ data });
  }

  update(id: number, data: UpdateRequest) {
    return this.prisma.request.update({
      where: { id },
      data: {
        ...(data.guestName !== undefined && { guestName: data.guestName }),
        ...(data.room !== undefined && { room: data.room }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.category !== undefined && { category: data.category }),
        ...(data.priority !== undefined && { priority: data.priority }),
        ...(data.status !== undefined && { status: data.status }),
      },
    });
  }

  delete(id: number) {
    return this.prisma.request.delete({ where: { id } });
  }
}

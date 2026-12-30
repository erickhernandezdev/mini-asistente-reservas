import { PrismaClient } from "../../generated/prisma/client";
import type {
  CreateRequest,
  RequestFilters,
  UpdateRequest,
} from "../schemas/request.schema";

export class RequestService {
  constructor(private readonly prisma: PrismaClient) {}

  list(filters: RequestFilters) {
    return this.prisma.request.findMany({
      where: {
        ...(filters.status !== undefined && { status: filters.status }),
        ...(filters.category !== undefined && { category: filters.category }),
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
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

import "dotenv/config";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../generated/prisma/client";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("Falta la variable de entorno DATABASE_URL.");
}

const prisma = new PrismaClient({
  adapter: new PrismaBetterSqlite3({ url: databaseUrl }),
});

async function main(): Promise<void> {
  const inserted = await prisma.$transaction(async (transaction) => {
    if ((await transaction.request.count()) > 0) {
      return false;
    }

    await transaction.request.createMany({
      data: [
        {
          guestName: "Ana Ejemplo",
          room: "101",
          description: "Solicita toallas adicionales para la habitación.",
          category: "limpieza",
          priority: "media",
        },
        {
          guestName: "Luis Ejemplo",
          room: "203",
          description: "Solicita una reserva para cenar esta noche.",
          category: "restaurante",
          priority: "baja",
          status: "en_progreso",
        },
        {
          guestName: "Marta Ejemplo",
          room: "304",
          description: "Necesita un taxi al aeropuerto cuanto antes.",
          category: "transporte",
          priority: "alta",
          status: "pendiente",
        },
        {
          guestName: "Pedro Ejemplo",
          room: "405",
          description: "Solicita información sobre actividades locales.",
          category: "otro",
          priority: "baja",
          status: "resuelta",
        },
        {
          guestName: "Lucía Ejemplo",
          room: "106",
          description: "Solicita limpieza adicional en la habitación.",
          category: "limpieza",
          priority: "alta",
          status: "en_progreso",
        },
        {
          guestName: "Sofía Ejemplo",
          room: "207",
          description: "Consulta las opciones de desayuno disponibles.",
          category: "restaurante",
          priority: "media",
          status: "resuelta",
        },
      ],
    });

    return true;
  });

  console.log(
    inserted
      ? "Se han creado seis solicitudes de ejemplo."
      : "Ya existen solicitudes; no se han modificado los datos.",
  );
}

main()
  .catch((error: unknown) => {
    console.error("No se pudo completar el seed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

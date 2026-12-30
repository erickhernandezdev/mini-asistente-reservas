# mini-asistente-reservas

## Base de datos de desarrollo

El backend utiliza Prisma 7 y SQLite. Para preparar la base desde cero:

1. Instala las dependencias con `npm install` dentro de `backend/`.
2. Copia `backend/.env.example` a `backend/.env` y configura las variables. Para una base local, puedes usar `DATABASE_URL="file:./dev.db"`. Define `PORT` según el puerto deseado y deja `LLM_API_KEY` vacío si todavía no está disponible.
3. Desde `backend/`, ejecuta:

   ```sh
   npx prisma migrate dev
   npx prisma generate
   npx prisma db seed
   ```

Prisma carga las variables de `backend/.env`. El seed es opcional: añade seis solicitudes ficticias únicamente si la tabla está vacía. Si ya hay solicitudes, no inserta ni borra datos. La base local y el cliente generado no se incluyen en Git.

Los valores permitidos de categoría, prioridad y estado se validarán en la API; el esquema SQLite los almacena como texto.

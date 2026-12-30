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

Los valores permitidos de categoría, prioridad y estado se validan en la API; el esquema SQLite los almacena como texto.

## API de solicitudes

Con la base de datos configurada y migrada, inicia el servidor desde `backend/`:

```sh
npm run dev
```

La URL local predeterminada es `http://localhost:3000/api`; `PORT` permite cambiar el puerto.

Por seguridad, el servidor escucha solo en `127.0.0.1` (`HOST`) y el navegador solo puede llamarlo desde `http://localhost:5173` (`CORS_ORIGIN`). Para acceder desde otros equipos hay que cambiar ambos y restringir el acceso con el firewall: la API no tiene autenticación y CORS no bloquea peticiones hechas fuera del navegador.

El CRUD ofrece:

- `GET /requests`: lista las solicitudes; admite los filtros `status` y `category`.
- `GET /requests/:id`: obtiene una solicitud.
- `POST /requests`: crea una solicitud.
- `PATCH /requests/:id`: actualiza uno o más campos.
- `DELETE /requests/:id`: elimina una solicitud.

Los contratos y valores permitidos están en `SPEC.md`. El endpoint de clasificación con IA aún no está implementado.

Para ejecutar las pruebas de integración del CRUD desde `backend/`:

```sh
npm test
```

Las pruebas usan SQLite en memoria y no utilizan la base local ni las credenciales del proyecto.

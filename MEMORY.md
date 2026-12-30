## Estado actual

- Bloques DB y API CRUD completos (Prisma 7 + SQLite, Zod, pruebas en memoria); el seed solo inserta si la tabla está vacía.
- Sin autenticación, la API se limita por defecto a `HOST=127.0.0.1` y `CORS_ORIGIN=http://localhost:5173`; los errores 500 se registran sin mensaje ni traza para no exponer datos de huéspedes.
- Siguiente bloque: clasificación con IA y sus pruebas (aún sin implementar).

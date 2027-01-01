## Estado actual

- Bloques DB y API CRUD completos (Prisma 7 + SQLite, Zod, pruebas en memoria); el seed solo inserta si la tabla está vacía.
- Sin autenticación, la API se limita por defecto a `HOST=127.0.0.1` y `CORS_ORIGIN=http://localhost:5173`; los errores 500 se registran sin mensaje ni traza para no exponer datos de huéspedes.
- Clasificación con IA y pruebas completas: OpenRouter, modelo configurable `nvidia/nemotron-3.5-super-vl:free` por defecto, timeout de 10 s y validación Zod sin escritura en BD.
- El prompt define las categorías con ejemplos; averías y reparaciones de mantenimiento se clasifican como `otro`.
- Proyecto demo sin datos reales: el formulario debe indicar que es un entorno de prueba y que no se deben ingresar datos personales reales.
- Backend de búsqueda y paginación probado: normaliza texto a NFC y consulta conteo y elementos por separado (pueden diferir ante escrituras concurrentes); queda pendiente adaptar el frontend al objeto paginado.
- Frontend de Recepción con CRUD y filtros, validación Zod, `PATCH` de campos modificados y tiempos límite; la IA es opcional y se cancela al descartar o enviar el formulario.

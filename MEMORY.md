## Estado actual

- Bloque de base de datos implementado con Prisma 7 y SQLite: modelo `Request`, migración inicial y seed de seis solicitudes ficticias.
- El seed solo inserta datos si la tabla está vacía; no modifica solicitudes existentes.
- Cliente, migración y seed verificados con bases temporales; TypeScript compila sin errores. La base local debe prepararse siguiendo el README.
- Las pruebas de integración se implementarán con los endpoints HTTP en el siguiente bloque.

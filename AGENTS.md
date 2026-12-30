# AGENTS.md — Mini asistente de reservas

## 1. Contexto y alcance

Aplicación interna para Recepción de un hotel que gestiona solicitudes de huéspedes con apoyo de IA para clasificar y priorizar antes de guardar.

- **Fuente de verdad:** Leer `SPEC.md` (esquema Prisma, contratos JSON y flujo UI) y `MEMORY.md` (estado y decisiones previas) antes de implementar.
- **Fuera de alcance:** No implementar vista de huéspedes, login, autenticación ni roles.

## 2. Stack y estructura

- `backend/`: Express + TypeScript + **Prisma 7** (`7.10.1`) + SQLite + Zod + Vitest + Supertest.
  - En `src/`: `config/`, `schemas/`, `routes/`, `controllers/`, `services/`, `middlewares/`, separando `app.ts` (exportable para Supertest) de `server.ts`.
  - Además: `prisma/` (`schema.prisma`, `migrations/`, `seed.ts`) y `tests/`.
- `frontend/`: React + TypeScript + Vite + ESLint.
  - En `src/`: `components/`, `services/`, `types/`, `pages/`, `main.tsx` y `App.tsx`.
- Raíz: `SPEC.md`, `MEMORY.md`, `METODO.md`, `opencode.json`, `.opencode/commands/`.

## 3. Comandos frecuentes

- **Backend (`cd backend`):** `npm run dev` | `npx prisma migrate dev` | `npx prisma generate` | `npx prisma db seed` | `npm test` | `npx tsc --noEmit`
- **Frontend (`cd frontend`):** `npm run dev` | `npm run lint` | `npm run build`

## 4. Convenciones

- **TypeScript estricto:** evitar `any`; inferir tipos desde Zod (`z.infer`) y `@prisma/client`.
- **Validación:** usar **Zod** para todos los inputs HTTP y la salida JSON del LLM.
- **IA desacoplada:** `POST /api/ai/classify` solo analiza texto y devuelve `{ category, priority }` sin guardar en BD; devolver `503` si falla el LLM, hay timeout o falta `LLM_API_KEY`.
- **Frontend no bloqueante:** Categoría y Prioridad siempre visibles y editables; la IA autocompleta con `"Sugerido por IA"` y su fallo nunca bloquea el guardado manual.
- **Idioma:** UI, valores de enum (`limpieza`, `restaurante`, `transporte`, `otro`, `baja`, `media`, `alta`) y docs en español. Código y campos de BD/API en inglés (`camelCase`).

## 5. Flujo de trabajo y pruebas

- Trabajar por bloques pequeños: **DB → API + Tests CRUD → IA + Tests IA → Frontend**.
- Implementar pruebas de integración para los endpoints HTTP del backend (Vitest + Supertest sobre `:memory:`, mockeando el LLM).
- **Actualizar `MEMORY.md` automáticamente** solo al cerrar un bloque completo o ante una decisión técnica relevante (máximo 1–2 bullets concisos, reemplazando información obsoleta en lugar de acumular historial). Si algo pasa a ser regla permanente, proponer moverlo a `AGENTS.md`.
- Si detectas una mejora clara de arquitectura o una alternativa más simple respecto a `AGENTS.md`/`SPEC.md`, **propónmela antes de implementar** y espera mi aprobación.

## 6. Seguridad y restricciones

- El agente no debe leer, imprimir, modificar ni commitear `backend/.env` (ni guardar secretos/datos personales en `MEMORY.md`). Sin embargo, el proyecto si utiliza y carga el .env para obtener las credenciales. El agente debe usar `backend/.env.example` solo con nombres de variables y valores vacíos. En caso de requerirlo, el agente puede utilizar una DATABASE_URL temporal para comandos de verificación.
- **NUNCA** exponer `LLM_API_KEY` ni llamar al LLM desde el frontend.
- **NUNCA** ejecutar `git commit` ni `git push` sin confirmación explícita.
- Mantener los cambios acotados a la tarea pedida; sin refactors no solicitados.

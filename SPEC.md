# SPEC.md — Mini asistente de reservas

## 1. Objetivo

Aplicación interna para el personal de **Recepción** de un hotel que permite registrar, filtrar, actualizar y eliminar solicitudes de huéspedes, incorporando un asistente de IA que sugiere **categoría** y **prioridad** antes de guardar.

- **Sin** vista de huéspedes, autenticación, login ni roles.
- La IA **solo sugiere**; la decisión final y el guardado siempre los hace Recepción.

## 2. Modelo de datos (Prisma 7 + SQLite)

### Valores permitidos

Como SQLite no soporta enums nativos en todos los flujos de Prisma, se modelan como `String` validados en la API con **Zod**:

- **`category`:** `"limpieza"` | `"restaurante"` | `"transporte"` | `"otro"`
- **`priority`:** `"baja"` | `"media"` | `"alta"`
- **`status`:** `"pendiente"` | `"en_progreso"` | `"resuelta"` *(default: `"pendiente"`)*

### `prisma/schema.prisma`

```prisma
model Request {
  id          Int      @id @default(autoincrement())
  guestName   String
  room        String
  description String
  category    String
  priority    String
  status      String   @default("pendiente")
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
}
```

### Seed opcional (`prisma/seed.ts`)

5–6 solicitudes de ejemplo cubriendo distintas categorías, prioridades y estados para poblar el dashboard en desarrollo.

## 3. Contratos de la API REST

Base URL local: `http://localhost:3000/api` (configurable por entorno).

Formato estándar de error:

```json
{
  "error": "Mensaje descriptivo",
  "details": []
}
```

### 3.1 `GET /api/requests`

Lista solicitudes ordenadas por `createdAt` descendente.

- **Query params opcionales:** `status`, `category` (con los valores permitidos).
- **`200 OK`:** Array de solicitudes.
- **`400 Bad Request`:** Si algún filtro tiene un valor inválido.

### 3.2 `GET /api/requests/:id`

Obtiene una solicitud por ID.

- **`200 OK`:** Objeto solicitud.
- **`400 Bad Request`:** Si `id` no es un entero positivo.
- **`404 Not Found`:** Si no existe.

### 3.3 `POST /api/requests`

Crea una nueva solicitud.

- **Body (validado con Zod):**

```json
{
  "guestName": "Carlos Méndez",
  "room": "304",
  "description": "Necesitamos toallas extra y una almohada adicional.",
  "category": "limpieza",
  "priority": "media",
  "status": "pendiente"
}
```

- `guestName`: string no vacío (min 2, max 60 chars, trim).
- `room`: string no vacío (min 1, max 8 chars, trim).
- `description`: string no vacío (min 5, max 512 chars, trim).
- `category`, `priority`: requeridos (valores permitidos).
- `status`: opcional (default `"pendiente"`).
- **`201 Created`:** Objeto solicitud creado con `id`, `createdAt`, `updatedAt`.
- **`400 Bad Request`:** Payload inválido.

### 3.4 `PATCH /api/requests/:id`

Actualiza parcialmente una solicitud existente.

- **Body:** Cualquier subconjunto de `guestName`, `room`, `description`, `category`, `priority`, `status` (al menos 1 campo).
- **`200 OK`:** Objeto solicitud actualizado.
- **`400 Bad Request`:** ID o payload inválido.
- **`404 Not Found`:** Si no existe.

### 3.5 `DELETE /api/requests/:id`

Elimina una solicitud.

- **`200 OK`:** `{ "deleted": true, "id": 1 }`.
- **`400 Bad Request`:** ID inválido.
- **`404 Not Found`:** Si no existe.

### 3.6 `POST /api/ai/classify`

Endpoint **desacoplado**: analiza el texto con el LLM desde el backend y **no escribe en la base de datos**.

- **Request body:**

```json
{
  "description": "El huésped solicita un taxi hacia el aeropuerto en 20 minutos."
}
```

- **`200 OK`:**

```json
{
  "category": "transporte",
  "priority": "alta"
}
```

- La salida del LLM **siempre** se valida con Zod antes de responder.
- **`400 Bad Request`:** Si falta `description` o está vacía / demasiado corta.
- **`503 Service Unavailable`:** Si falta `LLM_API_KEY`, el proveedor falla, hay timeout o la salida no pasa Zod.

## 4. Variables de entorno (`backend/.env.example`)

- Mínimas requeridas: `PORT`, `DATABASE_URL` (ej. `"file:./dev.db"`) y `LLM_API_KEY` (vacío en `.env.example`).
- `HOST` (por defecto `127.0.0.1`) y `CORS_ORIGIN` (por defecto `http://localhost:5173`): figuran en `.env.example`; si están vacías se usa el valor por defecto.
- Variables adicionales del proveedor LLM (ej. modelo, timeout) las definirá la implementación según el servicio elegido y se documentarán en `backend/.env.example`.
- El servidor debe arrancar normalmente aunque `LLM_API_KEY` esté vacío; solo `POST /api/ai/classify` responderá `503`.

## 5. Flujo de UI (Frontend)

### Dashboard de Recepción (`DashboardPage`)

- **Filtros:** Selectores para filtrar por `status` (Todos / Pendiente / En progreso / Resuelta) y `category` (Todas / Limpieza / Restaurante / Transporte / Otro).
- **Listado (`RequestList`):** Muestra `guestName`, `room`, `description`, badges de `category`, `priority` y `status`, fecha y acciones **Editar** y **Eliminar**.
- **Escritorio:** dos columnas, con el formulario siempre visible a la izquierda y el listado ligeramente más ancho a la derecha. El formulario está en modo creación por defecto, sin botón adicional de nueva solicitud.
- **Móvil:** se muestra el listado y el botón **Crear solicitud**; crear y editar abren `RequestForm` en un modal.
- Al editar, el formulario carga los datos de la solicitud; **Guardar cambios** abre una confirmación antes de actualizar. Eliminar también requiere confirmación en un modal.
- La solicitud en edición se identifica en su card y en el formulario; se indican los cambios sin guardar y se puede cancelar la edición tanto junto al título en escritorio como al final del formulario.
- Si hay cambios sin guardar, se solicita confirmación antes de descartarlos.
- Las ediciones envían únicamente los campos modificados; si no hay cambios, no se realiza un `PATCH`. Cambios concurrentes sobre un mismo campo pueden sobrescribirse.
- Si una operación supera el tiempo de espera, se actualiza el listado y se advierte que podría completarse más tarde. En móvil se puede consultar el listado sin descartar el formulario.

### Formulario de creación / edición (`RequestForm`)

- Campos: `guestName`, `room`, `description`, **`category`**, **`priority`** y `status` (default `"pendiente"`).
- **`category` y `priority` están siempre visibles y editables.**
- Botón **"Sugerir con IA"**:
  1. Valida que `description` tenga entre 5 y 512 caracteres tras recortar espacios; si no, avisa sin llamar a la API.
  2. Llama a `POST /api/ai/classify` y muestra estado de carga (deshabilitando el botón mientras responde).
  3. **Éxito:** Autocompleta `category` y `priority` con la etiqueta **"Sugerido por IA"**, permitiendo editarlos antes de guardar.
  4. **Error (`503` / timeout / red):** Muestra un aviso discreto y **permite guardar manualmente sin bloquear el formulario**.
  5. Si cambia la descripción, categoría o prioridad, o se envía o cierra el formulario, se cancela la espera de la sugerencia y se ignoran respuestas anteriores.

## 6. Criterios de pruebas (Vitest + Supertest)

Ejecutadas contra SQLite en memoria (`:memory:`), sin tocar `dev.db` ni llamar al LLM real:

- **CRUD (`/api/requests`):**
  - `POST`: `201` válido, `400` inválido.
  - `GET`: `200` listado y filtros (`status`/`category`), `400` filtro inválido.
  - `GET /:id`: `200` existente, `404` inexistente, `400` ID inválido.
  - `PATCH /:id`: `200` válido, `404` inexistente, `400` inválido.
  - `DELETE /:id`: `200` existente, `404` inexistente.
- **IA (`/api/ai/classify`) con LLM mockeado:**
  - `200` con `{ category, priority }` válidos (sin escribir en BD).
  - `400` con `description` vacía.
  - `503` si falta `LLM_API_KEY`, el LLM falla, hace timeout o devuelve JSON inválido.

## 7. Criterios de finalización

- [ ] `schema.prisma`, migraciones en `prisma/migrations/` y `seed.ts` corren limpio en SQLite desde cero.
- [ ] CRUD completo y `POST /api/ai/classify` cumplen sus contratos y validaciones Zod.
- [ ] Frontend funcional con filtros, formulario no bloqueante, sugerencia de IA y fallback manual.
- [ ] `npm test` en verde, `npx tsc --noEmit` sin errores y `npm run build` / `npm run lint` limpios.
- [ ] `backend/.env` fuera de Git, `backend/.env.example` actualizado, `README.md` y `METODO.md` completos.

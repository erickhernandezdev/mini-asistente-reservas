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

Lista solicitudes ordenadas por `createdAt` descendente y, en caso de empate, por `id` descendente. La búsqueda, los filtros y la paginación se aplican en el servidor, sobre el conjunto completo de solicitudes.

- **Query params opcionales:**
  - `status`, `category`: filtros con los valores permitidos; se combinan entre sí.
  - `search`: texto de hasta 60 caracteres tras recortar espacios y normalizar a Unicode NFC. Busca una coincidencia parcial en `guestName`, `room` **o** `description`; vacío o compuesto solo por espacios equivale a no buscar. La búsqueda ignora mayúsculas/minúsculas ASCII, pero respeta tildes y diferencias de mayúsculas acentuadas: `Mendez` no coincide con `Méndez`. Se combina con los filtros de estado y categoría.
  - `page`: entero positivo entre 1 y `9007199254740991` (`Number.MAX_SAFE_INTEGER`); por defecto `1`.
  - `pageSize`: entero entre 1 y 50; por defecto `6`.
- **`200 OK`:** Objeto paginado; `total` cuenta todas las coincidencias antes de paginar y `totalPages` es `ceil(total / pageSize)`. Una página fuera de rango devuelve `items` vacío, la página solicitada y los totales reales. Si no hay resultados, `total` y `totalPages` son `0`.
- El conteo y los elementos se consultan por separado: una escritura concurrente puede causar una diferencia temporal entre `total` e `items`.

```json
{
  "items": [],
  "page": 1,
  "pageSize": 6,
  "total": 0,
  "totalPages": 0
}
```

- **`400 Bad Request`:** Si un filtro o parámetro de paginación es inválido, o la búsqueda supera el máximo permitido.
- Este objeto reemplaza el array anterior: el frontend debe adaptarse al nuevo contrato.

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
- `guestName`, `room` y `description` se normalizan a Unicode NFC tras recortar espacios y antes de validar su longitud, tanto al crear como al actualizar. Los registros anteriores no se normalizan automáticamente y pueden requerir una actualización para que la búsqueda coincida con texto equivalente.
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
- `description` se recorta y se normaliza a Unicode NFC antes de validar su longitud.
- **`503 Service Unavailable`:** Si falta `LLM_API_KEY`, el proveedor falla, hay timeout o la salida no pasa Zod.

## 4. Variables de entorno (`backend/.env.example`)

- Mínimas requeridas: `PORT`, `DATABASE_URL` (ej. `"file:./dev.db"`) y `LLM_API_KEY` (vacío en `.env.example`).
- `HOST` (por defecto `127.0.0.1`) y `CORS_ORIGIN` (por defecto `http://localhost:5173`): figuran en `.env.example`; si están vacías se usa el valor por defecto.
- Variables adicionales del proveedor LLM (ej. modelo, timeout) las definirá la implementación según el servicio elegido y se documentarán en `backend/.env.example`.
- El servidor debe arrancar normalmente aunque `LLM_API_KEY` esté vacío; solo `POST /api/ai/classify` responderá `503`.

## 5. Flujo de UI (Frontend)

### Dashboard de Recepción (`DashboardPage`)

- **Filtros y búsqueda:** Selectores para filtrar por `status` (Todos / Pendiente / En progreso / Resuelta) y `category` (Todas / Limpieza / Restaurante / Transporte / Otro), y una barra de búsqueda por nombre del huésped, habitación o descripción. La búsqueda se aplica tras 300 ms sin escribir y se combina con ambos filtros.
- **Limpiar filtros:** Un botón restablece búsqueda, estado y categoría y vuelve a la primera página.
- **Paginación:** Se muestran 6 solicitudes por página, el número de página actual, el total de resultados y controles **Anterior** y **Siguiente**, deshabilitados cuando no corresponda. Cambiar la búsqueda o un filtro vuelve a la primera página. Si no hay coincidencias, se muestra un mensaje claro.
- Tras crear, editar o eliminar se recarga el listado con los filtros activos. Al crear se vuelve a la primera página; la solicitud creada puede no aparecer si no cumple los filtros. Si la página actual deja de existir después de una actualización o eliminación, se navega a la última disponible; si no hay resultados, se muestra la primera página vacía.
- Se cancelan las peticiones de listado anteriores o se ignoran sus respuestas para evitar que una respuesta obsoleta sobrescriba los resultados actuales.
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
  - `GET`: adaptar las pruebas existentes al objeto paginado y verificar búsqueda parcial por nombre, habitación y descripción; combinación con `status` y `category`; espacios, mayúsculas ASCII y tildes según el contrato; orden estable; valores por defecto, límites, páginas sucesivas y fuera de rango, y conjunto vacío. Comprobar `400` para filtros, búsqueda o paginación inválidos.
  - `GET /:id`: `200` existente, `404` inexistente, `400` ID inválido.
  - `PATCH /:id`: `200` válido, `404` inexistente, `400` inválido.
  - `DELETE /:id`: `200` existente, `404` inexistente.
- **IA (`/api/ai/classify`) con LLM mockeado:**
  - `200` con `{ category, priority }` válidos (sin escribir en BD).
  - `400` con `description` vacía.
  - `503` si falta `LLM_API_KEY`, el LLM falla, hace timeout o devuelve JSON inválido.

### Frontend

- Adaptar las pruebas existentes al nuevo contrato y añadir pruebas para búsqueda en los tres campos, combinación y limpieza de filtros, espera de 300 ms, navegación entre páginas, estados vacíos y errores, respuestas obsoletas y actualización del listado tras crear, editar o eliminar. Usar las herramientas de prueba disponibles; si es necesario incorporar alguna, acordarlo antes.
- Verificar además `npm run lint` y `npm run build`.

### División de implementación

1. **Backend:** implementar y probar el nuevo contrato de listado, búsqueda y paginación. Hasta adaptar el frontend, el cambio de array a objeto hace que el listado anterior sea incompatible.
2. **Frontend:** adaptar consumo y validación de la respuesta, incorporar búsqueda, limpieza y paginación, y adaptar y ampliar las pruebas.

## 7. Criterios de finalización

- [ ] `schema.prisma`, migraciones en `prisma/migrations/` y `seed.ts` corren limpio en SQLite desde cero.
- [ ] CRUD completo y `POST /api/ai/classify` cumplen sus contratos y validaciones Zod.
- [ ] Frontend funcional con búsqueda, filtros, limpieza y paginación, formulario no bloqueante, sugerencia de IA y fallback manual.
- [ ] `npm test` en verde, `npx tsc --noEmit` sin errores y `npm run build` / `npm run lint` limpios.
- [ ] `backend/.env` fuera de Git, `backend/.env.example` actualizado, `README.md` y `METODO.md` completos.

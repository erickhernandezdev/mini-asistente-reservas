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

Los contratos y valores permitidos están en `SPEC.md`.

## Clasificación con IA

`POST /api/ai/classify` recibe `{ "description": "Solicita un taxi al aeropuerto." }` y devuelve una sugerencia `{ "category": "transporte", "priority": "alta" }`. La descripción se recorta y debe tener entre 5 y 512 caracteres. El endpoint no crea ni modifica solicitudes; Recepción decide los valores finales al guardarlas.

El backend envía solo la descripción a OpenRouter y valida con Zod la respuesta del modelo. Configura `LLM_API_KEY` con tu clave de OpenRouter. `LLM_MODEL` permite seleccionar otro modelo compatible con salidas estructuradas; si está vacío, se utiliza `nvidia/nemotron-3.5-super-vl:free`. La configuración se carga al arrancar el servidor, por lo que hay que reiniciarlo después de cambiarla. Revisa la compatibilidad, los precios y los límites del modelo antes de cambiarlo; no se cambia automáticamente a modelos de pago.

El servidor arranca sin clave. La clasificación responde `503` si falta la clave, falla el proveedor, se agotan los 10 segundos de espera o la respuesta no es válida; el CRUD continúa disponible. Los modelos gratuitos pueden tener límites de uso o menor disponibilidad.

**Privacidad:** el endpoint gratuito de NVIDIA advierte que registra el uso y que no se deben enviar datos personales ni confidenciales. Úsalo solo con datos ficticios; antes de procesar datos reales, revisa las condiciones de privacidad y elige un proveedor adecuado. Véase la [página del modelo en OpenRouter](https://openrouter.ai/nvidia/nemotron-3.5-super-vl%3Afree).

Para ejecutar las pruebas de integración del CRUD y de IA desde `backend/`:

```sh
npm test
```

Las pruebas usan SQLite en memoria y simulan OpenRouter; no utilizan la base local ni las credenciales del proyecto y no hacen llamadas al LLM.

## Frontend de Recepción

Con el backend en marcha, instala las dependencias y arranca Vite desde `frontend/`:

```sh
npm install
npm run dev
```

Abre `http://localhost:5173`. Por defecto, el frontend se conecta a `http://localhost:3000/api`. Para utilizar otra URL, define `VITE_API_BASE_URL` en el entorno de Vite antes de iniciarlo; el navegador debe poder acceder a esa URL y el backend debe permitir el origen del frontend mediante `CORS_ORIGIN`. No incluyas credenciales en variables `VITE_`, ya que se exponen al navegador.

En escritorio el formulario permanece junto al listado; en móvil se abre en un modal. La IA solo propone valores y su indisponibilidad no impide guardar manualmente. La aplicación es una demo: usa únicamente datos ficticios y no introduzcas datos personales reales.

Para verificar el frontend desde `frontend/`:

```sh
npm run lint
npm run build
```

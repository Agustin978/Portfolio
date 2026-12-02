# Portfolio personal

Sitio público bilingüe (es/en) con proyectos y experiencia laboral, formulario de contacto, iconos de redes y panel de administración privado. Todo sobre servicios gratuitos. Trabajo por fases; ver la lista al final.

## Stack (versiones fijadas, no cambiar)

- Monorepo con npm workspaces: `client/` y `server/`. TypeScript 6 (`typescript@6`, NO la 7: typescript-eslint no la soporta todavía).
- Cliente: React 19, Vite 8, Tailwind CSS 4 con `@tailwindcss/vite` (sin `tailwind.config.js`), `react-router` 8 (paquete `react-router`, no `react-router-dom`), `@tanstack/react-query`, i18next + react-i18next + i18next-browser-languagedetector, react-hook-form + @hookform/resolvers + zod.
- Servidor: Express 5, Zod 4, Prisma línea 7 (`prisma@7`, `@prisma/client@7`, `@prisma/adapter-pg@7`, `pg`; NO Prisma 8), argon2, jsonwebtoken, cookie-parser, helmet, cors, express-rate-limit, multer, sharp, cloudinary, resend, dotenv.
- Herramientas: Vitest + supertest (servidor), Vitest + jsdom + Testing Library (cliente), ESLint + typescript-eslint, Prettier, tsx, concurrently.
- Producción (gratis): Cloudflare Pages (cliente), Render (API), Neon (PostgreSQL), Cloudinary (imágenes), Resend (email).
- Se instala por fase solo lo que esa fase usa. Si npm da conflictos de dependencias: no usar `--force` ni `--legacy-peer-deps`; frenar y consultar.

## Entorno

Windows + PowerShell, Node 24.22.1 con el npm que trae (11.19.1), PostgreSQL 18 local (bases `portfolio_dev` y `portfolio_test`). Todo debe funcionar en Windows.

- La versión se fija por Node: `.nvmrc` exacto, `engines.node` `>=24.22.1 <25` y `engines.npm` `>=11.19.1` como mínimo, sin `engine-strict`. Cada Node trae su npm; npm no se actualiza aparte ni se instala global.
- Node se gestiona con `fnm` en todas las computadoras (`fnm env --use-on-cd` en el perfil de PowerShell toma el `.nvmrc`).
- Primera instalación y cambio de rama: `npm ci` (no toca el lockfile). `npm install` solo para agregar o quitar dependencias. Si hay que regenerar `package-lock.json`, va en un commit aparte con la versión fijada. Mientras una computadora no coincida con el pin, no se commitea desde ella.
- **Procesos y puertos** (reglas para el agente):
  - Ningún servidor queda corriendo entre una acción y otra: lo que se inicia se detiene en la misma tarea, por PID y con su árbol (`taskkill /PID <pid> /T /F`), y se verifica que el puerto quedó libre (`Get-NetTCPConnection -LocalPort <puerto> -State Listen`).
  - Nunca cerrar por nombre (`Stop-Process -Name node`, `taskkill /IM node.exe`): en la máquina corren procesos node de Claude Code, VS Code y otros.
  - Para verificar la API a mano, `npm run build` y `node dist/server.js` (un solo proceso), no `tsx` ni `tsx watch`: lanzan un node hijo que en Windows queda huérfano al cerrar el padre. Para tests, supertest, sin puertos reales.
  - Prohibido `--host`, `0.0.0.0` y exponer puertos en desarrollo. Nada en segundo plano sin un cierre explícito en la misma tarea.
  - Si un proceso no responde, no se deja: se cierra por PID y se reporta.
  - Antes de correr typecheck, test o build con el `npm run dev` del dueño abierto, avisar y esperar su confirmación (`prisma generate` reescribe `server/src/generated` y reinicia `tsx watch`). Nunca cerrar ni tocar ese proceso.
  - La API escucha solo en `127.0.0.1` (`app.listen(env.PORT, env.HOST)`, `HOST` por defecto `127.0.0.1` en `config/env.ts`). En desarrollo no se define `HOST` ni se cambia a otra dirección. Solo Render usa `HOST=0.0.0.0` (Fase 9).
- npm 11.19.1 saltea los scripts de instalación no aprobados (`@prisma/engines`, `argon2`, `esbuild`, `prisma`). Hoy no hacen falta: lint, tests, build y Prisma funcionan sin ellos. No aprobarlos sin consultar.

## Ramas

- `main` = producción (lo que llega a main se despliega). `dev` = pruebas e integración. No hay entorno de test desplegado: se prueba en local y en `dev`.
- Cada tarea va en su propia rama creada desde `dev`, en kebab-case (`feature/admin-login`, `fix/contact-form-validation`).
- Flujo: rama de tarea -> `dev` -> `main`, siempre por pull request que aprueba el dueño. Nunca commit ni push directo a `main` ni a `dev` (única excepción: el commit inicial vacío de `main`).
- Commits chicos, con mensajes que expliquen el porqué.

## Reglas de trabajo

- Plan antes de código. Pedir confirmación antes de tocar esquemas de base de datos o la estructura de código existente.
- Prisma (esquema, migraciones, seed): mostrar el esquema propuesto y esperar aprobación.
- Nunca secretos en código ni en el repo. Solo en `.env`; `.env.example` lleva los nombres sin valores.

## Arquitectura

**Servidor** (`server/src/modules/<modulo>/`): Controller (solo HTTP) -> Service (reglas de negocio) -> Repository (único que habla con la base vía Prisma). Sin SQL ni lógica de negocio en controllers. Errores en el middleware central con `AppError`. Validación con Zod en el borde.

**API**: REST bajo `/api/v1`, rutas en kebab-case. Éxito `{ success: true, data, meta }`; error `{ success: false, error: { code, message, details } }`. Los endpoints públicos devuelven solo contenido publicado, traducido según `?lang=es|en`.

**Cliente**: componentes presentacionales que no hacen fetch; los datos llegan por hooks con TanStack Query y una capa `services/` con `apiClient`. Mobile-first. El idioma va en la URL (`/es`, `/en`); los textos de interfaz viven en `src/i18n/es.json` y `en.json`.

- **Contenido**: cada texto visible sale de la API o de i18n según `docs/design/content-map.md`; nada fijo en el código. Un campo opcional `null` oculta su elemento completo.
- **API** (`services/apiClient.ts`): `VITE_API_URL` es solo el origen (`client/.env`; vacío = proxy de Vite). `Content-Type` solo con body; cookies solo si la llamada pide `credentials`. Tope de 60 s. Errores como `ApiError`: `NETWORK_ERROR` y `TIMEOUT` con status 0, `INVALID_RESPONSE` para lo que no es el envelope (con su status). `lib/apiErrors.ts` traduce el error a la clave i18n; el `message` del servidor nunca se muestra.
- **Query** (`app/queryClient.ts`): `staleTime` 5 min, sin refetch al enfocar. Reintenta solo GET con red caída o 502/503/504, dos veces (1 s y 2 s); un timeout no se reintenta. Las mutaciones nunca se reintentan. Hooks en `hooks/queries.ts`, con el idioma en la clave de lo traducible.
- **Helpers** (`lib/`): `imageUrl` (solo anchos 400/800/1200/1920 y nunca más que la imagen), `dates` (fechas `YYYY-MM-DD` leídas y formateadas en UTC), `safeUrl`/`mailtoHref` (solo http(s); mailto sin `?`/`&`), `paragraphs` (texto plano por líneas en blanco).
- **i18n**: detección `['path', 'navigator']`; el idioma queda fijado antes del primer render y `<html lang>` lo sigue. Un test exige las mismas claves y placeholders en `es.json` y `en.json`.
- **Sitio** (`features/`): cada sección (hero, proyectos, sobre mí, experiencia, contacto) pide sus datos con los hooks y maneja su carga, error con «Reintentar» y vacío; una sección caída no tumba a las demás. `features/layout/` tiene header, selector de idioma (enlaces que conservan ruta, query y hash), footer, skip link, `ScrollRestoration` y el aviso de servidor lento (`useIsFetching`, a los 4 s). Las anclas (`#proyectos`, `#sobre-mi`, `#experiencia`, `#contacto`) son iguales en los dos idiomas. Los enlaces del selector («Español» / «English», `language.names.*`) y el logo (`nav.home`) llevan `aria-label` y `title`; ningún otro control lleva `title`, y un test exige nombre accesible en todo enlace y botón. Toda zona de toque mide al menos 44 px de alto (`min-h-11`). El filtro de proyectos vive en `?category=` (con `replace` y sin mover el scroll). `<title>` lo pone React 19 desde `PageTitle`; el detalle (`/:lang/projects/:slug`, `features/projectDetail/`) muestra la 404 propia con `PROJECT_NOT_FOUND`, y «← Proyectos» vuelve en el historial si se llegó desde una tarjeta (estado `FROM_LIST` del router) o enlaza a `#proyectos`; `index.html` no tiene `<title>` propio, porque el primero del documento ganaría.
- **Formulario de contacto** (`features/contact/`): react-hook-form con `zodResolver`, modo `onTouched` y foco al primer error. `contactSchema.ts` es espejo de `contact.schemas.ts` del servidor (un test fija los límites: cambiar los dos juntos); sus mensajes son claves `form.errors.*`. Errores ligados con `aria-invalid` y `aria-describedby`. Honeypot `hp_check` con el markup exacto de `docs/api.md`. Payload `{ name, email, message, lang, hp_check }` con `lang` de la URL. Sin doble envío (guardia con ref) y el POST nunca se reintenta solo. Si falla, se conserva lo escrito: red, timeout y 5xx ofrecen «Reintentar» y el `mailto:` de `publicEmail`; 429 muestra un aviso genérico; un 400 marca los campos que nombra `details`. Éxito: «Recibí tu mensaje» (el 201 no garantiza el correo), con el foco en su encabezado. Se carga con `React.lazy` (chunk aparte, unos 121 kB) para no engordar el bundle principal. Nunca se loguean ni se guardan los valores. En tests y capturas el `POST /contact` se intercepta siempre: nunca se mandan correos reales (límite de 5 por hora y tope diario).
- **Tests** (`client/tests/`): sin red; `tests/helpers/mockApi.ts` reemplaza `fetch` (sin msw). Corren con `TZ` de Argentina para que un error de zona horaria se note en cualquier máquina. El contraste de los tokens se verifica leyendo `tokens.css`.

**Seguridad**: un único admin creado por seed, sin endpoint de registro; JWT de corta duración en cookie httpOnly; rate limit en login y contacto; helmet. En el cliente, todo lo que viene de la API se renderiza como texto: nunca `dangerouslySetInnerHTML`.

**Autenticación** (Fase 2, hecho): `server/src/modules/auth/`. `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`; `requireAuth` protege las rutas del panel (se importa de `auth.middleware.ts` y se cablea en `app.ts`).

- JWT HS256 con solo `sub` (más `iat`/`exp`), en cookie `session`. Duración: `JWT_EXPIRES_IN_SECONDS` (8 h por defecto), usada para el `exp` y el `maxAge`. Sin refresh token.
- `requireAuth` relee al admin por id en cada request y rechaza el token si el admin no existe o si `iat` es anterior a `admin_users.updated_at`. Re-correr el seed con otra `ADMIN_PASSWORD` rota la contraseña y cierra las sesiones viejas.
- Login: mismo error `INVALID_CREDENTIALS` para email inexistente y contraseña errónea, con una verificación argon2 contra un hash falso (mismos parámetros, `shared/security/password.ts`). El email se normaliza (trim y minúsculas) en login y seed. Límites: email 254, contraseña 256.
- Rate limit: 5 intentos fallidos cada 15 min por IP (`skipSuccessfulRequests`), con `createRateLimiter` (reutilizable en contacto). `trust proxy` = 1, nunca `true`.
- Guardia de origen: POST/PUT/PATCH/DELETE con `Origin` distinto de `CLIENT_ORIGIN` responden 403 `FORBIDDEN_ORIGIN`; sin `Origin` se permite. `CLIENT_ORIGIN` se reduce a su origen en `config/env.ts` (sin barra final ni ruta, solo http(s)) y CORS y la guardia usan ese mismo valor. `Cache-Control: no-store` en `/auth/*`. No registrar body ni cookies.
- **Riesgo para la Fase 9**: con el cliente (Cloudflare Pages) y la API (Render) en dominios distintos, la cookie debe ser `SameSite=None; Secure`, y Safari bloquea las cookies entre sitios. Hoy es `SameSite=Lax` (`auth.cookie.ts`). La decisión (dominio propio bajo el mismo sitio, proxy, etc.) se toma en esa fase.

**Datos** (Fase 1, hecho): esquema en `server/prisma/schema.prisma`, 13 tablas — admin_users, profile, project_categories, projects, experiences, technologies, project_technologies, experience_technologies, images, project_images, experience_images, social_links, contact_messages. Todo texto visible lleva columnas `_es` y `_en` (nombres de tecnologías y empresas: una sola columna). Publicar exige ambos idiomas completos y no vacíos (CHECK en la base). Los CHECK, el singleton de `profile` y el índice parcial de portada están escritos a mano al final de la migración init: Prisma no los modela, así que revisar siempre el SQL de cada migración nueva (la prueba de la Fase 1 confirmó que Prisma no los elimina).

- **Desactivación lógica**: `projects` y `experiences` no se borran nunca; tienen `deactivated_at` (independiente de `status`). El service expone solo `deactivate` y `reactivate`. El repository aplica `deactivated_at IS NULL` en toda lectura pública y en el listado por defecto del panel. El slug es único incluyendo desactivados.
- **Borrado real**: solo `contact_messages`. Categorías y tecnologías únicamente si no están en uso (RESTRICT, contando proyectos desactivados).
- **Imágenes** (Fase 4, hecho; módulo `server/src/modules/images/`, un solo service para proyectos y experiencias según `kind`): una imagen se elimina solo al quitarla de un proyecto o experiencia. El service, en una transacción, borra el vínculo y la fila de `images` si queda sin vínculos; después, fuera de la transacción, borra el archivo en Cloudinary. Si Cloudinary falla, se registra el error con el `public_id` y no se revierte nada.
  - Solo hay subida directa a un proyecto o experiencia (`/admin/projects|experiences/:id/images`, montadas en `adminMounts`). Detalle y errores en `docs/api.md`.
  - Orden de la subida: validar todo (Zod, 404, límite de 12 con 409) y procesar con sharp **antes** de llamar a Cloudinary; recién después subir y escribir en la base. Nunca mantener una transacción abierta durante la subida. Si la base falla, se borra el archivo recién subido.
  - Concurrencia: toda escritura de imágenes bloquea la fila del dueño con `SELECT ... FOR UPDATE` (`images.repository.ts`, `transaction`). Las reglas (límite, portada, `COVER_REQUIRED`) viven en el service. Mover la portada pone la actual en false y después la nueva en true: el índice parcial único no se puede diferir.
  - Procesamiento (`images.processing.ts`): sharp decide por los bytes (jpeg/png/webp; SVG y GIF fuera), rota por EXIF, máximo 1920 px, re-codifica a WebP sin `withMetadata()` (así se pierde el EXIF/GPS). Lo ilegible da 415, nunca 500. `width`/`height` guardados son los de la salida.
  - Cloudinary solo se toca desde `shared/storage/` (interfaz `ImageStorage` con `upload` y `destroy`). `public_id` lo genera el servidor; carpeta `portfolio/<NODE_ENV>`. Los textos de error del proveedor van al log, nunca al cliente (502 `IMAGE_UPLOAD_FAILED`). `CLOUDINARY_*` son obligatorias solo en producción; en local una subida responde 503 `STORAGE_NOT_CONFIGURED`.
  - Portada de proyectos: la primera imagen queda como portada y todo proyecto con imágenes tiene exactamente una. Publicar exige portada (`422 MISSING_COVER`, también al reactivar un proyecto publicado); quitar la última imagen de un proyecto publicado y activo da `409 COVER_REQUIRED`. Las experiencias no tienen portada.
  - **Limpiar huérfanos a mano**: si un borrado en Cloudinary falla, el log trae el `public_id`. Para limpiar en bloque, abrir el panel de Cloudinary, carpeta `portfolio/<entorno>` (Media Library), y borrar los archivos cuyo `public_id` no figure en `images.cloudinary_public_id` (`SELECT cloudinary_public_id FROM images`).
  - Tests: usan un doble de `ImageStorage` (`tests/helpers/fakeStorage.ts`, enchufado con `vi.mock` de `shared/storage/index.js`); sin red ni credenciales. La prueba real contra Cloudinary es manual, con las credenciales del `.env`.
  - Las variantes de imagen se piden por URL (`f_auto,q_auto,w_<ancho>`) con un conjunto fijo de anchos (400, 800, 1200, 1920): cada variante nueva consume cuota gratuita la primera vez.
  - No existen columnas para foto de perfil ni logo de empresa (`profile` y `experiences` no las tienen): quedaron fuera de la Fase 4. Agregarlas requiere una migración nueva, con aprobación.
- **API de contenido (Fase 3)**: no existe DELETE de proyectos ni experiencias; son `PATCH .../deactivate` y `PATCH .../reactivate`.
- **Contrato de la API**: ejemplos de cada endpoint en `docs/api.md` (actualizarlo en cada fase). Públicos en `/api/v1/...` con `?lang`; privados bajo `/api/v1/admin/...`, montados en `adminMounts` de `app.ts`: `createAdminRouter` aplica `requireAuth` y `no-store` una sola vez, y un test recorre todas las rutas de `/admin` verificando el 401. Los públicos usan `select` explícito (lista blanca) en el repository. Los PATCH son parciales con `z.strictObject`. Los errores de restricción de la base se traducen con `guarded` (`shared/db/guarded.ts`) en el repository: P2002 a 409, P2003 a 409 (borrar en uso) o 422 (referencia inexistente al escribir), P2025 a 404; nunca 500.
- Redes sociales: sin borrado físico, se ocultan con `isVisible`.
- Proyectos y experiencias: el service valida el estado resultante de cada PATCH (publicado exige ambos idiomas: `422 INCOMPLETE_TRANSLATION` con los campos que faltan). El slug de un proyecto queda bloqueado (`409 SLUG_LOCKED`) tras su primera publicación. Editar nunca reactiva algo desactivado. `technologyIds` (omitido = sin cambio, `[]` = vaciar) se aplica en una transacción; las tablas intermedias no tienen `sort_order`.
- Los mensajes de contacto se guardan primero y el email se envía después (`email_status`).
- **Contacto** (Fase 5, hecho; `server/src/modules/contact/`, contrato en `docs/api.md`): `POST /contact` público y `/admin/contact-messages` (listar paginado, detalle, `isRead`, DELETE real).
  - Se guarda la fila `pending` y se envía el correo **dentro del request** con timeout de 5 s (`sendTimeoutMs` inyectable); siempre `201 { received: true }`. El service nunca propaga errores del mailer: la fila queda `failed` con `emailError` = código corto fijo (`not configured`, `timeout` (el correo pudo salir), `daily_cap`, `send_failed[:<código>]`), nunca texto del proveedor. Clave de idempotencia de Resend: `contact-<id>`. Sin reintento de `failed`.
  - Tope global: con 50 filas `sent` en las últimas 24 h el mensaje se guarda sin enviar (`daily_cap`); el conteo no es atómico, es un freno blando.
  - Resend solo se toca desde `shared/mail/` (interfaz `Mailer`; doble `tests/helpers/fakeMailer.ts` enchufado con `vi.mock` de `shared/mail/index.js`). `RESEND_API_KEY`, `CONTACT_TO_EMAIL` y `CONTACT_FROM_EMAIL` son obligatorias solo en producción. Remitente inicial `onboarding@resend.dev` hacia el email de la cuenta de Resend; dominio propio en la Fase 9.
  - Honeypot `hp_check`: se revisa **antes** de validar y devuelve el mismo 201 sin guardar. Rate limit: 5 por hora por IP, contando los exitosos.
  - **Privacidad**: nunca registrar `name`, `email` ni `message`, solo id y motivo. Un error de Prisma puede traer los valores en su texto, por eso el `create` del repository relanza un error sin ellos.
- Tests de base: usan `TEST_DATABASE_URL` (el nombre debe terminar en `_test`; los tests vacían las tablas).

## Convenciones

- Componentes y clases: PascalCase. Hooks y utilidades: camelCase. Tablas: snake_case plural. Columnas: snake_case.
- Archivos de módulo del servidor: `<modulo>.controller.ts`, `.service.ts`, `.repository.ts`, `.routes.ts` y, si hay body que validar, `.schemas.ts` (Zod). Imports relativos con extensión `.js` (NodeNext).
- Comentarios solo para el porqué, no el qué.

## Diseño

Si existe `docs/design/`, leerlo primero. Tokens en `client/src/styles/tokens.css`: fondo #FAFAF9, texto #18181B, secundario #52525B, bordes #E4E4E7, acento #0F766E, fuentes Geist / Geist Mono, contenedor 1040px, tarjetas radio 16px, botones tipo pastilla. Secciones: header, hero, proyectos con filtro por categoría, sobre mí con skills por grupo, contacto, footer. Selector ES/EN, detalle de proyecto, experiencia, formulario de contacto e iconos de redes: proponer diseño coherente cuando lleguen sus fases.

## Comandos

```powershell
npm ci             # instala ambos workspaces sin tocar el lockfile
npm run dev        # cliente (5173) y servidor (4000) juntos
npm run lint       # ESLint
npm run format     # Prettier (escribe)
npm test           # Vitest en los workspaces
npm run typecheck  # tipos de ambos (servidor: src, tests y prisma)
npm run build      # build de ambos
npm run db:migrate -w server   # crea/aplica migraciones en portfolio_dev
npm run db:seed -w server      # admin + profile iniciales
npm run db:seed-demo -w server # contenido demo en portfolio_dev (solo desarrollo, una sola máquina)
npm run db:generate -w server  # regenera el cliente Prisma (src/generated, ignorado por git)
```

## Fases

0 base del monorepo · 1 datos · 2 autenticación · 3 API de contenido · 4 imágenes · 5 contacto · 6 sitio público · 7 panel de administración · 8 cierre (SEO, accesibilidad, tests) · 9 despliegue.

No adelantar fases: al terminar cada una, resumir y frenar.

## Estado actual y próximos pasos

_Última actualización: 2026-11-28._

- Fases 0 y 1: hechas y fusionadas en `dev` (Fase 1: PR #2, seed corrido en `portfolio_dev`).
- Fase 2: autenticación hecha y fusionada en `dev` (PR #3).
- Fase 3: API de contenido hecha y fusionada en `dev` (PR #4 y PR #5).
- Fase 4: imágenes hechas y fusionadas en `dev` (PR #6); la prueba manual contra Cloudinary real salió bien.
- Fase 5: contacto (API) hecho y fusionado en `dev` (PR #7). Prueba manual completa con Postman (`docs/postman/`) y con Resend real: el correo llega y el mensaje queda `sent`. El formulario del cliente se hace en la Fase 6, junto con el sitio público.
- Fase 6: sitio público cerrada (2026-11-28). El plan completo está en `docs/plan-fase-6.md` (fuente de verdad de la fase). PR 1 de la fase: `chore/housekeeping` (pin de Node, `CLIENT_ORIGIN`, README, este archivo), fusionado (PR #8). PR 2: `feature/dev-demo-content` (`db:seed-demo`: código en `server/prisma/demo/`, entrada `server/prisma/seed-demo.ts`; usa los services y los bodies Zod de la API y nunca modifica lo que ya existe, salvo un proyecto en borrador, activo y sin ninguna imagen, al que le sube las imágenes y lo publica), fusionado (PR #9). Aparte, `chore/server-bind-localhost` (PR #10): la API escucha en `127.0.0.1` por defecto. PR 3: `feature/client-foundation` (mapa de contenido, `typecheck`, tests del cliente, `apiClient`, services y hooks, `lib/`, tokens y componentes UI, i18n), fusionado (PR #11). PR 4: `feature/site-home` (layout, 404, aviso de lentitud, hero, proyectos con filtro, sobre mí con skills y el panel de contacto con correo y redes, sin formulario), fusionado (PR #12). PR 5: `feature/site-project-detail-experience` (detalle de proyecto con galería y sección de experiencia), fusionado (PR #13). PR 6: `feature/site-contact` (formulario de contacto con sus estados y cierre de la fase), fusionado (PR #14). Prueba manual completa sin hallazgos.
- En una máquina nueva: clonar, `fnm install` (lee `.nvmrc`), `npm ci`, crear `.env` desde `.env.example` (incluye `JWT_SECRET` de 32+ caracteres y `ADMIN_PASSWORD` de 12+), crear las bases `portfolio_dev` y `portfolio_test`, `npm run db:generate -w server` (Prisma 7 no lo corre solo y `src/generated` no está en git), `npm run db:migrate -w server`, `npm run db:seed -w server`, `npm test`. Al cambiar a una rama con dependencias nuevas, correr `npm ci` antes de `npm run dev`.
- Aprendizaje: en un CHECK de PostgreSQL, `NULL` cuenta como cumplido; para exigir un valor hay que agregar `IS NOT NULL` además de `btrim(col) <> ''`.
- Fase 7: panel de administración en curso (PR 1, 1b y 2 fusionados; PR 3 y arreglo del contacto fusionados; PR 4 en curso). El plan está en `docs/plan-fase-7.md` (fuente de verdad de la fase).
- Siguiente: el PR 5 de la Fase 7 (`feature/admin-images`), cuando Agustín confirme que el 4 está fusionado. Cada PR visual cierra con capturas (solo datos demo; navegador automatizado sin agregar dependencias al repo; mismas reglas de procesos y puertos). Edge headless no baja de 492 px de ancho con `--window-size`: para 390 px hay que emular el viewport por el protocolo de DevTools. Las respuestas actuales no se alteran, solo se agregan campos. Las migraciones ya aplicadas no se editan: se agregan nuevas.
- Pendiente de la Fase 9: crear el proyecto de Neon con PostgreSQL 18, la misma versión mayor que usan los tests (18.6).
- Pendiente de la Fase 9: Antes de fusionar `dev` en `main`, revertir en `main` el commit `5477e9f` (PR #17, merge `0dca21c`), que revirtió el PR #16 (merge `9b0a9db`). Sin eso, el merge deja `main` sin los archivos ya revertidos. Hasta entonces, no fusionar `main` en `dev` ni usar «Update branch» en un PR de `dev` a `main`.

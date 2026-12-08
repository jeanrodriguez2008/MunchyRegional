# Despliegue en GitHub, Render y Neon

Guía paso a paso para publicar el **MunchyRegional · Conciliador de Inventario** con:

- **GitHub** para el código: `jeanrodriguez2008/MunchyRegional`.
- **Neon Tech** (PostgreSQL) para la base de datos.
- **Render plan free** para la aplicación completa en **un solo servicio**.

```text
Navegador
   │  https://munchyregional.onrender.com
   ▼
Servicio único en Render
   ├─ Next.js (puerto público; reenvía /backend/* y /api/*)
   └─ NestJS (127.0.0.1:4100)
   │
   ▼
Neon Tech (PostgreSQL, us-east-1)
```

Un solo servicio evita configurar URLs entre servicios, compartir secretos y resolver CORS. El script `scripts/start-single.mjs` aplica las migraciones, levanta el API, espera a que responda y recién entonces abre el puerto público con Next.js.

---

## 1. Publicar en GitHub

El repositorio ya está creado y con el código en la rama `main`:

```text
https://github.com/jeanrodriguez2008/MunchyRegional
```

Cada `git push` a `main` dispara un deploy automático en Render.

> El archivo `Control de Inv Regional.xlsx` está excluido por `.gitignore` porque contiene datos reales del cliente. En Render no hace falta: el catálogo (98 productos y 7 almacenes) está embebido en `backend/src/catalog/regional-catalog.ts` y se aplica en cada arranque.

---

## 2. Base de datos en Neon

1. Entra a <https://console.neon.tech> y abre el proyecto.
2. En **Connect** copia **dos** cadenas de la misma base:
   - **Pooled connection** (host con `-pooler`): se usa en tiempo de ejecución.
   - **Direct connection** (sin `-pooler`): la usan las migraciones.

Ajustes obligatorios para Prisma:

- La cadena **pooled** debe terminar en `?sslmode=require&pgbouncer=true`.
- La cadena **direct** debe terminar en `?sslmode=require`.
- **Elimina** `channel_binding=require` de ambas: Prisma no lo soporta y la conexión falla.

```text
# DATABASE_URL (runtime, pooled)
postgresql://USUARIO:CLAVE@ep-xxxx-pooler.c-12.us-east-1.aws.neon.tech/neondb?sslmode=require&pgbouncer=true

# DIRECT_URL (migraciones, directa)
postgresql://USUARIO:CLAVE@ep-xxxx.c-12.us-east-1.aws.neon.tech/neondb?sslmode=require
```

La diferencia entre ambas es solo el sufijo `-pooler` en el host. No ejecutes nada aún: Render aplica las migraciones al arrancar.

---

## 3. Desplegar en Render

1. Entra a <https://dashboard.render.com> y conecta tu cuenta de GitHub.
2. **New + → Blueprint**.
3. Selecciona el repositorio `MunchyRegional` y la rama `main`.
4. Render detecta `render.yaml` y muestra **un solo servicio**: `munchyregional`.
5. Completa las variables que solicita:
   - `DATABASE_URL`: cadena **pooled** de Neon.
   - `DIRECT_URL`: cadena **direct** de Neon.
   - `WEBMASTER_PASSWORD`: contraseña inicial del administrador (elige una segura).
6. Pulsa **Apply** y espera la primera construcción (puede tardar 5–10 minutos).

### Qué hace el arranque

El comando de inicio es:

```text
node scripts/start-single.mjs
```

Ese script, en orden:

1. Genera el esquema PostgreSQL desde `backend/prisma/schema.prisma`.
2. Ejecuta `prisma migrate deploy` contra Neon usando `DIRECT_URL`.
3. Levanta NestJS en `127.0.0.1:4100`.
4. Espera a que `/api/health` responda.
5. Abre el puerto público con Next.js.

La propia aplicación verifica además el catálogo base (98 productos y 7 almacenes) y crea la cuenta **webmaster** si no existe. Todo es idempotente y se ve en **Logs** (`[start] API lista` y `Catálogo base verificado`).

### URL

Render asigna una URL según el nombre y puede agregar un sufijo. Por ejemplo:

```text
https://munchyregional.onrender.com
```

Esa **única URL** sirve todo:

| Ruta | Qué responde |
| --- | --- |
| `/` | Aplicación (redirige a `/login` si no hay sesión) |
| `/login` | Inicio de sesión, registro y recuperación |
| `/backend/*` | API a través del proxy de Next (lo usa la interfaz) |
| `/api/*` | Alias público del API (por ejemplo `/api/health`) |

`BACKEND_URL` queda fija en `http://127.0.0.1:4100` dentro del blueprint. No la cambies: es la comunicación interna entre Next y NestJS.

---

## 4. Verificar el despliegue

1. Abre `https://TU-URL.onrender.com/api/health`. Debe responder:

```json
{ "status": "ok", "service": "MunchyRegional · Conciliador de Inventario", "database": "up", "commit": "..." }
```

2. Abre `https://TU-URL.onrender.com`. Debe cargar la aplicación (o redirigir a `/login`).
3. Inicia sesión con `webmaster` y la contraseña que definiste en `WEBMASTER_PASSWORD`.
4. Cambia la contraseña desde **Recuperar** (responde las dos preguntas de seguridad).
5. Prueba: descargar una plantilla, subir un Excel pequeño, confirmarlo y exportar la conciliación.

> La primera petición después de un rato puede tardar 30–60 segundos: Render free suspende el servicio por inactividad y Neon free suspende la base. Es normal.

### Primer inicio de sesión

| Dato | Valor |
| --- | --- |
| Usuario | `webmaster` |
| Contraseña | la que definiste en `WEBMASTER_PASSWORD` (si la omites, `Munchy2026*`) |
| Respuesta 1 (mascota) | `munchy` |
| Respuesta 2 (ciudad) | `regional` |

`webmaster` tiene rol **Administrador** y es una cuenta protegida: no puede cambiarse su rol, bloquearse ni eliminarse. Los usuarios normales solo consultan datos y conciliaciones en **Operación**; los administradores ven también **Configuración** y pueden registrar, eliminar y cargar datos.

---

## 5. Catálogo y datos iniciales

En cada arranque la aplicación hace *upsert* de los **98 productos** y **7 almacenes** del catálogo Regional y crea la cuenta **webmaster** si no existe. Por eso el catálogo queda cargado aunque el primer deploy haya fallado: basta con que el servicio arranque.

La operación es idempotente: si ya existen, no duplica nada.

### Cargar movimientos reales

El Excel no se sube al repositorio. Para cargar los movimientos reales tienes dos opciones:

- **Desde la interfaz**: usa los módulos **Despachos / Entradas**, **Devoluciones**, **Facturación Regional** e **Inventario inicial** con sus plantillas.
- **Desde tu equipo, apuntando a Neon** (solo en una base vacía):

```powershell
cd backend
$env:DATABASE_URL="postgresql://...-pooler.../neondb?sslmode=require&pgbouncer=true"
$env:DIRECT_URL="postgresql://.../neondb?sslmode=require"

pnpm prisma:generate:pg
pnpm db:seed
```

> No ejecutes `db:seed` sobre una base con movimientos reales: crearía datos de demostración. Para solo catálogo usa `pnpm db:seed:catalog`.

---

## 6. Variables de entorno

Todo se configura en el único servicio, `munchyregional`.

| Variable | Obligatoria | Descripción |
| --- | --- | --- |
| `DATABASE_URL` | Sí | Cadena pooled de Neon, con `sslmode=require&pgbouncer=true`. |
| `DIRECT_URL` | Sí | Cadena directa de Neon; la usan las migraciones. |
| `BACKEND_URL` | Sí | `http://127.0.0.1:4100` (la define el blueprint; no la cambies). |
| `WEBMASTER_PASSWORD` | Recomendada | Contraseña inicial del administrador. |
| `NODE_VERSION` | No | `22.14.0` (definido en `render.yaml`). |
| `NODE_ENV` | No | `production`. |
| `API_PORT` | No | Puerto interno del API (4100 por defecto). |
| `SESSION_TTL_DAYS` | No | Duración de la sesión en días (7 por defecto). |
| `WEBMASTER_ANSWER_1` / `_2` | No | Respuestas de seguridad iniciales; por defecto `munchy` y `regional`. |
| `CORS_ORIGINS` | No | Innecesario: el navegador usa el mismo origen. |
| `PORT` | No | Render lo inyecta automáticamente; lo usa Next.js. |

---

## 7. Cambios futuros de modelo

La fuente de verdad local es `backend/prisma/schema.prisma` (SQLite para desarrollo). El esquema de producción se genera automáticamente:

```bash
pnpm --filter ./backend schema:pg
```

Para crear una migración nueva de PostgreSQL, apunta `DATABASE_URL`/`DIRECT_URL` a una base de desarrollo de Neon:

```bash
pnpm --filter ./backend exec prisma migrate dev --schema prisma/postgres/schema.prisma --name nombre_del_cambio
```

Esto genera el SQL en `backend/prisma/postgres/migrations/`. **Confirma y sube ese archivo a GitHub**: Render lo aplicará en el siguiente deploy.

No edites `backend/prisma/postgres/schema.prisma` a mano: se regenera desde el esquema base.

---

## 8. Limitaciones del plan free

- El servicio se suspende tras ~15 minutos sin tráfico; la primera visita tarda en despertar.
- La cuenta free ofrece **750 horas de instancia al mes**. Con un solo servicio encendido 24/7 son ~730 horas: entra justo.
- Neon free suspende la base por inactividad; la primera consulta puede tardar ~1 segundo.
- Sin disco persistente en Render: todo dato vive en Neon.
- El plan free tiene 512 MB de RAM y el servicio corre Next.js y NestJS juntos. Si el build o el arranque se queda sin memoria, define `NODE_OPTIONS=--max-old-space-size=460` y vuelve a desplegar.
- El acceso está protegido por login, pero la URL es pública: no la compartas fuera del equipo.

---

## 9. Solución de problemas

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| `P1001: Can't reach database server` | URL incorrecta, Neon suspendido o región lejana | Usa la cadena directa/pooled correcta; despierta Neon desde su consola; verifica `sslmode=require`. |
| `Environment variable not found: DIRECT_URL` | Falta la variable en Render | Agrégala en **Environment** del servicio. |
| Migración falla con `channel_binding` | Parámetro no soportado por Prisma | Quítalo de `DATABASE_URL` y `DIRECT_URL`. |
| `/backend/*` o `/api/*` responden 500 | El API interno no arrancó (base caída o migración fallida) | Revisa los logs: debe aparecer `[start] API lista`. Verifica `DATABASE_URL`/`DIRECT_URL`. |
| La app carga pero el login falla | El catálogo aún no se aplicó (cold start o deploy viejo) | Espera el arranque y busca `Catálogo base verificado` en los logs; luego haz **Manual Deploy**. |
| 502/504 en la primera visita | Cold start de Render | Espera y recarga; revisa logs. |
| El build se queda sin memoria | Límite de 512 MB del plan free | Agrega `NODE_OPTIONS=--max-old-space-size=460` en **Environment** y redeploy. |
| `ERR_PNPM_ABORTED_REMOVE_MODULES_DIR_NO_TTY` | pnpm pide confirmar el borrado de `node_modules` sin terminal | El build define `CI=true`, que evita la confirmación. |

---

## 10. Checklist final

- [ ] Repositorio en GitHub con la rama `main`.
- [ ] Proyecto Neon creado y las dos cadenas copiadas (pooled y directa).
- [ ] `channel_binding=require` eliminado de ambas cadenas.
- [ ] Blueprint de Render aplicado con `DATABASE_URL`, `DIRECT_URL` y `WEBMASTER_PASSWORD`.
- [ ] Un solo servicio (`munchyregional`).
- [ ] `/api/health` responde `database: up`.
- [ ] La raíz de la URL abre la aplicación.
- [ ] Login `webmaster` funciona y la contraseña inicial fue cambiada.
- [ ] Un usuario nuevo puede registrarse y recuperar su contraseña.
- [ ] Catálogo cargado (98 productos y 7 almacenes).
- [ ] Plantilla descargada, subida y confirmada.
- [ ] Exportación de conciliación descargada.

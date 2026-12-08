# Despliegue en GitHub, Render y Neon

Guía paso a paso para publicar el **MunchyRegional · Conciliador de Inventario** con:

- **GitHub** para el código.
- **Neon Tech** (PostgreSQL) para la base de datos.
- **Render plan free** para la aplicación completa en **un solo servicio**.

```
Navegador
   │  https://conciliador-api-xxxx.onrender.com
   ▼
Servicio único en Render
   ├─ Next.js (puerto público; reenvía /backend/* y /api/*)
   └─ NestJS (127.0.0.1:4100)
   │
   ▼
Neon Tech (PostgreSQL)
```

Un solo servicio evita configurar URLs entre servicios, compartir secretos y resolver CORS. El script `scripts/start-single.mjs` aplica las migraciones, levanta el API, espera a que responda y recién entonces abre el puerto público con Next.js.

> El servicio conserva el nombre `conciliador-api` y su URL para no perder las variables de Neon ya configuradas. Ahora ese mismo servicio sirve la interfaz y el API.

---

## 1. Publicar en GitHub

1. Crea un repositorio **vacío** en GitHub (sin README ni licencia), por ejemplo:
   `sistema-conciliadorMyG`.
2. Desde la carpeta del proyecto:

```bash
git branch -M main
git remote add origin https://github.com/TU-USUARIO/sistema-conciliadorMyG.git
git push -u origin main
```

3. Verifica que **no** se subieron `backend/.env`, `backend/prisma/dev.db` ni `node_modules` (el `.gitignore` ya los excluye).

> Si el repositorio se creó con README, haz primero `git pull --rebase origin main` y luego el push.

---

## 2. Crear la base de datos en Neon

1. Entra a <https://console.neon.tech> y crea un proyecto.
   - Nombre sugerido: `conciliador-inventario`.
   - Región: **AWS US West (Oregon)** para que quede cerca de Render (`oregon`).
   - Versión de PostgreSQL: la que ofrece por defecto.
2. En **Connect** / **Connection string**, copia dos cadenas:
   - **Pooled connection**: activa *Connection pooling*. El host contiene `-pooler`.
   - **Direct connection**: desactiva *Connection pooling*. Es la conexión directa.
3. Asegúrate de que ambas incluyan `sslmode=require`. La cadena agrupada debe incluir además `pgbouncer=true`:

```
# DATABASE_URL (runtime)
postgresql://usuario:clave@ep-xxxx-pooler.us-west-2.aws.neon.tech/neondb?sslmode=require&pgbouncer=true

# DIRECT_URL (migraciones)
postgresql://usuario:clave@ep-xxxx.us-west-2.aws.neon.tech/neondb?sslmode=require
```

> Si Neon agrega `channel_binding=require` y Prisma falla al conectar, elimina ese parámetro y conserva `sslmode=require`.

No ejecutes nada aún: las migraciones se aplican solas al arrancar el servicio en Render.

---

## 3. Desplegar en Render

1. Entra a <https://dashboard.render.com> y conecta tu cuenta de GitHub.
2. **New + → Blueprint**.
3. Selecciona el repositorio `sistema-conciliadorMyG` y la rama `main`.
4. Render detecta `render.yaml` y muestra **un solo servicio**: `conciliador-api`.
5. Completa las variables que solicita:
   - `DATABASE_URL`: cadena **pooled** de Neon.
   - `DIRECT_URL`: cadena **direct** de Neon.
6. Aplica el blueprint y espera la primera construcción.

### Si vienes de la versión anterior de dos servicios

El blueprint anterior creaba `conciliador-api` (API) y `conciliador-web` (interfaz). Al sincronizar el nuevo blueprint:

1. Render propondrá **eliminar `conciliador-web`**. Acéptalo: ya no se usa.
2. **Conserva `conciliador-api`**: ahí están las variables de Neon y la URL que ya conoces.
3. El servicio `conciliador-api` se actualiza en el mismo lugar con los comandos nuevos.

No crees un servicio nuevo ni vuelvas a escribir las cadenas de Neon: se reutilizan las existentes.

### Qué hace el arranque

El comando de inicio es:

```
node scripts/start-single.mjs
```

Ese script, en orden:

1. Genera el esquema PostgreSQL desde `backend/prisma/schema.prisma`.
2. Ejecuta `prisma migrate deploy` contra Neon.
3. Levanta NestJS en `127.0.0.1:4100`.
4. Espera a que `/api/health` responda.
5. Abre el puerto público con Next.js.

La propia aplicación verifica además el catálogo base (4 productos, 14 almacenes) y crea la cuenta **webmaster** si no existe. Todo es idempotente y se ve en **Logs** (`[start] API lista` y `Catálogo base verificado`).

### URL

Render asigna una URL según el nombre y puede agregar un sufijo. Por ejemplo:

```
https://conciliador-api-wtrm.onrender.com
```

Esa **única URL** sirve todo:

| Ruta | Qué responde |
| --- | --- |
| `/` | Aplicación (redirige a `/login` si no hay sesión) |
| `/login` | Inicio de sesión, registro y recuperación |
| `/backend/*` | API a través del proxy de Next (lo usa la interfaz) |
| `/api/*` | Alias público del API (por ejemplo `/api/health`) |

`BACKEND_URL` queda fija en `http://127.0.0.1:4100` dentro del blueprint. No la cambies: es la comunicación interna entre Next y NestJS.

### Si un deploy falla y cambiaste `render.yaml`

Render guarda una copia de los comandos del blueprint. Después de un `git push` que modifique `render.yaml`:

1. Entra a la página del **Blueprint** en Render.
2. Pulsa **Sync** (o **Update**). Verás el diff de los comandos de build/start y los servicios a eliminar.
3. Confirma el cambio y luego usa **Manual Deploy → Clear build cache & deploy** en `conciliador-api`.

Si prefieres configurarlo a mano, en **Settings → Build & Deploy** del servicio deben quedar exactamente:

- **Build**:

```
CI=true npx --yes pnpm@10.34.9 install --frozen-lockfile --prod=false && npx --yes pnpm@10.34.9 --filter ./backend prisma:generate:pg && npx --yes pnpm@10.34.9 --filter ./backend build && npx --yes pnpm@10.34.9 --filter ./frontend build
```

- **Start**:

```
node scripts/start-single.mjs
```

- **Health check**: `/api/health`.

> El proyecto fija **pnpm 10.34.9** y no usa `corepack enable`. Corepack intentaba descargar pnpm 12, que no publica `bin/pnpm.cjs`, y el build fallaba con `Cannot find module .../corepack/v1/pnpm/.../pnpm.cjs`.

---

## 4. Verificar el despliegue

1. Abre `https://TU-URL.onrender.com/api/health`. Debe responder:

```json
{ "status": "ok", "service": "MunchyRegional · Conciliador de Inventario", "database": "up", "commit": "..." }
```

2. Abre `https://TU-URL.onrender.com`. Debe cargar la aplicación (o redirigir a `/login`).
3. Inicia sesión y prueba:
   - Descargar una plantilla.
   - Subir un Excel pequeño y previsualizarlo.
   - Confirmar la carga.
   - Exportar la conciliación.

> La primera petición después de un rato puede tardar 30–60 segundos: Render free suspende el servicio por inactividad. El arranque levanta dos procesos (API y web), así que el cold start puede ser algo más lento que antes.

### Primer inicio de sesión

| Dato | Valor |
| --- | --- |
| Usuario | `webmaster` |
| Contraseña | `Munchy2026*` |
| Respuesta 1 (mascota) | `munchy` |
| Respuesta 2 (ciudad) | `regional` |

Entra a `/login`, inicia sesión y **cambia la contraseña de inmediato** desde **Recuperar**, respondiendo las dos preguntas. También puedes definir `WEBMASTER_PASSWORD`, `WEBMASTER_ANSWER_1` y `WEBMASTER_ANSWER_2` en Render antes del primer arranque para no usar los valores por defecto.

`webmaster` tiene rol **Administrador** y es una cuenta protegida: no puede cambiarse su rol, bloquearse ni eliminarse. Los usuarios normales solo consultan datos y conciliaciones en **Operación**; no pueden registrar ni cargar información. Los administradores ven también **Configuración** y pueden registrar, eliminar y cargar datos, además de cambiar el rol de otras cuentas desde **Gestión de usuarios**.

### Instalar la aplicación en el escritorio (Windows)

La aplicación es una **PWA**: se instala como un programa más, con el ícono del
conciliador, y se abre en su propia ventana (sin barra del navegador). No hay
instalador `.exe`; la instalación la hace Chrome o Edge.

1. Abre `https://TU-URL.onrender.com` en **Chrome** o **Edge**.
2. Pulsa el botón **Instalar app** (arriba a la derecha, junto al usuario) o el
   ícono de instalar de la barra de direcciones.
3. Confirma **Instalar**. Aparece el acceso directo en el **escritorio** y en el
   **menú Inicio**.

Si el botón no abre el aviso del navegador, muestra los pasos manuales: menú
`⋮` → **Instalar MunchyRegional…**. En Safari (Mac) es **Archivo → Añadir
al Dock**; en iPhone/iPad, **Compartir → Añadir a inicio**.

Qué se instaló:

| Archivo | Uso |
| --- | --- |
| `frontend/app/manifest.ts` | Manifiesto: nombre, íconos, color y accesos directos. |
| `frontend/public/sw.js` | Service worker: requisito de instalación y pantalla “sin conexión”. |
| `frontend/public/icons/` | Íconos 192/512, maskable, Apple y favicon. |
| `frontend/components/pwa/` | Botón de instalación y registro del service worker. |

El service worker **no cachea** pantallas ni datos: cada visita pide todo al
servidor y el API siempre va a la red. Así una actualización desplegada se ve de
inmediato y nunca se muestran datos viejos. Si no hay red, las navegaciones
muestran una pantalla de reconexión generada por el propio service worker.

Los íconos se generan desde `icono.png` (raíz del repositorio). Si cambia el
logo, ejecuta:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/make-icons.ps1
```

y sube los archivos de `frontend/public/icons/`.

---

## 5. Catálogo inicial

Cada vez que arranca el servicio, la propia aplicación hace *upsert* de los 4 productos y los 14 almacenes del Excel **sin** movimientos de demostración y crea la cuenta **webmaster** si no existe. Por eso el catálogo queda cargado aunque el primer deploy haya fallado: basta con que el servicio arranque, sin depender de hooks ni de comandos guardados en Render.

La operación es idempotente: si ya existen, no duplica nada.

Si prefieres otra cosa:

### Opción A — Catálogo desde la interfaz

Puedes agregar o editar productos y almacenes en los módulos **Productos** y **Almacenes**.

### Opción B — Volver a aplicar el catálogo base

Desde tu equipo, apuntando a Neon:

```powershell
cd "C:\Users\jcrodriguez\Documents\Programacion en Python\sistema-conciliador-inventario\backend"

$env:DATABASE_URL="postgresql://...-pooler.../neondb?sslmode=require&pgbouncer=true"
$env:DIRECT_URL="postgresql://.../neondb?sslmode=require"

pnpm prisma:generate:pg
pnpm db:seed:catalog
```

`db:seed:catalog` hace upsert de productos y almacenes, sin tocar movimientos.

Al terminar, vuelve a generar el cliente local para seguir usando SQLite:

```powershell
pnpm prisma:generate
```

### Opción C — Datos completos de demostración

Solo en una base vacía y si quieres ver el sistema con la conciliación en cero:

```powershell
pnpm db:seed
```

No lo ejecutes sobre una base con movimientos reales.

---

## 6. Variables de entorno

Todo se configura en el único servicio, `conciliador-api`.

| Variable | Obligatoria | Descripción |
| --- | --- | --- |
| `DATABASE_URL` | Sí | Cadena pooled de Neon, con `sslmode=require&pgbouncer=true`. |
| `DIRECT_URL` | Sí | Cadena directa de Neon; la usan las migraciones. |
| `BACKEND_URL` | Sí | `http://127.0.0.1:4100` (la define el blueprint; no la cambies). |
| `NODE_VERSION` | No | `22.14.0` (definido en `render.yaml`). |
| `NODE_ENV` | No | `production`. |
| `API_PORT` | No | Puerto interno del API (4100 por defecto). |
| `SESSION_TTL_DAYS` | No | Duración de la sesión en días (7 por defecto). |
| `WEBMASTER_PASSWORD` | No | Solo para el primer seed; si se omite usa `Munchy2026*`. |
| `WEBMASTER_ANSWER_1` / `_2` | No | Solo para el primer seed; por defecto `munchy` y `regional`. |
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
- La cuenta free ofrece **750 horas de instancia al mes**. Con un solo servicio encendido 24/7 son ~730 horas: entra justo. Con dos servicios se agotaba el doble de rápido, otra razón para unificarlos.
- Neon free suspende la base por inactividad; la primera consulta puede tardar ~1 segundo.
- Sin disco persistente en Render: todo dato vive en Neon (así está configurado).
- El plan free tiene 512 MB de RAM y el servicio ahora corre Next.js y NestJS juntos. Si el build o el arranque se queda sin memoria, define `NODE_OPTIONS=--max-old-space-size=460` y vuelve a desplegar.
- El acceso está protegido por login, pero la URL es pública: no la compartas fuera del equipo.

---

## 9. Solución de problemas

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| `P1001: Can't reach database server` | URL incorrecta, Neon suspendido o región lejana | Usa la cadena directa/pooled correcta; despierta Neon desde su consola; verifica `sslmode=require`. |
| `Environment variable not found: DIRECT_URL` | Falta la variable en Render | Agrégala en **Environment** del servicio. |
| Migración falla con `channel_binding` | Parámetro no soportado | Quítalo de `DATABASE_URL` y `DIRECT_URL`. |
| `/backend/*` o `/api/*` responden 500 | El API interno no arrancó (base caída o migración fallida) | Revisa los logs: debe aparecer `[start] API lista`. Verifica `DATABASE_URL`/`DIRECT_URL`. |
| Solo aparece `conciliador-web` y no la app | Quedó el servicio viejo del blueprint anterior | Sincroniza el blueprint: debe quedar solo `conciliador-api`, que ahora sirve la interfaz. |
| La app carga pero el login falla con 401 en `webmaster` | El catálogo aún no se aplicó (cold start o deploy viejo) | Espera el arranque y busca `Catálogo base verificado` en los logs; luego haz **Manual Deploy**. |
| 502/504 en la primera visita | Cold start de Render | Espera y recarga; revisa logs. |
| No aparece «Instalar app» o el ícono en el escritorio | Ya está instalada, ventana de incógnito o navegador sin soporte | Abre en Chrome/Edge normal; si ya está instalada, ábrela desde el menú Inicio. |
| «Base de datos desconectada» en la UI | API interno caído o migraciones fallidas | Revisa `/api/health` y los logs del servicio. |
| `Cannot find module .../corepack/v1/pnpm/.../pnpm.cjs` | Corepack intentaba descargar pnpm 12 (versión no publicada como ejecutable) | El blueprint ya no usa `corepack`: instala `npx --yes pnpm@10.34.9` en build. No actives Corepack en Render. |
| El build se queda sin memoria | Límite de 512 MB del plan free | Agrega `NODE_OPTIONS=--max-old-space-size=460` en **Environment** y redeploy. |
| `ERR_PNPM_ABORTED_REMOVE_MODULES_DIR_NO_TTY` | pnpm pide confirmar el borrado de `node_modules` sin terminal | El build define `CI=true`, que evita la confirmación. |

---

## 10. Checklist final

- [ ] Repositorio en GitHub con la rama `main`.
- [ ] Proyecto Neon creado y cadenas copiadas.
- [ ] Blueprint de Render aplicado con `DATABASE_URL` y `DIRECT_URL`.
- [ ] Un solo servicio (`conciliador-api`) y el anterior `conciliador-web` eliminado.
- [ ] `/api/health` responde `database: up`.
- [ ] La raíz de la URL abre la aplicación.
- [ ] Login `webmaster` funciona y la contraseña inicial fue cambiada.
- [ ] Un usuario nuevo puede registrarse y recuperar su contraseña.
- [ ] Los usuarios normales solo pueden consultar; los administradores pueden registrar, eliminar y cargar datos.
- [ ] La sección **Configuración** aparece solo para administradores y **Gestión de usuarios** permite cambiar roles.
- [ ] Catálogo cargado.
- [ ] Plantilla descargada, subida y confirmada.
- [ ] Exportación de conciliación descargada.
- [ ] Aplicación instalada en el escritorio desde Chrome o Edge (ícono visible).
- [ ] URL no compartida públicamente fuera del equipo.

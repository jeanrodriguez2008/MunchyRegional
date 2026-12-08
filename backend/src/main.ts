import './shared/infrastructure/config/load-env';
import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { AppModule } from './app.module';
import { ApiExceptionFilter } from './shared/infrastructure/http/api-exception.filter';
import { PrismaService } from './shared/infrastructure/prisma/prisma.service';
import { ensureBaseData } from './catalog/base-data';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bodyParser: true });
  const logger = new Logger('Bootstrap');

  app.setGlobalPrefix('api');
  app.useGlobalFilters(new ApiExceptionFilter());

  const origins = (process.env.CORS_ORIGINS ?? 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: origins,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  });

  app.enableShutdownHooks();

  // El API solo expone /api/*. Esta página evita que la raíz parezca caída.
  // Se registra antes de init() para quedar antes del 404 de Nest.
  app
    .getHttpAdapter()
    .getInstance()
    .get('/', (_req: unknown, res: { type: (value: string) => { send: (body: string) => void } }) => {
      res.type('html').send(rootPage());
    });

  await app.init();

  // En Render free no hay shell ni deploy hooks fiables: dejamos el catálogo
  // base y la cuenta webmaster listos en cada arranque (operaciones idempotentes).
  try {
    const prisma = app.get(PrismaService);
    const seed = await ensureBaseData(prisma);
    logger.log(
      seed.webmasterCreated
        ? `Catálogo base verificado y usuario webmaster creado (${seed.products} productos, ${seed.warehouses} almacenes).`
        : `Catálogo base verificado (${seed.products} productos, ${seed.warehouses} almacenes).`,
    );
  } catch (error) {
    logger.error(
      `No se pudo verificar el catálogo base: ${(error as Error).message}`,
    );
  }

  const port = Number(process.env.PORT ?? 4100);
  await app.listen(port, '0.0.0.0');

  logger.log(`API lista en http://localhost:${port}/api`);
  logger.log(`Health check: http://localhost:${port}/api/health`);
}

function rootPage() {
  const commit = process.env.RENDER_GIT_COMMIT?.slice(0, 7);

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>MunchyRegional · Conciliador de Inventario · API</title>
</head>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f6f7f5;color:#111827;font-family:ui-sans-serif,system-ui,'Segoe UI',Roboto,Arial,sans-serif">
<main style="max-width:34rem;padding:2.5rem;text-align:center">
<p style="letter-spacing:.18em;font-size:.7rem;text-transform:uppercase;color:#6b7280">MunchyRegional · Conciliador de Inventario</p>
<h1 style="font-size:1.4rem;margin:.6rem 0 1rem">API en línea</h1>
<p style="color:#4b5563;line-height:1.6">Esta URL es el servicio del API. La aplicación se abre desde el servicio web (<code>conciliador-web</code> en Render).</p>
<p style="margin-top:1.5rem"><a href="/api/health" style="color:#b45309;font-weight:600">Ver estado del API</a></p>
${commit ? `<p style="color:#9ca3af;font-size:.75rem;margin-top:2rem">Versión ${commit}</p>` : ''}
</main>
</body>
</html>`;
}

void bootstrap();

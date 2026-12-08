/**
 * Arranque único para el plan free de Render.
 *
 * Levanta en un mismo servicio:
 *   1. Las migraciones de PostgreSQL (Neon).
 *   2. El API NestJS en 127.0.0.1:API_PORT (solo accesible desde el propio servicio).
 *   3. La aplicación Next.js en el puerto público que asigna Render.
 *
 * El navegador entra por el puerto público y Next reenvía /backend/* y /api/*
 * al API local. Así hay una sola URL, no hay CORS y no se comparten secretos
 * entre servicios.
 */
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const webPort = process.env.PORT ?? '3000';
const apiPort = process.env.API_PORT ?? '4100';
const apiBase = `http://127.0.0.1:${apiPort}`;
const prismaCli = path.join(rootDir, 'backend', 'node_modules', 'prisma', 'build', 'index.js');
const nextCli = path.join(rootDir, 'frontend', 'node_modules', 'next', 'dist', 'bin', 'next');

const children = [];
let shuttingDown = false;

function startProcess(label, command, args, options) {
  const child = spawn(command, args, { stdio: 'inherit', ...options });
  child.on('error', (error) => {
    console.error(`[start] No se pudo iniciar ${label}: ${error.message}`);
    shutdown(1);
  });
  children.push(child);
  return child;
}

function runToCompletion(command, args, options) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: 'inherit', ...options });
    child.on('error', reject);
    child.on('exit', (code, signal) => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(new Error(`terminó con ${signal ?? `código ${code}`}`));
    });
  });
}

async function waitForApi(apiProcess) {
  const deadline = Date.now() + 120_000;

  while (Date.now() < deadline) {
    if (apiProcess.exitCode !== null) {
      throw new Error('El API terminó antes de estar listo.');
    }
    try {
      const response = await fetch(`${apiBase}/api/health`);
      if (response.ok) return;
    } catch {
      // El API todavía no escucha; se reintenta.
    }
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }

  throw new Error('El API no respondió a tiempo.');
}

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;

  for (const child of children) {
    if (child.exitCode === null) {
      child.kill('SIGTERM');
    }
  }

  setTimeout(() => process.exit(exitCode), 3_000).unref();
}

function watchChild(label, child) {
  child.on('exit', (code, signal) => {
    if (shuttingDown) return;
    console.error(
      `[start] ${label} terminó inesperadamente (${signal ?? `código ${code}`}). Reiniciando el servicio.`,
    );
    shutdown(code ?? 1);
  });
}

async function main() {
  const backendDir = path.join(rootDir, 'backend');
  const frontendDir = path.join(rootDir, 'frontend');

  if (process.env.SKIP_DB_MIGRATE !== '1') {
    console.log('[start] Generando esquema PostgreSQL y aplicando migraciones...');
    await runToCompletion(process.execPath, [path.join(backendDir, 'scripts', 'make-postgres-schema.mjs')], {
      cwd: rootDir,
    });
    await runToCompletion(
      process.execPath,
      [prismaCli, 'migrate', 'deploy', '--schema', 'prisma/postgres/schema.prisma'],
      { cwd: backendDir },
    );
    console.log('[start] Migraciones aplicadas.');
  }

  console.log(`[start] Iniciando API en ${apiBase}...`);
  const api = startProcess('api', process.execPath, ['dist/main.js'], {
    cwd: backendDir,
    env: { ...process.env, PORT: apiPort },
  });
  watchChild('api', api);

  await waitForApi(api);
  console.log('[start] API lista.');

  console.log(`[start] Iniciando aplicación Next.js en el puerto ${webPort}...`);
  const web = startProcess('web', process.execPath, [nextCli, 'start', '-H', '0.0.0.0', '-p', webPort], {
    cwd: frontendDir,
    env: { ...process.env, PORT: webPort },
  });
  watchChild('web', web);

  console.log(`[start] Servicio listo en el puerto ${webPort}.`);
}

process.on('SIGTERM', () => shutdown(0));
process.on('SIGINT', () => shutdown(0));

main().catch((error) => {
  console.error(`[start] Error fatal: ${error.message}`);
  shutdown(1);
});

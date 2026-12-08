// Carga .env antes de que Prisma construya el cliente.
try {
  process.loadEnvFile();
} catch {
  // En producción las variables vienen del entorno.
}

export {};

import type { NextConfig } from 'next';

/**
 * La aplicación y el API viven en el mismo servicio de Render. El navegador
 * llama a /backend/* (y /api/*) en el mismo origen y Next reenvía al API
 * NestJS local, que escucha en 127.0.0.1:4100. Así hay una sola URL y no
 * hacen falta CORS ni secretos compartidos entre servicios.
 *
 * BACKEND_URL puede ser el host local (http://127.0.0.1:4100) o una URL
 * completa (ej. https://api.midominio.com).
 */
function backendBaseUrl() {
  const raw = process.env.BACKEND_URL?.trim();
  const fallback = 'http://127.0.0.1:4100';
  if (!raw) return fallback;
  const withoutSlash = raw.replace(/\/+$/, '');
  return /^https?:\/\//i.test(withoutSlash) ? withoutSlash : `https://${withoutSlash}`;
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async rewrites() {
    const api = backendBaseUrl();
    return [
      {
        source: '/backend/:path*',
        destination: `${api}/api/:path*`,
      },
      {
        source: '/api/:path*',
        destination: `${api}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;

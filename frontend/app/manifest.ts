import type { MetadataRoute } from 'next';

/**
 * Manifiesto de la aplicación instalable (PWA).
 *
 * Chrome y Edge lo leen para ofrecer "Instalar aplicación", y con eso queda un
 * acceso directo en el escritorio y en el menú Inicio de Windows, con el ícono
 * del conciliador. Requiere HTTPS (Render lo entrega) y los íconos 192 y 512.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'MunchyRegional · Conciliador de Inventario',
    short_name: 'MunchyRegional',
    description:
      'Control y conciliación del inventario en consignación Munchy ↔ Regional mediante cargas masivas en Excel.',
    lang: 'es',
    dir: 'ltr',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: '#f8f5f2',
    theme_color: '#7f1d1d',
    categories: ['business', 'productivity'],
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-maskable-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
    shortcuts: [
      {
        name: 'Resumen conciliado',
        short_name: 'Resumen',
        url: '/',
        description: 'Inventario en consignación en una sola vista',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'Despachos / Entradas',
        short_name: 'Despachos',
        url: '/entradas',
        description: 'Cajas despachadas a PT-REGIONA',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'Facturación Regional',
        short_name: 'Facturación',
        url: '/salidas',
        description: 'Mangas consumidas por Regional',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'Inventario inicial',
        short_name: 'Inicial',
        url: '/inventario-inicial',
        description: 'Saldo de apertura en mangas',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'Inventario físico',
        short_name: 'Inventario',
        url: '/inventario',
        description: 'Toma física en PT-REGIONA',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
    ],
  };
}

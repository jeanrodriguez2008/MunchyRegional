/*
 * Service worker del Sistema Conciliador de Inventario.
 * Versión: 2026-12-02-3
 *
 * Objetivo: permitir instalar la app en el escritorio (Chrome/Edge lo exigen)
 * y mostrar una pantalla clara cuando no hay conexión.
 *
 * Decisión importante: NO se cachea nada. Los despliegues cambian los archivos
 * de Next y una caché vieja deja la interfaz desactualizada; además los datos
 * siempre vienen del API y necesitan red. Por eso cada visita pide todo al
 * servidor y, solo si la red falla, se responde con la pantalla sin conexión
 * que está incrustada aquí abajo.
 */
const OFFLINE_HTML = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Sin conexión · Conciliador de Inventario</title>
    <style>
      * { box-sizing: border-box; }
      body {
        margin: 0; min-height: 100vh; display: flex; align-items: center;
        justify-content: center; padding: 24px; background: #f6f7f5; color: #111827;
        font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
      }
      .card {
        width: 100%; max-width: 420px; padding: 32px 28px; text-align: center;
        background: #fff; border: 1px solid #e5e7eb; border-radius: 18px;
        box-shadow: 0 10px 30px rgba(16, 24, 40, 0.08);
      }
      svg.mark { width: 84px; height: 84px; border-radius: 20px; box-shadow: 0 8px 20px rgba(16, 24, 40, 0.14); }
      h1 { margin: 20px 0 8px; font-size: 19px; font-weight: 650; }
      p { margin: 0 0 6px; font-size: 13px; line-height: 1.6; color: #6b7280; }
      button {
        margin-top: 22px; width: 100%; padding: 11px 16px; font-size: 13px;
        font-weight: 600; color: #0b1220; background: #fbbf24; border: 0;
        border-radius: 10px; cursor: pointer;
      }
      button:hover { background: #fcd34d; }
      .hint { margin-top: 16px; font-size: 11px; color: #9ca3af; }
    </style>
  </head>
  <body>
    <main class="card">
      <svg class="mark" viewBox="0 0 84 84" role="img" aria-label="Sistema Conciliador de Inventario">
        <rect width="84" height="84" rx="20" fill="#0b1220" />
        <path d="M42 24v30" stroke="#fbbf24" stroke-width="3" stroke-linecap="round" />
        <path d="M24 30h36" stroke="#fbbf24" stroke-width="3" stroke-linecap="round" />
        <path d="M24 30l-7 12h14z" fill="none" stroke="#fbbf24" stroke-width="2.5" stroke-linejoin="round" />
        <path d="M60 30l-7 12h14z" fill="none" stroke="#fbbf24" stroke-width="2.5" stroke-linejoin="round" />
        <path d="M32 62h20" stroke="#fbbf24" stroke-width="3" stroke-linecap="round" />
        <path d="M40 54l7 7 13-15" fill="none" stroke="#34d399" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      <h1>Sin conexión</h1>
      <p>El servidor del conciliador está dormido o no está disponible.</p>
      <p>Reintentaremos automáticamente cada 5 segundos hasta reconectar.</p>
      <button type="button" id="retry-button" onclick="goToLogin()">Entrar ahora</button>
      <p id="retry-countdown" aria-live="polite"></p>
      <p class="hint">Los datos se guardan en Neon; nada se pierde por cerrar la app.</p>
    </main>
    <script>
      const TOTAL_SECONDS = 60;
      const RETRY_EVERY_SECONDS = 5;
      const PROBE_TIMEOUT_MS = 4000;
      const LOGIN_URL = '/login';

      let remaining = TOTAL_SECONDS;
      let untilRetry = RETRY_EVERY_SECONDS;
      let stopped = false;
      let checking = false;
      const countdown = document.getElementById('retry-countdown');
      const retryButton = document.getElementById('retry-button');

      function render() {
        countdown.textContent =
          'Tiempo restante: ' + remaining + ' s · Próximo intento: ' + untilRetry + ' s.';
      }

      function goToLogin() {
        window.location.replace(LOGIN_URL);
      }

      function stopAndGo() {
        if (stopped) return;
        stopped = true;
        clearInterval(clock);
        goToLogin();
      }

      async function isServerAwake() {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
        try {
          // Petición normal (no navegación): el service worker no la intercepta,
          // así comprobamos la red real antes de entrar a la app.
          const response = await fetch(LOGIN_URL, {
            method: 'GET',
            cache: 'no-store',
            redirect: 'follow',
            signal: controller.signal,
          });
          return response.ok;
        } catch {
          return false;
        } finally {
          clearTimeout(timeout);
        }
      }

      async function tryConnect() {
        if (stopped || checking) return;
        checking = true;
        retryButton.disabled = true;
        const awake = await isServerAwake();
        retryButton.disabled = false;
        checking = false;
        if (awake) stopAndGo();
      }

      const clock = setInterval(() => {
        if (stopped) return;
        remaining -= 1;
        untilRetry -= 1;

        if (remaining <= 0) {
          stopAndGo();
          return;
        }

        if (untilRetry <= 0) {
          untilRetry = RETRY_EVERY_SECONDS;
          void tryConnect();
        }

        render();
      }, 1000);

      render();
    </script>
  </body>
</html>`;

// La versión nueva no se activa sola: queda esperando a que la app avise con
// SKIP_WAITING. Así no se recarga una captura en curso sin permiso del usuario.

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// La app puede pedir que una versión nueva tome el control de inmediato en
// lugar de esperar a que se cierren todas las pestañas.
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // El API siempre va a la red: nunca se responde con datos guardados.
  if (url.pathname.startsWith('/backend/') || url.pathname.startsWith('/api/')) return;

  if (request.mode !== 'navigate') return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        // Un 502/503/504 suele significar que el servicio está despertando o
        // caído: es más claro mostrar la pantalla de reconexión.
        if ([502, 503, 504].includes(response.status)) return offlineResponse();
        return response;
      })
      .catch(() => offlineResponse()),
  );
});

function offlineResponse() {
  return new Response(OFFLINE_HTML, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}

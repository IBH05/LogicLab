# Bitácora de evolución

## Línea base

Commit `16910f8`, Node `v24.13.0`, npm `11.6.2` en Windows. `npx tsc --noEmit` y `npm run build` terminaron con código 0. `npx vitest run` obtuvo `73 passed`. `npm run test:e2e -- --project=chromium` obtuvo `25 passed`. `node scripts/verify-delivery.mjs` verificó los cinco originales y el bundle. Vite informó 117.52 kB gzip en el JavaScript inicial.

La CI existente define Chromium, Firefox, WebKit y un perfil móvil. Esta línea base se ejecutó en Chromium. El plan menciona `SPRINTS.md` y `BITACORA.md`, que aún no existían.

## Fase 0

Se añadió Hono para la API, Zod para la validación, y pg y el controlador de Neon para las conexiones con transacciones. Node 24 carga TypeScript y los archivos de entorno sin herramientas adicionales. La ruta de salud prepara una API sin cambios en la interfaz. La migración base conserva el SHA-256 `703256647e449050733aea290103906a5797717df80ae7cb9afbb2f5dcce0b6f`. El registro de cada migración se escribe dentro de su propia transacción y un bloqueo de sesión serializa ejecutores concurrentes.

PostgreSQL 17.12 se verificó mediante los binarios de Windows en un clúster separado (127.0.0.1:55432). db:reset y db:migrate terminaron con código 0. test:api obtuvo 4 aprobadas; Vitest obtuvo 73 aprobadas y Chromium 25 aprobadas. TypeScript, build y verify-delivery terminaron con código 0. Docker Compose y Vercel quedan sin ejecutar.

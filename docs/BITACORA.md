# Bitácora de evolución

## Línea base

Commit `16910f8`, Node `v24.13.0`, npm `11.6.2` en Windows. `npx tsc --noEmit` y `npm run build` terminaron con código 0. `npx vitest run` obtuvo `73 passed`. `npm run test:e2e -- --project=chromium` obtuvo `25 passed`. `node scripts/verify-delivery.mjs` verificó los cinco originales y el bundle. Vite informó 117.52 kB gzip en el JavaScript inicial.

La CI existente define Chromium, Firefox, WebKit y un perfil móvil. Esta línea base se ejecutó en Chromium. El plan menciona `SPRINTS.md` y `BITACORA.md`, que aún no existían.

## Fase 0

Se añadió Hono para la API, Zod para la validación, y pg y el controlador de Neon para las conexiones con transacciones. Node 24 carga TypeScript y los archivos de entorno sin herramientas adicionales. La ruta de salud prepara una API sin cambios en la interfaz. La migración base conserva el SHA-256 `703256647e449050733aea290103906a5797717df80ae7cb9afbb2f5dcce0b6f`. El registro de cada migración se escribe dentro de su propia transacción y un bloqueo de sesión serializa ejecutores concurrentes.

PostgreSQL 17.12 se verificó mediante los binarios de Windows en un clúster separado (127.0.0.1:55432). db:reset y db:migrate terminaron con código 0. test:api obtuvo 4 aprobadas; Vitest obtuvo 73 aprobadas y Chromium 25 aprobadas. TypeScript, build y verify-delivery terminaron con código 0. Docker Compose y Vercel quedan sin ejecutar.

## Fase A

El motor combina Quine–McCluskey, cobertura exacta acotada y una heurística de expansión, irredundancia y reducción. La cobertura se comprueba antes de mostrarla. El worker responde a la cancelación y se termina al cabo de un segundo si queda bloqueado. La calculadora incluye minterms, tabla 0/1/X, Karnaugh, ventana de filas y CSV. El editor puede simplificar circuitos de hasta 16 entradas por salida. La ruta tiene ahora 29 ejercicios.

`npx tsc --noEmit`, `npm run build` y `node scripts/verify-delivery.mjs` finalizaron con código 0. `npx vitest run` obtuvo 79 aprobadas y Chromium obtuvo 29. La prueba de aleatoriedad detectó una pérdida de cobertura durante REDUCE y se corrigió preservando las filas compartidas. Las mediciones están en [RENDIMIENTO.md](RENDIMIENTO.md). La cobertura extensa se resume en pantalla y el editor puede rechazar un dibujo cuyo resultado sea demasiado grande. Se usó un conjunto finito de funciones, no el dominio completo de 20 variables.

## Fase B

Se aplicaron 0002 a 0004 en logiclab_dev y logiclab_test con PostgreSQL 17.12 y se sembraron 29 ejercicios. Se eligió Argon2id con la dependencia nativa autorizada, se incorporaron 307 entradas de bloqueo y se usaron cookies de sesión con expiración deslizante. El progreso y el intento se escriben en una transacción. El historial exige consentimiento mediante la preferencia de la cuenta.

`npm run test:api` obtuvo 12 aprobadas, incluidas 20 peticiones concurrentes para la misma cuenta, borrado, exportación, migración con datos previos e idempotencia. TypeScript, build y el verificador de entrega finalizaron con código 0. Vitest obtuvo 79 aprobadas y Chromium 29. Durante la integración se ajustó el esquema de circuito para permitir la etiqueta vacía que ya genera el editor en compuertas internas. La sesión y Argon2id se probaron en Windows contra PostgreSQL local. Las cabeceras publicadas por Vercel y el driver Neon quedan sin ejecución.

La verificación sirve para retroalimentación de práctica. Las soluciones de referencia se entregan al cliente y el progreso importado del invitado es autodeclarado. El aviso de privacidad requiere revisión institucional.

## Fase C

Se añadió autoría docente, validación de definiciones, vista previa, edición versionada, códigos revocables y enlaces visitados por cuenta. La vista del invitado comparte el componente de resolución con los ejercicios del sistema. Las restricciones universales se evalúan construyendo un circuito de referencia. Las demás restricciones que no se pueden comprobar muestran un aviso.

`npm run test:api` obtuvo 15 aprobadas. La batería final de la fase obtuvo 79 unitarias y 30 en Chromium. El flujo por enlace se probó contra PostgreSQL real con dos contextos de navegador. La prueba del interruptor de compartir espera la confirmación de la API porque el estado visible refleja el código persistido. TypeScript, build y verificación de entrega finalizaron con código 0. La aprobación registrada no incluye una revisión didáctica de las definiciones de docentes.

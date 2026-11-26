# Bitácora y reportes de LogicLab

## Línea base

Commit `16910f8`, Node `v24.13.0`, npm `11.6.2`, Windows. `npx tsc --noEmit` y `npm run build` terminaron con código 0. `npx vitest run` obtuvo `73 passed`. `npm run test:e2e -- --project=chromium` obtuvo `25 passed`. El verificador confirmó la integridad de los cinco originales. Vite informó 117.52 kB gzip de JavaScript inicial.

La configuración previa incluía tres motores de navegador y un perfil móvil. La línea base se ejecutó en Chromium. Se crearon SPRINTS.md y esta bitácora para registrar las fases sin alterar los registros académicos previos.

## FASE 0 — REPORTE

1. **Resumen.** Se creó la API de salud y su proxy local. PostgreSQL tiene un entorno de desarrollo y otro de pruebas. CI quedó configurada con PostgreSQL 17, migraciones y pruebas de integración.
2. **Archivos.** `server/{app,dev,config}.ts`, `server/db/`, `api/[[...route]].ts`, `src/shared/schemas.ts`, `scripts/{migrate,seed,reset-db,admin-reset-password}.mjs`, `docker-compose.yml`, `.env.example`, configuraciones TypeScript y Vite, CI, `tests/api/migrations.test.mjs` y documentación.
3. **Decisiones.** Hono atiende la API y Zod valida configuración. Se usó Node HTTP local para evitar otra dependencia. El registro de migración se escribe dentro de la transacción declarada en el SQL y un bloqueo de sesión serializa los ejecutores.
4. **Pruebas.** `npm run db:reset` y `npm run db:migrate` → código 0. `npm run test:api` → `pass 4`. `npx tsc --noEmit` y `npm run build` → código 0. `npx vitest run` → `73 passed`. Chromium → `25 passed`. `node scripts/verify-delivery.mjs` → `OK`.
5. **Mediciones.** `Get-FileHash` en el original y la copia de Windows devolvió `703256647e449050733aea290103906a5797717df80ae7cb9afbb2f5dcce0b6f`. La consulta a pg_constraint en PostgreSQL 17.12 confirmó las 15 restricciones en cinco tablas. Los hashes se comparan sobre los archivos de la misma copia de trabajo.
6. **No verificado.** Verificación parcial del entorno reproducible. Docker Compose y el workflow remoto quedan sin ejecutar. Se usaron los binarios oficiales de PostgreSQL 17.12 en un clúster separado en 127.0.0.1:55432.
7. **Fuera de alcance.** Se conservó el otro servicio PostgreSQL presente en Windows. La siembra y los restablecimientos se habilitaron en la Fase B.
8. **Aceptación.** ✓ Reset y migración reproducen T2. ✓ Hash y alteración detectable. ✓ Pruebas previas intactas. ✓ CI definida. ✓ Interfaz intacta. ✗ Arranque con Docker en este equipo.
9. **Continuidad.** La autorización del usuario permitió continuar con A. Commit `4534b6b`.

## FASE A — REPORTE

1. **Resumen.** El motor v2 evalúa expresiones con bitsets y minimiza con condiciones X. La cobertura se verifica antes de devolver el resultado. La calculadora incorpora el worker cancelable y la tabla virtual. El editor admite hasta 16 entradas por salida. La ruta contiene 29 ejercicios.
2. **Archivos.** `src/logic/{minimize,boolean,circuit,karnaugh,exercises,path}.ts`, `src/workers/`, `src/hooks/useMinimize.ts`, `src/App.tsx`, `src/components/{AdvancedTruth,CircuitAnalysis,CircuitEditor,KarnaughView,Home}.tsx`, el benchmark, pruebas unitarias y de navegador, y documentación.
3. **Decisiones.** La búsqueda prioriza número de productos y desempata por literales. Se conserva la cobertura heurística si se agota el presupuesto. El worker revisa cancelación entre bloques y el cliente lo termina tras un segundo si sigue sin responder. La tabla monta una ventana y entrega un CSV para funciones mayores.
4. **Pruebas.** `npx tsc --noEmit`, `npm run build` y `node scripts/verify-delivery.mjs` → código 0. `npx vitest run` → `79 passed`. Chromium → `29 passed`. Se verificaron 200 funciones reproducibles, equivalencia de bitsets en 100 expresiones y el caso BCD contra búsqueda exhaustiva.
5. **Mediciones.** `node scripts/bench-minimize.mjs` recorrió siete tamaños y tres densidades con cinco repeticiones. Los tiempos, métodos y agotamientos están en [RENDIMIENTO.md](RENDIMIENTO.md).
6. **No verificado.** El benchmark cubre una muestra. La verificación visita las filas cubiertas por cada cubo y puede revisitar filas cuando hay solapamientos. El costo total en ese caso también depende de la suma de las coberturas. Un dibujo grande en el editor puede superar el límite de representación aunque la cobertura se haya calculado.
7. **Fuera de alcance.** Se registró que la traza histórica repetía la expansión de implicantes en la ruta síncrona. La Fase D la acotó como parte de las mejoras de rendimiento. Durante A se corrigió una pérdida de cobertura detectada en la reducción al conservar las filas compartidas.
8. **Aceptación.** ✓ Fuerza bruta, condiciones X y validez. ✓ Cancelación cooperativa y por terminación. ✓ Tabla virtual de 16 variables. ✓ Exactitud indicada por el motor. ✓ Banco de 29 ejercicios. ✓ Mediciones reales. ✗ Cota estricta O(2ⁿ) para coberturas con solapamientos.
9. **Continuidad.** Autorizada la Fase B. Commit `f38c88f`.

## FASE B — REPORTE

1. **Resumen.** Cuentas, sesiones, historial optativo, circuitos y progreso usan PostgreSQL. El servidor comprueba los cuatro tipos de respuesta y guarda el intento con su versión. La cuenta puede exportar y borrar los datos.
2. **Archivos.** Migraciones `0002` a `0004`, `server/{routes,middleware,security}/`, `src/shared/schemas.ts`, `scripts/{seed,admin-reset-password}.mjs`, `Privacy.tsx`, `vercel.json`, CI, pruebas de API y documentación.
3. **Decisiones.** Se usó Argon2id en Windows con el controlador autorizado y 307 entradas de bloqueo. La sesión almacena el hash de un token aleatorio. Las huellas de intentos y las preferencias se validan en la API. Para cotejar las bases académicas se probaron las migraciones con datos previos en un esquema descartable.
4. **Pruebas.** `npm run test:api` → `pass 12`. Incluye 20 intentos concurrentes, 15 aciertos acumulados incluyendo casos previos, CASCADE, exportación e idempotencia. `npx tsc --noEmit`, `npm run build` y el verificador → código 0. Vitest → `79 passed`. Chromium → `29 passed`.
5. **Mediciones.** `npm run db:seed` → `Ejercicios del sistema sembrados: 29`. La prueba comparó los conteos del escenario previo a las extensiones y conservó dos usuarios, tres ejercicios, dos progresos, tres intentos y cinco operaciones de historial.
6. **No verificado.** Driver Neon, cabeceras efectivas en Vercel y ejecución remota. El aviso de privacidad es un borrador institucional. Las soluciones de referencia llegan al navegador y el progreso importado es autodeclarado.
7. **Fuera de alcance.** La interfaz de cuenta pertenecía a D. La validación del circuito acepta las etiquetas vacías que usa el editor en las compuertas internas.
8. **Aceptación.** ✓ API local operativa. ✓ Aislamiento y errores estructurados. ✓ Cookies y límites. ✓ Borrado y exportación. ✓ Intentos verificados bajo concurrencia. ✓ Siembra y datos previos preservados.
9. **Continuidad.** Autorizada la Fase C. Commit `e47a6c9`.

## FASE C — REPORTE

1. **Resumen.** Los docentes pueden crear, previsualizar, editar, retirar y compartir sus ejercicios. Cada edición incrementa la versión y el intento conserva su versión original. Los invitados pueden practicar mediante un código vigente.
2. **Archivos.** `server/routes/autor.ts`, `src/shared/exercise-definition.ts`, `src/account/`, `src/components/{ExerciseAuthor,SharedExercise,ExercisesView}.tsx`, `src/Shell.tsx`, configuración Playwright, pruebas de API y navegador, y documentación.
3. **Decisiones.** La vista previa usa el mismo componente de resolución. La validación comprueba las variables y las expresiones mediante el motor. Para NAND o NOR se construye una solución de referencia. Otros límites de compuertas muestran el aviso de realizabilidad. El código de enlace se genera con aleatoriedad criptográfica y se puede regenerar.
4. **Pruebas.** `npm run test:api` → `pass 15`. `npx vitest run` → `79 passed`. Chromium con API → `30 passed`. TypeScript, build y verificador → código 0. El ciclo de autoría usó dos contextos de navegador y PostgreSQL 17.12.
5. **Mediciones.** La prueba de versiones confirmó los valores 1 y 2 en intentos almacenados. La prueba funcional comprobó el enlace original, su reemplazo y la revocación.
6. **No verificado.** Revisión didáctica de plantillas y prueba exhaustiva de realizabilidad para combinaciones arbitrarias de compuertas. El límite universal se aplica a la construcción que genera el motor.
7. **Fuera de alcance.** Se conservó la cabecera de cuenta para D. La prueba del interruptor espera la confirmación del servidor para leer el estado persistido.
8. **Aceptación.** ✓ Creación y acceso privado por defecto. ✓ Docente y autor autorizados. ✓ Ciclo crear, compartir, resolver y revocar. ✓ Versiones estables. ✓ Texto plano. ✓ Banco general limitado al sistema.
9. **Continuidad.** Autorizada la Fase D. Commit `910477f`.

## FASE D — REPORTE

1. **Resumen.** Se integraron cuentas, importación, historial y circuitos guardados. El menú móvil confina el foco y el editor admite cableado con teclado, ratón y gestos táctiles. Se cargan los módulos por ruta y el CSV se prepara en un worker.
2. **Archivos.** `src/Shell.tsx`, `src/account/`, `src/App.tsx`, `src/components/{AccessView,AccountView,CircuitLibrary,CalculatorHistory,GuestImport,SiteChrome,CircuitEditor,CircuitAnalysis,AdvancedTruth,ExercisesView,ExerciseAuthor,ui}.tsx`, estilos, motor y workers, verificador de entrega y pruebas de producto.
3. **Decisiones.** Se usó un diálogo nativo para el menú y eventos de puntero en la paleta. Se conservó el estado montado de las herramientas entre rutas. El progreso invitado y la copia local de una cuenta usan claves distintas. Las expresiones de 8 a 12 variables conservan las formas canónicas y de compuertas en el flujo del worker. La traza costosa se reserva a funciones pequeñas.
4. **Pruebas.** `npm run test:api` → `pass 16` en PostgreSQL 17.12. `npx vitest run` → `79 passed`. `npx tsc --noEmit` y `npm run build` → código 0. La matriz con `npm run test:e2e -- --workers=3` aprobó 38 en Chromium, 31 en Firefox y 31 en WebKit. En móvil falló el tutorial porque el destino de la prueba quedaba fuera del área visible. Se corrigieron las coordenadas de la prueba para pantallas estrechas. La repetición `npm run test:e2e -- --project=chromium --project=mobile --workers=3` → `69 passed, 7 skipped`, con 38 en Chromium y 31 en móvil. Los siete casos exclusivos de Chromium se omiten en los otros perfiles. La comprobación con la API apagada → `1 passed`. `node scripts/verify-delivery.mjs` → `OK`.
5. **Mediciones.** Vite → `101.44 kB gzip` para Inicio, con presupuesto de 150 kB. Playwright → mediana de 84.20 ms y máximo de 116.60 ms en cinco cargas locales. Véase [RENDIMIENTO.md](RENDIMIENTO.md).
6. **No verificado.** Lighthouse, lector de pantalla, zoom manual de 200 %, teléfono físico y lápiz. Los controles principales y los objetivos del menú móvil usan 44 px. Los pines del dibujo mantienen su tamaño geométrico y también se alcanzan con teclado.
7. **Fuera de alcance.** La revisión didáctica con estudiantes y la publicación quedan pendientes. Durante D se corrigió el desplazamiento nativo que interrumpía el cableado táctil. Las pruebas históricas se adaptaron al menú compacto, al token de resaltado y al ancho disponible del lienzo.
8. **Aceptación.** ✓ Cuenta con API real. ✓ Importación, historial y circuitos. ✓ Menú, teclado y gestos en emulación. ✓ Auditorías axe A/AA en los casos probados. ✓ Presupuesto de Inicio. ✓ Modo invitado. ✗ Auditoría manual y cobertura universal de objetivos de 44 px.
9. **Continuidad.** La rama local feat/fase-d-frontend contiene las cinco fases para revisión. Commit de implementación `ee01382`. La publicación requiere su propia autorización.

La copia de trabajo tiene un .env local ignorado por Git. Apunta al PostgreSQL 17.12 aislado en 127.0.0.1:55432. La base logiclab_dev contiene los 29 ejercicios sembrados.

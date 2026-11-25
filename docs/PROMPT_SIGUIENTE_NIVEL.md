# Prompt para el agente: LogicLab «siguiente nivel» (Fases 0, A, B, C y D)

## Cómo usar este documento (esta sección no es parte del prompt)

1. Pega **todo lo que está debajo de la línea «INICIO DEL PROMPT»** como instrucción inicial del agente.
2. El agente **no debe ejecutar todo de una vez**. Cada fase termina con un reporte y se detiene. Para avanzar, escribe el disparador de la fase, por ejemplo: `Ejecuta únicamente la FASE 0 y detente al terminar.`
3. Revisa el reporte de cada fase antes de dar la siguiente. Si algo no te convence, pide el cambio **antes** de continuar: las fases posteriores dependen de las anteriores.
4. Decisiones ya tomadas por ti: Vercel + Neon, sin proveedor de correo, ejercicios propios privados o por enlace, alcance A–D, trabajo local primero.

Disparadores: `FASE 0` · `FASE A` · `FASE B` · `FASE C` · `FASE D`.

---

## INICIO DEL PROMPT

# ROL Y CONTEXTO

Eres un desarrollador senior full-stack (TypeScript, React, PostgreSQL, seguridad web, accesibilidad). Trabajas en el repositorio **LogicLab**, una aplicación web educativa de álgebra booleana para estudiantes y docentes de electrónica digital. Debes llevarla de «prototipo local» a «producto usable por estudiantes y académicos», **sin romper nada de lo que ya funciona**.

## 0. Estado actual del repositorio (léelo y verifícalo; no lo supongas)

- **Stack frontend:** React, TypeScript estricto, Vite, Tailwind CSS v4, Lucide. Versiones exactas en `package.json` y `package-lock.json`. Node 24.x.
- **Motor lógico puro (sin React):** `src/logic/boolean.ts` (parser, AST, tabla de verdad, Quine-McCluskey con cobertura voraz, SOP/POS, NAND/NOR, pasos de simplificación), `src/logic/circuit.ts` (grafo de compuertas, simulación, ciclos, caminos, costo en chips, conversión a solo NAND/NOR, verificación de circuitos), `src/logic/karnaugh.ts`, `src/logic/exercises.ts` (27 ejercicios, verificación por equivalencia, generador aleatorio), `src/logic/path.ts` (ruta de 6 unidades), `src/logic/tutorial.ts`.
- **Interfaz:** `src/Shell.tsx` (navegación por hash `#/…`), `src/App.tsx` (calculadora), `src/components/` (`CircuitEditor`, `CircuitAnalysis`, `CircuitDiagram`, `KarnaughView`, `ExercisesView`, `Home`, `SiteChrome`, `ui.tsx`). Tokens de diseño en `src/styles.css` (`@theme static`).
- **Persistencia actual:** solo `localStorage` (último circuito, ejercicios resueltos, tutorial visto). **No hay servidor.** El sitio se publica como estático en Vercel.
- **Base de datos:** existe un modelo PostgreSQL diseñado y validado **por separado**, en la carpeta `T2 Actividad - 3 Diseño del Modelo de Datos/` (esquema en `LogicLab_Esquema_PostgreSQL.sql`; 5 tablas: `usuarios`, `ejercicios`, `intentos`, `historial`, `progreso`). **No está conectada a la aplicación.**
- **Pruebas:** 73 unitarias (Vitest) y 25 de navegador (Playwright) al commit `16910f8`, ejecutadas solo en Chromium. Script de entrega: `node scripts/verify-delivery.mjs`.
- **Documentación que debes mantener al día:** `README.md`, `docs/ARQUITECTURA.md`, `docs/REQUISITOS.md`, `docs/SPRINTS.md`, `docs/BITACORA.md`, `docs/DESPLIEGUE.md`.
- **Límites conocidos que debes respetar y ampliar con honestidad:** la simplificación voraz no garantiza el mínimo global; el cálculo es síncrono y exponencial (una función de 12 variables tardó unos 34 s); el editor limita la simplificación a 10 entradas; el arrastre desde la paleta del editor usa HTML5 y **no funciona en pantallas táctiles**; no hay pruebas con estudiantes ni en dispositivos físicos.

**Antes de escribir código:** lee `README.md`, `docs/`, `package.json`, los archivos citados y la carpeta del modelo de datos. Ejecuta la línea base (`npx tsc --noEmit`, `npx vitest run`, `npm run build`) y **anota los números reales**. Si algo difiere de lo que dice este prompt, repórtalo y no lo asumas.

## 1. Objetivo

Que LogicLab sea **útil de verdad** para estudiantes y académicos:
- un **motor de cálculo** que soporte funciones mucho mayores (hasta ~16–20 variables, con límites honestos) y **condiciones «no importa»**, sin congelar la interfaz;
- un **backend** con cuentas, base de datos real, historial, intentos y sincronización del progreso;
- **ejercicios propios** que los docentes crean y comparten por enlace;
- un **frontend de nivel producto**: cuentas, móvil, táctil, teclado, accesibilidad y rendimiento.

## 2. Alcance

**DENTRO:** Fase 0 (fundaciones), A (motor v2), B (backend y cuentas), C (ejercicios propios), D (frontend de producto).

**FUERA (no lo implementes, ni siquiera «de paso»):** circuitos secuenciales; detección de riesgos (*hazards*); grupos, asignaciones, paneles de docente y modos de examen; envío de correo (verificación y recuperación por correo); inicio de sesión con Google u otros proveedores; catálogo público de ejercicios; internacionalización; analítica de terceros; aplicación móvil nativa. Si algo del trabajo parece requerirlo, **detente y pregunta**.

## 3. Reglas inviolables

1. **Honestidad.** No inventes mediciones, capturas, estados de Jira, resultados de pruebas ni cifras. Todo número que reportes sale de un comando que ejecutaste; cita el comando y el resultado. Lo que no pudiste verificar va en «No verificado».
2. **Trabajo local primero.** Desarrolla y prueba contra **PostgreSQL local** (Docker). **No despliegues, no crees recursos en Vercel ni Neon, no hagas push a `main`, y no uses credenciales de producción.** La publicación la autoriza el usuario en una fase aparte. Trabaja en una rama local por fase (`feat/fase-0-fundaciones`, `feat/fase-a-motor`, `feat/fase-b-backend`, `feat/fase-c-ejercicios`, `feat/fase-d-frontend`), con commits pequeños en español (`feat:`, `fix:`, `test:`, `docs:`, `chore:`). Solo puedes hacer push de **la rama de trabajo** si el usuario lo pide.
3. **No rompas lo existente.** Los 73 tests unitarios y los 25 de navegador deben seguir pasando en cada fase, salvo cambios deliberados y justificados que expliques (por ejemplo, el conteo de ejercicios).
4. **No toques los originales académicos** (`*.pdf`, `U1Act1 - Equipo 3.docx`, `calculadora_booleana.tsx`, `evidencia/documentos`, `evidencia/codigo-original`) **ni modifiques** `LogicLab_Esquema_PostgreSQL.sql`. El esquema solo se **extiende** con migraciones nuevas.
5. **Cero secretos en el repositorio.** Solo `.env.example` con valores de desarrollo local ficticios. `.env*` ya está en `.gitignore`.
6. **No agregues dependencias sin justificarlas.** Lista cerrada permitida: `hono`, `zod`, `pg`, `@neondatabase/serverless`, `@node-rs/argon2` (o `bcryptjs` como alternativa documentada), y como desarrollo `tsx`, `dotenv`. Cualquier otra requiere pedir permiso con justificación y alternativa sin dependencia.
7. **Compatibilidad hacia atrás de las funciones públicas** de `src/logic/*`: no cambies firmas existentes; agrega funciones nuevas.
8. **Sin cambios fuera del alcance de la fase.** Si detectas un defecto no relacionado, regístralo en el reporte; no lo arregles dentro de la fase.
9. **Español** en la interfaz, los mensajes de error, los commits y la documentación.

## 4. Protocolo de ejecución

- Ejecuta **solo la fase que el usuario indique** y **detente** al terminar. No empieces la siguiente.
- Por cada fase: (a) plan breve con los archivos que vas a crear o tocar; (b) implementación; (c) pruebas nuevas **escritas junto con el código**; (d) ejecución de toda la batería; (e) actualización de la documentación; (f) reporte.
- **Batería obligatoria al cierre de cada fase:** `npx tsc --noEmit`, `npx vitest run`, `npm run build`, pruebas de navegador en Chromium (si el Playwright del proyecto pide otra versión de Chromium, usa el instalado en el entorno con una configuración **temporal que no se commitea**), y `node scripts/verify-delivery.mjs`. Restaura con `git checkout evidencia` los archivos que las pruebas sobrescriban en `evidencia/` antes de commitear.
- Si una prueba falla, **entiende la causa**: no debilites una prueba para que pase. Distingue un defecto del producto de una expectativa mal escrita y dilo en el reporte.
- Si una decisión no está en este prompt y cambia el comportamiento visible o la seguridad, **pregunta antes de seguir**.

### Formato obligatorio del reporte de cada fase

```
FASE X — REPORTE
1. Resumen (3–5 líneas)
2. Archivos creados / modificados (lista)
3. Decisiones tomadas y por qué (incluye alternativas descartadas)
4. Pruebas: comando → resultado literal (conteos reales)
5. Mediciones reales (si aplica): tabla con comando, entorno y valores
6. No verificado / límites / deuda técnica
7. Defectos encontrados fuera de alcance
8. Criterios de aceptación: ✔/✘ uno por uno
9. Qué necesito del usuario para continuar
```

---

# FASE 0 — FUNDACIONES

**Objetivo:** estructura, base de datos local reproducible y CI, sin cambiar el comportamiento visible.

### 0.1 Estructura de carpetas (créala exactamente así)

```
server/
  app.ts                 # aplicación Hono (rutas, middleware); no abre puertos
  dev.ts                 # arranque local en http://127.0.0.1:8787
  config.ts              # lee y valida variables de entorno con zod
  db/
    client.ts            # query() y withTransaction(); driver por DB_DRIVER
    migrations/          # SQL numerado
  middleware/            # seguridad, sesión, límites, errores
  routes/                # auth.ts, cuenta.ts, progreso.ts, ejercicios.ts, circuitos.ts, historial.ts
api/
  [[...route]].ts        # entrada de Vercel: reexporta la app Hono con el adaptador oficial
src/shared/
  schemas.ts             # esquemas zod compartidos cliente/servidor
scripts/
  migrate.mjs  seed.mjs  admin-reset-password.mjs
docker-compose.yml
.env.example
tsconfig.server.json
```

### 0.2 Base de datos local

- `docker-compose.yml` con **PostgreSQL 17** (mismo mayor que el documentado en T2), puerto `5432` solo en `127.0.0.1`, volumen nombrado, base `logiclab_dev` y una segunda `logiclab_test` creada por un script de inicio. Credenciales de desarrollo **ficticias** en `.env.example`.
- Si Docker no está disponible en el entorno, **no lo simules**: documenta cómo instalar PostgreSQL 17 local y marca la fase «parcialmente verificada».
- Variables (`.env.example`): `DATABASE_URL`, `DB_DRIVER=pg`, `APP_ORIGIN=http://127.0.0.1:5173`, `SESSION_DAYS=7`, `NODE_ENV=development`.
- `server/config.ts` falla al arrancar con un mensaje claro si falta alguna variable o es inválida.

### 0.3 Cliente de base de datos

`server/db/client.ts` exporta `query(text, params)` y `withTransaction(fn)`. Si `DB_DRIVER=pg` usa `pg.Pool`; si `neon` usa `@neondatabase/serverless`. **Solo SQL parametrizado.** Prohibido concatenar valores en consultas. Sin ORM.

### 0.4 Migraciones

- `scripts/migrate.mjs`: crea `schema_migrations(version TEXT PRIMARY KEY, checksum TEXT NOT NULL, aplicado_en TIMESTAMPTZ NOT NULL DEFAULT now())`; aplica en orden los `.sql` de `server/db/migrations/` que falten; **guarda el SHA-256** de cada archivo y **falla** si un archivo ya aplicado cambió. Cada archivo lleva su propio `BEGIN; … COMMIT;`; el ejecutor no envuelve en otra transacción.
- **`0001_t2_base.sql` = copia literal de `LogicLab_Esquema_PostgreSQL.sql`** (sin modificar el original). Prueba que lo demuestre: compara los hashes del contenido tras copiar.
- Scripts de `package.json`: `db:up`, `db:down`, `db:migrate`, `db:seed`, `db:reset` (borra y recrea **solo** `logiclab_dev`, con confirmación), `dev:api`, `test:api`.

### 0.5 TypeScript, desarrollo y CI

- `tsconfig.server.json` para `server/`, `api/`, `scripts` y `src/shared`; el `tsconfig.json` existente sigue cubriendo la app. `npm run typecheck` ejecuta ambos.
- Vite: proxy de `/api` a `http://127.0.0.1:8787` en desarrollo.
- Workflow de CI existente: añade un servicio `postgres:17`, ejecuta migraciones y las pruebas de integración. Mantén las ya existentes.

### 0.6 Pruebas y aceptación de la Fase 0

- Prueba de integración: levantar `logiclab_test`, aplicar migraciones desde cero y comprobar que existen las **5 tablas y las 15 restricciones** que documenta `IMPLEMENTACION_POSTGRESQL.md` (consulta el catálogo `pg_constraint`; si el conteo real difiere, repórtalo).
- Prueba: modificar un archivo de migración ya aplicado hace fallar `migrate.mjs`.
- **Aceptación:** `db:reset && db:migrate` deja el esquema T2 idéntico; tests previos intactos; CI definido; ningún cambio visible en la app.

---

# FASE A — MOTOR DE CÁLCULO v2

**Objetivo:** funciones grandes y condiciones «no importa», sin bloquear la interfaz, con resultados siempre verificados.

### A.1 Modelo de datos del motor (módulo nuevo `src/logic/minimize.ts`)

```ts
export type FunctionSpec = {
  vars: string[];          // 1..20, orden = bit más significativo primero
  on: number[];            // minterms con salida 1
  dc: number[];            // «no importa»; disjunto de `on`
};
export type Cube = { value: number; mask: number }; // mask=1 → variable libre (guion)
export type MinimizeResult = {
  terms: Cube[];
  exact: boolean;          // true solo si se probó que es un mínimo
  method: 'exacto' | 'heuristico';
  timedOut: boolean;
  stats: { primes?: number; iterations?: number; elapsedMs: number };
};
```

### A.2 Algoritmos (impleméntalos en TypeScript puro, sin dependencias)

1. **Implicantes primos con `dc`:** Quine-McCluskey donde los `dc` participan en las combinaciones pero **no** se exigen en la cobertura.
2. **Cobertura exacta:** extracción de primos esenciales, dominancia de filas y columnas, y **ramificación y acotación** (equivalente a Petrick) con **presupuesto de nodos** (por defecto 200 000) y de tiempo. Si se agota, **no devuelvas como exacto**: pasa a heurístico o devuelve la mejor cobertura con `exact:false`.
3. **Heurístico estilo Espresso** para muchas variables: representación de la función en `Uint8Array(2**n)` con 0 = apagado, 1 = encendido, 2 = «no importa» (n ≤ 20 ⇒ ≤ 1 MiB). Bucle **EXPAND → IRREDUNDANT → REDUCE** hasta no mejorar o agotar el plazo. EXPAND quita literales de un cubo mientras no cubra ningún minterm apagado. Plazo por defecto **10 000 ms**; comprobación cooperativa de cancelación cada N iteraciones.
4. **Selección automática:** exacto si `vars ≤ 10` (y dentro del presupuesto); heurístico si no. Parámetro para forzar uno u otro.
5. **Verificación obligatoria:** antes de devolver cualquier resultado, comprueba en O(2ⁿ) que **cubre todos los `on` y ningún minterm apagado** (los `dc` son libres). Si falla, lanza un error con los datos: es un defecto, no un resultado.

### A.3 Tabla de verdad en paralelo de bits

Para evaluar una expresión con hasta 20 variables **no recorras 2²⁰ filas con el AST**: evalúa con **bitsets** (`Uint32Array`), una columna por variable y operaciones `&`, `|`, `^`, `~` por palabras. Función nueva `truthBitset(ast, vars): Uint32Array` con pruebas contra el evaluador actual (`evaluateAst`) para n ≤ 10.

### A.4 Web Worker

- `src/workers/minimize.worker.ts`. Protocolo de mensajes tipado:
  - cliente → worker: `{type:'run', id, spec, options}` y `{type:'cancel', id}`;
  - worker → cliente: `{type:'progress', id, stage, pct}`, `{type:'result', id, result}`, `{type:'error', id, message}`.
- Hook `src/hooks/useMinimize.ts`: `{ run, cancel, status, progress, result, error }`. **Cancelación en dos niveles:** cooperativa; si no hay confirmación en 1 000 ms, `worker.terminate()` y recrear el worker.
- El hilo principal **nunca** calcula minimización ni tablas de más de 2¹² filas.

### A.5 Integración en la interfaz

- **Calculadora:** límite sube a **20 variables**. Más de 10 variables o estimación pesada ⇒ usa el worker con **barra de progreso y botón Cancelar**. El resultado muestra una insignia **«Mínimo exacto»** o **«Heurístico: no garantiza el mínimo»**, y avisa si hubo tiempo agotado.
- **Tabla de verdad grande:** **ventana virtual** hecha a mano (renderiza solo las filas visibles) hasta 2¹⁶ filas; por encima de 16 variables **no se dibuja la tabla**: se muestran conteos de minterms, la cobertura y un botón para descargar CSV.
- **Editor:** el tope de simplificación sube de 10 a 16 entradas usando el worker.
- **«No importa»:** nueva entrada en la calculadora para definir una función por minterms: `Σ m(1,2,5) + d(0,7)` con nombres de variables (`A,B,C`). Editor de tabla de verdad donde cada celda de salida alterna **0 / 1 / X**. `buildKarnaugh` acepta `dc` y `KarnaughView` pinta las celdas X; los grupos pueden incluirlas.
- Las funciones existentes de `boolean.ts` **conservan su firma y su comportamiento**; `calculateExpression` usa el motor nuevo solo por encima de 10 variables o si se activa explícitamente, y sigue devolviendo `isExact` coherente.

### A.6 Ejercicios nuevos con «no importa»

Extiende el tipo `Exercise` con `dontCare?: number[]` y `kind: 'simplify'` con semántica de `dc` (la respuesta es correcta si cubre todos los `on`, ningún apagado y cualquier `dc`). Agrega **2 ejercicios** a la unidad «Simplificación» (ids estables): `siete-seg-a` (segmento *a* de un display de 7 segmentos con entrada BCD; 10–15 no importa) y `bcd-multiplo-3` (detector de múltiplos de 3 en BCD; 10–15 no importa). Actualiza `path.ts`, los conteos (27 → 29) en pruebas, README, Home y documentación.

### A.7 Pruebas de la Fase A (todas obligatorias)

- Exactitud: para n ≤ 4, compara el resultado **exacto** con una **búsqueda por fuerza bruta** del mínimo número de términos y literales.
- Propiedad: 200 funciones aleatorias (semilla fija) con n entre 3 y 8, con y sin `dc`: el resultado **siempre** pasa la verificación (A.2.5).
- `dc`: caso conocido del display de 7 segmentos con resultado esperado verificado por fuerza bruta.
- Worker: pruebas del protocolo (resultado, progreso, cancelación cooperativa y por `terminate`) y que la interfaz sigue respondiendo (E2E: durante un cálculo pesado se puede pulsar Cancelar).
- `truthBitset` equivale a `evaluateAst` en 100 expresiones aleatorias.
- **Mediciones reales** con `scripts/bench-minimize.mjs` para n = 8, 10, 12, 14, 16, 18, 20 (densidades 0.25 / 0.5 / 0.75, 5 repeticiones, semilla fija): reporta mediana y máximo, método usado y si hubo tiempo agotado. Escribe los **valores reales medidos** en `docs/RENDIMIENTO.md` junto con el equipo y la versión de Node. **No promete tiempos que no mediste.** Compara con la línea base: 12 variables tardaban ~34 s en el motor anterior.

### A.8 Aceptación de la Fase A

Las pruebas pasan; 16 variables no congelan la interfaz; la cancelación funciona; la insignia de exactitud nunca dice «exacto» sin haberlo probado; `docs/RENDIMIENTO.md` tiene números reales; los 73 + 25 tests previos pasan.

---

# FASE B — BACKEND, CUENTAS Y BASE DE DATOS

**Objetivo:** cuentas seguras, historial, intentos verificados en el servidor, progreso sincronizado y circuitos guardados.

### B.1 Migraciones nuevas (créalas con este contenido; ajusta solo si una restricción choca con datos reales y **explícalo**)

**`0002_auth_sesiones.sql`**
```sql
BEGIN;
UPDATE usuarios SET correo = lower(btrim(correo));
ALTER TABLE usuarios
  ADD COLUMN rol VARCHAR(12) NOT NULL DEFAULT 'estudiante',
  ADD COLUMN correo_verificado BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN guardar_historial BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN acepto_privacidad_en TIMESTAMPTZ,
  ADD COLUMN actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  ADD CONSTRAINT ck_usuarios_rol CHECK (rol IN ('estudiante','docente')),
  ADD CONSTRAINT ck_usuarios_correo_minusculas CHECK (correo = lower(correo));
CREATE TABLE sesiones (
  id_sesion UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  id_usuario UUID NOT NULL REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
  token_hash BYTEA NOT NULL UNIQUE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  ultimo_uso_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  expira_en TIMESTAMPTZ NOT NULL,
  user_agent VARCHAR(200)
);
CREATE INDEX idx_sesiones_usuario ON sesiones(id_usuario);
CREATE INDEX idx_sesiones_expira ON sesiones(expira_en);
CREATE TABLE limites_uso (
  clave VARCHAR(200) NOT NULL,
  ventana TIMESTAMPTZ NOT NULL,
  contador INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (clave, ventana)
);
COMMIT;
```

**`0003_ejercicios_v2.sql`**
```sql
BEGIN;
ALTER TABLE ejercicios
  ADD COLUMN clave VARCHAR(64) UNIQUE,
  ADD COLUMN tipo VARCHAR(12) NOT NULL DEFAULT 'expression',
  ADD COLUMN origen VARCHAR(10) NOT NULL DEFAULT 'sistema',
  ADD COLUMN id_autor UUID REFERENCES usuarios(id_usuario) ON DELETE SET NULL,
  ADD COLUMN visibilidad VARCHAR(10) NOT NULL DEFAULT 'privado',
  ADD COLUMN codigo_compartir VARCHAR(12) UNIQUE,
  ADD COLUMN unidad VARCHAR(24),
  ADD COLUMN orden INTEGER,
  ADD COLUMN version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN definicion JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  ADD CONSTRAINT ck_ejercicios_tipo CHECK (tipo IN ('expression','simplify','truth','circuit')),
  ADD CONSTRAINT ck_ejercicios_origen CHECK (origen IN ('sistema','usuario')),
  ADD CONSTRAINT ck_ejercicios_visibilidad CHECK (visibilidad IN ('privado','enlace')),
  ADD CONSTRAINT ck_ejercicios_definicion CHECK (jsonb_typeof(definicion) = 'object');
CREATE INDEX idx_ejercicios_autor ON ejercicios(id_autor) WHERE origen = 'usuario';
COMMIT;
```
Reglas de datos: los ejercicios del **sistema** son visibles para todos (la `visibilidad` solo aplica a los de usuario). Al borrar una cuenta, sus ejercicios **no se borran**: `id_autor` queda en NULL y `activo=false` (esto evita chocar con `intentos.id_ejercicio ON DELETE RESTRICT` del esquema T2). Mapeo con las columnas T2: `dificultad` ← nivel 1/2/3 = `basico`/`intermedio`/`avanzado`; `expresion_objetivo` ← primera salida (o la expresión de partida en «simplify»); `respuesta_esperada` ← todas las salidas unidas con `; `. La `definicion` JSONB guarda el ejercicio completo (variables, salidas, `start`, `allowedGates`, `maxGates`, `dontCare`, pistas y explicación).

**`0004_intentos_progreso_v2.sql`**
```sql
BEGIN;
ALTER TABLE intentos
  ADD COLUMN respuesta_json JSONB,
  ADD COLUMN pistas_usadas SMALLINT NOT NULL DEFAULT 0,
  ADD COLUMN vio_solucion BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN version_ejercicio INTEGER NOT NULL DEFAULT 1,
  ADD CONSTRAINT ck_intentos_pistas CHECK (pistas_usadas >= 0);
CREATE TABLE resueltos (
  id_usuario UUID NOT NULL REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
  id_ejercicio UUID NOT NULL REFERENCES ejercicios(id_ejercicio) ON DELETE CASCADE,
  resuelto_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (id_usuario, id_ejercicio)
);
CREATE TABLE circuitos_guardados (
  id_circuito UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  id_usuario UUID NOT NULL REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
  nombre VARCHAR(120) NOT NULL CHECK (length(btrim(nombre)) > 0),
  definicion JSONB NOT NULL,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_circuitos_usuario ON circuitos_guardados(id_usuario, actualizado_en DESC);
COMMIT;
```
**Siembra** (`scripts/seed.mjs`, idempotente con `INSERT … ON CONFLICT (clave) DO UPDATE`): inserta los ejercicios del sistema leyendo `EXERCISES` de `src/logic/exercises.ts` (fuente canónica; no dupliques contenido a mano), con `clave` = id actual, `origen='sistema'`, `unidad` y `orden` según `path.ts`. Prueba: tras sembrar hay tantas filas `origen='sistema'` como ejercicios en código, y volver a sembrar no duplica.

### B.2 Autenticación (sin correo)

- **Registro** `POST /api/auth/registro` con `{ nombre, correo, password, rol, aceptoPrivacidad }`. `nombre` 1–120 caracteres (recortado, sin caracteres de control); `correo` válido, normalizado a minúsculas, único (409 si existe); `rol` ∈ {`estudiante`,`docente`} (**autodeclarado**, solo habilita crear ejercicios propios, sin privilegios de administración); `aceptoPrivacidad` obligatorio `true`. Crea en **una transacción** el usuario y su fila en `progreso`. Inicia sesión automáticamente.
- **Contraseña:** mínimo 10 y máximo 128 caracteres, normalizada NFKC, distinta del correo y fuera de una lista embebida de contraseñas comunes (≥ 200 entradas). Hash **Argon2id** (parámetros OWASP: memoria 19 456 KiB, 2 iteraciones, paralelismo 1) con `@node-rs/argon2`; si no funciona en Vercel, usa `bcryptjs` con costo 12 y **documenta la razón**. Nunca registres contraseñas ni hashes.
- **Inicio de sesión** `POST /api/auth/login`. Mensaje **genérico** («Correo o contraseña incorrectos») sin distinguir causa; tiempo de respuesta similar si el usuario no existe (ejecuta un hash ficticio).
- **Sesiones:** token aleatorio de 32 bytes (`crypto.randomBytes`), se guarda **solo su SHA-256** en `sesiones.token_hash`. Cookie `ll_session`: `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` fuera de desarrollo; vigencia deslizante de `SESSION_DAYS` con tope absoluto de 30 días. `POST /api/auth/logout` borra la sesión. Una limpieza oportunista elimina sesiones vencidas.
- **Sin recuperación de contraseña por correo (decisión del usuario):** documenta en `docs/` que **olvidar la contraseña implica perder el acceso** en esta versión. Provee `scripts/admin-reset-password.mjs <correo>` (solo operador, con acceso a la base) que fija una contraseña temporal aleatoria impresa en consola y revoca las sesiones. Endpoint autenticado `POST /api/auth/cambiar-password` `{actual, nueva}` que exige la actual y revoca las demás sesiones.
- **Límites de uso** (tabla `limites_uso`, ventana fija): 5 inicios de sesión fallidos por correo y 30 por IP cada 15 min; 5 registros por IP por hora; respuestas 429 con `Retry-After`. La IP se toma de la cabecera de confianza de la plataforma; **guarda solo un hash** de la IP, nunca la IP.
- **Aviso honesto en la interfaz y en la documentación:** al no verificarse el correo, cualquiera puede registrar una dirección ajena; **el correo no es una identidad verificada** en esta versión.

### B.3 Seguridad transversal

- **CSRF:** toda petición con método distinto de GET/HEAD debe tener `Content-Type: application/json` y una cabecera `Origin` incluida en la lista permitida (`APP_ORIGIN`); si no, 403.
- **Cabeceras** (middleware y `vercel.json`): `Content-Security-Policy` (`default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`; el worker se carga de `'self'`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` restrictiva, y `Strict-Transport-Security` solo en producción.
- **Validación:** todo cuerpo y parámetro se valida con `zod` (`src/shared/schemas.ts`); rechaza campos extra. **Tamaños máximos:** cuerpo 256 KB (413 si se excede); expresiones 2 000 caracteres; circuitos ≤ 200 nodos y ≤ 400 cables; variables ≤ 20.
- **Autorización:** cada consulta de datos de usuario filtra por `id_usuario` de la sesión (nunca del cuerpo). Prueba explícita de que el usuario A no puede leer ni modificar recursos del usuario B (circuitos, ejercicios privados, progreso).
- **Errores:** formato único `{ "error": { "codigo": "…", "mensaje": "…", "detalles": … } }` con 400/401/403/404/409/413/429/500. Los 500 no filtran trazas ni SQL.
- **Registros (logs):** estructurados, sin contraseñas, tokens, correos ni cuerpos completos.

### B.4 Contrato de la API (prefijo `/api`)

| Método y ruta | Auth | Función |
|---|---|---|
| `POST /auth/registro` · `POST /auth/login` · `POST /auth/logout` | — / sesión | Cuenta y sesión |
| `GET /auth/yo` | sesión | Usuario actual (`id, nombre, correo, rol, guardarHistorial`) o 401 |
| `POST /auth/cambiar-password` | sesión | Cambia la contraseña (exige la actual) |
| `PATCH /cuenta` | sesión | Cambia `nombre` y `guardarHistorial` |
| `GET /cuenta/exportar` | sesión | JSON con **todos** los datos del usuario |
| `DELETE /cuenta` `{password}` | sesión | Borra la cuenta y sus datos (ver B.5) |
| `GET /progreso` | sesión | Claves resueltas, contadores de `progreso` y última actividad |
| `POST /progreso/importar` `{claves:[…]}` | sesión | Migra los resueltos del navegador: solo claves de ejercicios del sistema que existan, idempotente, máximo 200; **es progreso autodeclarado** |
| `GET /ejercicios` | opcional | Ejercicios del sistema; con sesión y `?mios=1`, los del usuario |
| `GET /ejercicios/:ref` | opcional | `ref` = UUID, `clave` o `codigo_compartir`; los privados solo para su autor |
| `POST /ejercicios/:id/intentos` | sesión | Verifica y registra un intento (ver B.6) |
| `GET /circuitos` · `POST /circuitos` · `PUT /circuitos/:id` · `DELETE /circuitos/:id` | sesión | Circuitos guardados (máx. 50 por usuario, 200 KB cada uno) |
| `POST /historial` · `GET /historial?limite=50` | sesión | Solo si `guardarHistorial` es verdadero (por defecto **falso**); `POST` acepta lotes ≤ 20 |

(`POST/PUT/DELETE /ejercicios` y `POST /ejercicios/:id/codigo` se agregan en la Fase C.)

### B.5 Privacidad (decisión del usuario: sí se guardan nombres y correos)

- Página `#/privacidad` con un **aviso genérico y honesto**: qué se guarda (nombre, correo, rol, progreso, intentos, circuitos, historial si se activa), para qué, que no se vende ni comparte, que el correo no se verifica, cómo exportar y borrar. Márcalo como **borrador pendiente de revisión por la institución**.
- `GET /cuenta/exportar` devuelve todo lo del usuario. `DELETE /cuenta` borra **en una transacción**: sesiones, `progreso`, `resueltos`, `historial`, `intentos`, `circuitos_guardados` y el usuario; los ejercicios que creó quedan con `id_autor=NULL` y `activo=false` (B.1). Prueba que tras borrar no quedan filas con ese `id_usuario` en ninguna tabla.
- Historial **desactivado por defecto** y activable en la cuenta.

### B.6 Intentos verificados en el servidor

`POST /api/ejercicios/:id/intentos` recibe `{ respuesta, duracionMs, pistasUsadas, vioSolucion }`; `respuesta` depende del tipo:
- `expression`/`simplify`: `{ texto }` → `checkExpressionAnswer` de `src/logic/exercises.ts`;
- `truth`: `{ salidas: (0|1)[] }` → `checkTruthAnswer`;
- `circuit`: `{ circuito }` → `checkCircuit`.

**El servidor reutiliza el mismo código de `src/logic`** (no lo reescribas) y **nunca confía en un «correcto» enviado por el cliente.** En **una transacción**: inserta en `intentos` (con `respuesta_json`, `version_ejercicio`), actualiza `progreso` (`intentos_total`, y `intentos_correctos` si acierta), y si fue correcto y `vioSolucion=false`, inserta en `resueltos` con `ON CONFLICT DO NOTHING`. Mantén el invariante `intentos_correctos ≤ intentos_total` (el CHECK de T2) y pruébalo bajo concurrencia (20 intentos simultáneos del mismo usuario). Límite de 60 intentos por usuario por 10 min. **Aclara en la documentación** que las soluciones de referencia viajan al cliente y que esto **no es un sistema de calificación a prueba de trampas**.

### B.7 Pruebas de la Fase B

- Integración contra `logiclab_test`: registro, login, logout, sesión vencida, cambio de contraseña (revoca otras sesiones), borrado de cuenta completo, exportación.
- Seguridad: CSRF (Origin ajeno ⇒ 403), tipo de contenido incorrecto, 413 por tamaño, límites 429 (con `Retry-After`), enumeración de usuarios (mismos mensaje y tiempo aproximado), aislamiento entre usuarios, SQL malicioso en parámetros, cookies con los atributos correctos.
- Intentos: respuesta correcta e incorrecta para cada tipo; el cliente no puede marcar «correcto»; concurrencia; idempotencia de `resueltos`; `vioSolucion` no cuenta como resuelto.
- Migraciones 0002–0004 aplican sobre una base que ya tiene datos de ejemplo T2 (2 usuarios, 3 ejercicios) sin perderlos.

### B.8 Aceptación de la Fase B

Todas las pruebas pasan; ninguna ruta devuelve datos de otro usuario; ninguna contraseña, token ni correo aparece en logs; el borrado de cuenta no deja rastro; la API funciona con `DB_DRIVER=pg` local. **No** se despliega nada.

---

# FASE C — EJERCICIOS PROPIOS

**Objetivo:** que un docente cree ejercicios, los pruebe y los comparta por enlace.

### C.1 API

| Método y ruta | Auth | Función |
|---|---|---|
| `POST /ejercicios` | sesión con `rol='docente'` | Crea (`origen='usuario'`, `visibilidad='privado'`) |
| `PUT /ejercicios/:id` | autor | Edita; incrementa `version` |
| `DELETE /ejercicios/:id` | autor | Borrado lógico (`activo=false`); conserva intentos |
| `POST /ejercicios/:id/codigo` | autor | Genera o regenera `codigo_compartir` (10 caracteres de un alfabeto base32 sin ambiguos, con `crypto`) y fija `visibilidad='enlace'`; `DELETE /ejercicios/:id/codigo` lo revoca y vuelve a `privado` |

Límites: 100 ejercicios activos por docente; `definicion` ≤ 20 KB; título 1–160, enunciado 1–2 000, hasta 6 pistas de ≤ 400 caracteres, hasta 8 variables, hasta 6 salidas, `maxGates` 1–100. **Todo texto se trata como texto plano** (React ya escapa; no admitas HTML ni Markdown).

### C.2 Validación en el servidor (la hace el motor, no la interfaz)

Al crear o editar, **parsea todas las expresiones** con `parseExpression`, comprueba que las variables declaradas coincidan con las usadas, que no haya más de 12 variables en ejercicios de tabla y circuito, y que `dontCare` sea disjunto de los minterms de salida. Para ejercicios de circuito con `allowedGates` de una sola familia (NAND o NOR) **construye una solución con `toUniversal` y comprueba que respeta `maxGates`**: si no cabe, rechaza con 400 y el motivo. Para restricciones que no puedes verificar, acepta pero marca `definicion.advertencias` con «No se pudo comprobar que el ejercicio sea realizable» y muéstralo en la interfaz.

### C.3 Interfaz

- Ruta `#/mis-ejercicios` (solo docentes; a otros, mensaje claro con enlace a la cuenta): lista, crear, editar, duplicar un ejercicio del sistema como plantilla, borrar.
- **Formulario guiado** con los mismos campos del tipo `Exercise`, validación en línea y una **vista previa «Así lo verá el alumno»** que reutiliza los componentes reales de `ExercisesView` con el borrador (no una copia).
- **Compartir:** interruptor que genera el enlace `${origen}/#/e/<codigo>`, botón de copiar y botón de revocar. Aviso visible: «Cualquier persona con el enlace puede resolverlo».
- Ruta `#/e/:codigo`: abre el ejercicio en la vista de ejercicios. **Funciona sin cuenta** (se resuelve en el navegador con el motor local); con cuenta, los intentos se registran. Si el código no existe o fue revocado, mensaje claro (404 amable).
- Los ejercicios propios **no entran** en la ruta de 6 unidades; aparecen en «Mis ejercicios» y en «Compartidos conmigo» (los abiertos por enlace con sesión, guardados localmente por código).

### C.4 Pruebas de la Fase C

- Un estudiante (`rol='estudiante'`) **no puede** crear ejercicios (403).
- Un docente no puede editar ni leer privados de otro; un ejercicio por enlace es legible por cualquiera con el código y **no** aparece en listados.
- Revocar el código hace que el enlace deje de funcionar de inmediato.
- Validación: expresión inválida, variables inconsistentes, `dontCare` solapado, NAND imposible dentro de `maxGates` ⇒ 400 con motivo.
- Edición incrementa `version`; los intentos conservan la `version_ejercicio` con la que se hicieron.
- E2E: un docente crea un ejercicio de circuito, comparte el enlace, otro navegador sin cuenta lo abre y lo resuelve.
- Texto con `<script>` o HTML se muestra como texto.

### C.5 Aceptación de la Fase C

Ciclo completo creado → compartido → resuelto → revocado probado de extremo a extremo; privacidad por defecto verificada; sin catálogo público.

---

# FASE D — FRONTEND DE NIVEL PRODUCTO

**Objetivo:** que cuentas, móvil, teclado y táctil se sientan como un producto, y que cumpla accesibilidad y rendimiento medidos.

### D.1 Cuentas en la interfaz

- Rutas `#/acceso` (inicio de sesión y registro en pestañas), `#/cuenta` (nombre, activar o no el historial, cambiar contraseña, **exportar mis datos**, **borrar mi cuenta** con confirmación escribiendo la contraseña) y `#/privacidad`.
- Cabecera: botón «Iniciar sesión» o menú de usuario con «Mi cuenta», «Mis ejercicios» (solo docentes) y «Cerrar sesión».
- Formularios accesibles: etiquetas asociadas, errores enlazados con `aria-describedby`, foco al primer error, `autocomplete` correcto, sin bloquear el pegado de contraseñas.
- **Modo invitado intacto:** todo sigue funcionando sin cuenta con `localStorage`. Aviso no intrusivo en Ejercicios: «Inicia sesión para guardar tu progreso en la nube».
- **Migración del invitado:** al iniciar sesión por primera vez, si hay ejercicios resueltos en el navegador, ofrece «Importar N ejercicios resueltos de este navegador» (llama a `POST /progreso/importar`). Una vez importado o rechazado, no vuelve a preguntar.
- Con sesión, el progreso mostrado viene del servidor; si la API no responde, muestra un aviso no bloqueante y usa el progreso local.
- Editor: «Guardar en mi cuenta» y «Mis circuitos» (lista para abrir y borrar); sin sesión, esos botones explican que requieren cuenta.
- Calculadora: si el historial está activado, registra operaciones por lotes (con *debounce*) y ofrece un panel «Historial reciente».

### D.2 Móvil, táctil y teclado (la antigua «Fase 4»)

- **Navegación móvil:** por debajo de 640 px, la cabecera pasa a menú de hamburguesa con `aria-expanded`, **trampa de foco**, cierre con Escape y al navegar, y objetivos táctiles ≥ 44 × 44 px. Por encima, la cabecera actual.
- **Enlace «Saltar al contenido»** como primer elemento enfocable, visible al recibir foco, que lleva al `<main>` de la vista activa.
- **Arrastre táctil de la paleta:** sustituye el arrastre HTML5 por **eventos de puntero** (`pointerdown/move/up`) con una compuerta «fantasma» que sigue al dedo o al ratón y se suelta sobre el lienzo; mantén el clic para agregar. Debe funcionar con ratón, táctil y lápiz (`touch-action` correcto; sin scroll accidental).
- **Cableado con teclado en el editor:** el lienzo es navegable con Tab y flechas entre nodos; `Enter` sobre una salida inicia una conexión; flechas eligen el pin destino; `Enter` confirma; `Escape` cancela; `Supr` borra la selección; todo anunciado con una región `aria-live`. Documenta los atajos en una ayuda visible.
- Prueba en emulación móvil (Pixel 7, 390 px) del flujo: abrir menú, ir al editor, agregar compuerta por toque, cablear, comprobar tabla.

### D.3 Consistencia visual

Migra al sistema de diseño (`ui.tsx` y los tokens) los componentes que aún usan clases sueltas de color (`CircuitAnalysis`, `ExercisesView`, `CircuitEditor` y `App`), **sin cambiar su comportamiento**. Cero colores «a mano» nuevos fuera de los tokens (salvo los colores de señal ya definidos). Agrega estados de carga (esqueletos) y de error vacíos con mensajes útiles.

### D.4 Rendimiento

- **División de código por ruta** con `React.lazy` + `Suspense`: Editor, Ejercicios, Mis ejercicios, Cuenta y el worker se cargan bajo demanda.
- **Presupuesto:** JavaScript inicial de la ruta de Inicio ≤ **150 KB comprimido (gzip)**; mídelo con el informe de `vite build` y repórtalo. No lo declares cumplido sin el número.
- Mide con Lighthouse si está disponible en el entorno; si no, repórtalo como «no verificado» y mide el tamaño y el tiempo de carga local con Playwright.

### D.5 Accesibilidad

- Auditoría axe (WCAG A y AA) en **todas** las rutas, incluidas las nuevas, y estados: menú móvil abierto, formularios con error, vista previa del docente.
- Foco visible y **no tapado** por la cabecera fija; `prefers-reduced-motion` respetado; contraste verificado; objetivos táctiles ≥ 44 px.
- Lista de verificación **manual** que dejes escrita en `docs/ACCESIBILIDAD.md` (teclado, lector de pantalla, zoom 200 %); **no marques como hecha una verificación con lector de pantalla que no ejecutaste**.

### D.6 Pruebas de la Fase D

- E2E con API real local: registro, inicio de sesión, cierre, importación del progreso del invitado, guardar y abrir un circuito, cambiar contraseña, exportar datos, borrar cuenta.
- E2E móvil (emulación), E2E de teclado del editor, E2E táctil con eventos de puntero.
- axe en todas las rutas; verificación de que **sin API** (apagada) la app sigue siendo usable como invitado.
- Mantén verdes las 73 + 25 pruebas previas y todas las de las fases anteriores.

### D.7 Aceptación de la Fase D

Todas las rutas sin violaciones axe AA; flujo móvil y de teclado probados; presupuesto de JS medido; modo invitado intacto; documentación actualizada; **ningún despliegue realizado**.

---

# CIERRE GLOBAL (después de la Fase D, solo si el usuario lo pide)

No lo ejecutes por tu cuenta. Prepara, sin ejecutar, `docs/PUBLICACION.md` con los pasos para que **el usuario** publique:
1. Crear el proyecto en **Neon**; usar la cadena **con pool** para la aplicación y la **directa** para migraciones; `DB_DRIVER=neon`.
2. Variables de entorno en Vercel: `DATABASE_URL`, `DB_DRIVER`, `APP_ORIGIN`, `SESSION_DAYS`, `NODE_ENV=production`.
3. Ejecutar `db:migrate` y `db:seed` contra Neon **una sola vez, con autorización**.
4. Comprobaciones posteriores (humo, cookies `Secure`, cabeceras, CSP, límites).
5. **Verificar en la documentación oficial vigente** los límites de los planes gratuitos de Vercel y Neon (tiempo máximo de ejecución, almacenamiento, arranque en frío, número de conexiones); **no los des por sabidos** porque cambian.
6. Plan de respaldo y de reversión.

# LO QUE NUNCA DEBES HACER

- Desplegar, crear recursos en la nube o publicar en `main` sin autorización explícita.
- Inventar resultados, mediciones o capturas; declarar «exacto» sin probarlo; declarar «accesible» sin las auditorías.
- Debilitar una prueba para que pase; saltarte la batería de cierre.
- Guardar contraseñas en claro, registrar datos personales en logs, o confiar en lo que el cliente dice sobre si una respuesta es correcta.
- Implementar lo que está en «FUERA» (secuenciales, riesgos, grupos y paneles, correo, SSO, catálogo público).
- Tocar los documentos académicos originales o modificar el esquema T2 original.

## FIN DEL PROMPT

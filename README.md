# LogicLab

Laboratorio web de álgebra booleana y electrónica digital para estudiantes y docentes. Permite resolver expresiones, simular circuitos combinacionales y practicar con ejercicios que explican dónde falla una respuesta. Puedes empezar como invitado.

**[Abrir LogicLab](https://logic-lab-pearl.vercel.app/)** · [Calculadora](https://logic-lab-pearl.vercel.app/#/calculadora) · [Editor de circuitos](https://logic-lab-pearl.vercel.app/#/editor) · [Ejercicios](https://logic-lab-pearl.vercel.app/#/ejercicios) · [Mi cuenta](https://logic-lab-pearl.vercel.app/#/cuenta)

## Qué puedes hacer

### Explorar desde Inicio

Prueba un medio sumador o un circuito de mayoría de tres entradas. Cambia los interruptores para observar las salidas y la fila activa de la tabla de verdad. Puedes abrir el ejemplo en el editor o seguir el caso de una alarma para comparar el circuito original con su versión NAND.

### Resolver expresiones booleanas

- Escribe una expresión con el teclado físico o virtual, o parte de uno de los cinco ejemplos incluidos.
- Consulta tablas de verdad, minterms, maxterms, formas canónicas, suma de productos (SOP), producto de sumas (POS) y representaciones con NAND y NOR, según el tamaño de la función.
- Sigue el procedimiento de simplificación para expresiones de hasta 7 variables y consulta los grupos del mapa de Karnaugh para funciones de 1 a 5 variables.
- Inspecciona el diagrama SVG, el árbol ASCII o el código Graphviz DOT. Selecciona una fila de la tabla para seguir la propagación de valores y abre la expresión en el editor.
- El cálculo admite expresiones de hasta 2 000 caracteres y 20 variables. A partir de 8 variables, un Web Worker cancelable procesa la minimización. En ese flujo, la tabla virtual admite hasta 16 variables y el CSV hasta 20. El resultado identifica si se probó el mínimo o si se obtuvo una cobertura heurística.

| Operación | Sintaxis |
|---|---|
| AND | `A*B`, `A·B`, `A AND B` |
| OR | `A+B`, `A OR B` |
| XOR | `A^B`, `A XOR B` |
| NOT | `!A`, `A'`, `NOT A` |
| Agrupación y constantes | `(A+B)*C`, `A+0`, `A*1` |
| Etiqueta opcional | `F = A+B` |

La precedencia es paréntesis, NOT, AND, XOR y OR. Los nombres distinguen mayúsculas y minúsculas. Escribe `B*C` para la conjunción de dos variables, ya que `BC` se interpreta como un solo nombre.

### Construir y simular circuitos

- Añade entradas, salidas y compuertas NOT, AND, OR, NAND, NOR, XOR y XNOR. AND, OR, NAND y NOR admiten de 2 a 4 entradas. Puedes colocar y conectar componentes con ratón, toque o teclado.
- Acciona los interruptores y observa los LED y los cables coloreados según el valor de la señal. El análisis en vivo muestra la expresión por salida, la tabla obtenida por simulación, el mapa de Karnaugh, los caminos, los niveles de retardo y el costo estimado en compuertas y chips 74xx.
- Construye circuitos desde expresiones, incluidas varias salidas como `S = A^B; C = A*B`. Puedes simplificar el dibujo o reconstruirlo con solo NAND o solo NOR.
- Usa el tutorial guiado de 10 pasos, el acomodo automático, el zoom y deshacer o rehacer. El editor conserva el borrador en el navegador, importa JSON y exporta JSON, SVG y PNG. Con cuenta puedes guardar circuitos con nombre y volver a abrirlos.

### Practicar y compartir ejercicios

- La ruta incluye **29 ejercicios en 6 unidades** sobre compuertas, tablas de verdad, expresiones, simplificación, circuitos y NAND/NOR. Puedes seguir la recomendación de «Continuar» o elegir cualquier unidad.
- Resuelve ejercicios de expresión, simplificación, tabla de verdad o diseño de circuitos con restricciones. La verificación usa equivalencia lógica y muestra una combinación de entradas que difiere cuando corresponde. Hay pistas progresivas y una práctica libre aleatoria de 3 a 5 variables. Consultar la solución invalida el ejercicio para el progreso.
- El perfil docente permite crear ejercicios privados desde cero o partir de una plantilla, previsualizarlos, editarlos y retirarlos desde [Mis ejercicios](https://logic-lab-pearl.vercel.app/#/mis-ejercicios). Puedes compartirlos con un enlace que admite regeneración o revocación. Un enlace vigente permite practicar como invitado.

### Usar una cuenta

- **Como invitado**, el progreso y el borrador del editor se guardan en el navegador. Al iniciar sesión puedes elegir si quieres importar el progreso local.
- **Guardado** reúne los circuitos con miniatura, el avance por unidad, el historial opcional de la calculadora y los ejercicios creados si tienes perfil docente.
- **Perfil** permite editar tu nombre y activar el historial de operaciones. **Seguridad** incluye el cambio de contraseña, la exportación de datos y la eliminación de la cuenta.

## Instalación local

Necesitas Git, Node.js **24.x** y npm. Para empezar en modo invitado, ejecuta:

```sh
git clone https://github.com/IBH05/LogicLab.git
cd LogicLab
npm ci
npm run dev
```

Abre la dirección que muestra Vite, normalmente `http://127.0.0.1:5173`.

### Cuentas y ejercicios compartidos

Copia [`.env.example`](.env.example) a `.env`. Con Docker Compose disponible, ejecuta los siguientes comandos desde la raíz del proyecto después de instalar las dependencias.

```sh
npm run db:up
npm run db:migrate
npm run db:seed
npm run dev:api
```

Inicia `npm run dev` en otra terminal si Vite aún no está en marcha. Vite reenvía `/api` a `127.0.0.1:8787`. Configura `APP_ORIGIN` con el origen que abras en el navegador, incluido el puerto. La guía cubre PostgreSQL 17 sin Docker y las variables para producción. [Instalación de PostgreSQL local](docs/DESPLIEGUE.md#postgresql-local)

## Compilación y pruebas

```sh
npm run typecheck
npm test
npm run build
npx playwright install chromium firefox webkit
npm run test:e2e
```

- `npm run build` comprueba TypeScript y genera `dist/`. `npm run preview` sirve la compilación localmente, normalmente en `http://127.0.0.1:4173`.
- `npm run check` reúne las pruebas unitarias, el build y las pruebas de navegador. La suite de API se ejecuta con `npm run test:api` usando una base PostgreSQL de pruebas migrada y sembrada. El perfil de navegador con API se activa con `LOGICLAB_E2E_API=1`.
- GitHub Actions ejecuta las pruebas de API con PostgreSQL 17 y comprueba la interfaz en Chromium, Firefox, WebKit y un móvil emulado. Los informes y capturas locales se guardan en `evidencia/` y pueden sobrescribirse al repetir las pruebas. [Configuración de CI](.github/workflows/ci.yml) · [Guía de pruebas](docs/PRUEBAS.md)

## Arquitectura y despliegue

| Ubicación | Responsabilidad |
|---|---|
| [`src/logic/`](src/logic/) y [`src/workers/`](src/workers/) | Motor booleano en TypeScript, simulación, ejercicios, minimización y exportación CSV |
| [`src/`](src/) | Interfaz React, compilada con Vite y estilos de Tailwind CSS |
| [`server/`](server/) y [`server/db/migrations/`](server/db/migrations/) | API Hono y persistencia PostgreSQL para cuentas, intentos, progreso, circuitos e historial |
| [`api/handler.ts`](api/handler.ts) y [`vercel.json`](vercel.json) | Función y reglas de enrutamiento de `/api/*` en Vercel |

El sitio está disponible en Vercel. La interfaz navega mediante rutas con hash. La API necesita `DATABASE_URL`, `DB_DRIVER` (`pg` o `neon`), `APP_ORIGIN`, `SESSION_DAYS` y `NODE_ENV`. Las cuentas nuevas usan scrypt y las cuentas con Argon2id se actualizan a scrypt al iniciar sesión correctamente. [Guía de despliegue](docs/DESPLIEGUE.md) · [Arquitectura](docs/ARQUITECTURA.md)

## Alcance y documentación

El editor se limita a circuitos combinacionales y rechaza ciclos. El análisis completo admite hasta 12 entradas por salida y la minimización en segundo plano, hasta 16. El retardo se estima en niveles de compuerta, sin simular tiempos físicos ni riesgos de transición. La selección heurística de términos ofrece una cobertura verificada, sin garantía de mínimo global. La validación didáctica con estudiantes y la evaluación manual completa de accesibilidad quedan pendientes. [Rendimiento](docs/RENDIMIENTO.md) · [Accesibilidad y atajos](docs/ACCESIBILIDAD.md)

- [Requisitos y trazabilidad](docs/REQUISITOS.md) · [Bitácora de implementación](docs/BITACORA.md) · [Sprints](docs/SPRINTS.md)
- [Organización del equipo y Scrum](docs/SCRUM.md) · [Guía de contribución](docs/CONTRIBUCION.md)
- [Originales académicos](evidencia/documentos/) · [Código original](evidencia/codigo-original/) · [Inventario de originales](evidencia/reportes/inventario-originales.json)

Proyecto académico de **Isauro Bucio Hurtado** y **Ángel Raúl De Labastida Guzmán**. El proyecto no tiene una licencia definida.

# Arquitectura de LogicLab

LogicLab combina una aplicación React en el navegador, un motor lógico en TypeScript y una API Hono con PostgreSQL. Vite compila la interfaz y los workers. Los flujos para invitados funcionan con almacenamiento local. Las cuentas y los ejercicios compartidos usan /api y la configuración de entorno del servidor.

## Flujo de procesamiento

```mermaid
flowchart LR
  Entrada[Expresión y teclado] --> Tokenizador
  Tokenizador --> Parser[Parser con precedencia]
  Parser --> AST[Árbol lógico]
  AST --> Evaluador[Evaluación por filas o bitsets]
  Evaluador --> Tabla[Tabla de verdad]
  Tabla --> QM[Minimización exacta acotada o heurística]
  QM --> Formas[SOP y POS]
  Formas --> Universales[NAND y NOR]
  AST --> Circuito[SVG, ASCII y DOT]
  Tabla --> Propagacion[Valores de una fila]
  Propagacion --> Circuito
```

## Componentes

| Archivo | Responsabilidad |
|---|---|
| `src/main.tsx` | Montaje de React y carga de estilos |
| `src/App.tsx` | Entrada, teclado, ejemplos, pestañas, reglas y resultados; incluye `SvgLogicCircuit`, `LogicGateNode`, `ResultCard`, `CopyButton`, `SymbolTable` y `RuleGroup` |
| `src/logic/boolean.ts` | Tokenización, parser, AST, evaluación, implicantes, formatos, anotación y exportación de diagramas; no depende de React |
| `src/Shell.tsx` | Raíz: navegación entre calculadora, editor y ejercicios; el editor se mantiene montado para conservar el circuito |
| `src/logic/circuit.ts` | Modelo de circuito (nodos y cables), simulación, detección de ciclos, expresión, caminos, costo/chips, acomodo, construcción desde expresiones y conversión a NAND/NOR; no depende de React |
| `src/logic/karnaugh.ts` | Disposición en código Gray y grupos de Karnaugh a partir del resultado de Quine-McCluskey |
| `src/logic/exercises.ts` | Banco de 29 ejercicios, verificación por equivalencia, contraejemplos y generador aleatorio con semilla |
| `src/logic/path.ts` | Ruta de aprendizaje: 6 unidades ordenadas, progreso por unidad, estado (completada, en curso, pendiente) y siguiente ejercicio recomendado; no depende de React |
| `src/components/CircuitEditor.tsx` | Lienzo SVG con arrastre, cableado con puntero y teclado, historial, zoom, importación y exportación |
| `src/components/CircuitAnalysis.tsx` | Tabla, expresión, Karnaugh, caminos y costo del circuito dibujado |
| `src/components/CircuitDiagram.tsx` | Símbolos de compuertas, geometría y cables compartidos por el editor y los diagramas de solo lectura; `CircuitDiagram` dibuja un circuito simulado con interruptores accesibles (teclado: Espacio o Enter) y LED |
| `src/components/KarnaughView.tsx` | Mapa de Karnaugh reutilizado en la calculadora, el editor y los ejercicios |
| `src/components/ExercisesView.tsx` | Ruta por unidades, botón «Continuar», progreso en `localStorage`, pistas y los cuatro tipos de ejercicio |
| `src/styles.css` | Tokens de diseño (`@theme static`: marca `brand-*`, `ink`, `muted`, `canvas`, `line`, `signal-on/off`, `radius-card`, `shadow-card`), foco visible, `scroll-padding-top` por la cabecera fija y movimiento reducido |
| `src/components/ui.tsx` | Componentes base del sistema de diseño: `Button`, `LinkButton`, `Card`, `CardLink`, `Badge`, `Accordion`, `PageContainer`, `PageHeader` (el único `h1` de cada vista) y `Section` |
| `src/components/SiteChrome.tsx` | `SiteHeader` (cabecera global única, fija) y `SiteFooter`, con la marca de LogicLab |
| `src/components/Home.tsx` | Página de inicio: presentación con demo de un circuito real (medio sumador y mayoría de 3, simulados con `circuit.ts`), módulos con capturas, caso de la alarma (cifras calculadas con `circuit.ts`), ruta de aprendizaje, preguntas frecuentes y llamada final |
| `scripts/capture-screenshots.mjs` | Genera con Playwright las capturas de `public/capturas/` desde la aplicación real |
| `tests/unit/boolean.test.ts` | Sintaxis, equivalencias y regresiones del motor |
| `tests/e2e/app.spec.ts` | Flujos, tamaños de pantalla, axe y rendimiento sobre el build |
| `.github/workflows/ci.yml` | Validaciones en pushes y pull requests a main |
| `vercel.json` | Framework Vite, instalación reproducible y salida `dist` |

## Motor conservado y correcciones

El parser descendente conserva la precedencia original: paréntesis y NOT, AND, XOR, OR. Los identificadores distinguen mayúsculas y minúsculas; las palabras de operadores no. `BC` es un identificador, mientras `B*C` es conjunción. Se admite una asignación opcional `F = expresión`, que solamente etiqueta la entrada; no guarda variables.

Las constantes 0 y 1 se representan como hojas reservadas del AST y no se cuentan como variables. Se rechazan caracteres desconocidos y asignaciones mal formadas. El evaluador recorre el AST sin ejecutar texto como JavaScript. Los entornos se crean sin prototipo para aceptar nombres como `__proto__` de forma consistente.

El motor histórico conserva el procedimiento y las formas universales. El motor v2 evalúa expresiones con bitsets y verifica la cobertura de encendidos y apagados, dejando libres las condiciones X. Intenta cobertura exacta hasta 10 variables dentro del presupuesto de búsqueda. Para funciones mayores o al agotar el presupuesto usa expansión, eliminación de redundancias y reducción. El worker procesa las operaciones de mayor costo y devuelve una cobertura y su estado de exactitud.

Se corrigió la polaridad de los literales NOR derivados del complemento. El resto del algoritmo de simplificación se conserva. La traza educativa verifica cada transformación en expresiones pequeñas. La minimización grande comprueba la cobertura sin ejecutar esa expansión histórica.

## Editor de circuitos y ejercicios

El circuito es un grafo dirigido acíclico: `Circuit = { nodes, wires }`, donde cada cable une la salida de un nodo con un pin de entrada de otro y cada pin admite un solo cable. `connect` rechaza ciclos con una búsqueda hacia adelante. Todo el análisis se calcula sobre ese modelo:

```mermaid
flowchart LR
  Lienzo[Editor SVG] --> Grafo[Circuit]
  Grafo --> Sim[simulate: valor de cada nodo]
  Grafo --> Tabla[Tabla por simulación de todas las filas]
  Tabla --> QM[Quine-McCluskey] --> Formas[SOP, POS, NAND, NOR, Karnaugh]
  Grafo --> Caminos[Caminos y retardo]
  Grafo --> Costo[Compuertas y chips]
  Grafo --> Univ[toUniversal: solo NAND o NOR]
  Expr[Expresiones] --> Build[circuitFromExpressions] --> Grafo
```

La tabla de verdad sale de **simular el circuito**, no de reinterpretar una expresión; así una conversión a NAND/NOR se puede comprobar contra el circuito original. `toUniversal` reconstruye el grafo con compuertas universales, comparte subcircuitos idénticos y cancela dobles inversiones; después `pruneDead` retira compuertas que quedaron sin uso.

Los ejercicios se verifican comparando funciones fila por fila (hasta 12 variables) y devuelven el primer contraejemplo. En los ejercicios de circuito se simula el dibujo del alumno contra la expresión de referencia y se comprueban las restricciones (compuertas permitidas y máximo). El generador aleatorio usa un congruencial lineal con semilla para que un ejercicio sea reproducible.


## API y almacenamiento local

Hono atiende /api. El proxy de desarrollo de Vite reenvía las solicitudes al proceso local en 127.0.0.1:8787. La entrada de Vercel usa el adaptador de Hono. El cliente de PostgreSQL selecciona pg o Neon y expone consultas con parámetros y transacciones. Las migraciones SQL son acumulativas; la primera reproduce el original académico byte por byte.

## Cuentas y persistencia

El servidor valida solicitudes con Zod y comprueba el origen en cada mutación. Las sesiones almacenan el SHA-256 de un token aleatorio y las contraseñas usan Argon2id. Las altas, los cambios de contraseña y la eliminación usan transacciones. Los intentos reutilizan el motor de la web y registran su propia versión del ejercicio, el veredicto y los contadores en una sola transacción. Las soluciones de referencia siguen disponibles para el navegador porque se trata de práctica formativa.

Las migraciones 0002 a 0004 incorporan sesiones, límites de uso, metadatos de ejercicios, resueltos y circuitos guardados. Los registros académicos preexistentes se conservan. La siembra publica el banco canónico con claves estables y actualiza su versión cuando cambia una definición.

## Autoría y enlaces

Las definiciones propias se validan en el motor y la base conserva su versión. El autor puede crear, editar, retirar y controlar el código compartido. La búsqueda de ejercicios propios exige el id del autor o el código vigente. El formulario y la vista por enlace reutilizan ExercisePractice para presentar el mismo ejercicio que se usa en la ruta de aprendizaje. El catálogo general solo devuelve ejercicios del sistema.

## Interfaz y sincronización

Shell carga por ruta la calculadora, el editor, los ejercicios, la autoría y la cuenta. Inicio sigue disponible en la carga inicial. Los workers se instancian al calcular o exportar. La cabecera móvil abre un diálogo con foco acotado y los símbolos del editor conservan sus atajos de teclado.

Los ejercicios del sistema leen el progreso de la cuenta cuando la API responde. El navegador mantiene una copia por cuenta para interrupciones y conserva un progreso invitado aparte. La importación requiere una decisión explícita en cada cuenta. La calculadora agrupa operaciones antes de enviarlas al historial. El editor permite abrir una copia de un circuito de la cuenta y seguir modificándola localmente.

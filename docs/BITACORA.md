# Bitácora del proyecto LogicLab

Registro cronológico de lo realizado, con las decisiones tomadas, los problemas encontrados y cómo se resolvieron. Las fechas son las **fechas reales de los commits** (`git log`); todo el trabajo de la sesión de desarrollo asistido consta con fecha **18 de noviembre de 2026** y no se reconstruyen horas ni duraciones. Para la organización por Sprints, ver [SPRINTS.md](SPRINTS.md).

## 0. Antecedentes (antes de la sesión)

| Fecha | Commit | Autor en git | Qué se hizo |
|---|---|---|---|
| 15 oct 2026 | `0dff94d`, `1427f57`, `e73bc4b`, `960e4b9` | IBH05 | Repositorio inicial; integración del TSX original en React, TypeScript y Vite; pruebas, evidencia auditada y README |
| 22 oct 2026 | `7dbea1d` | IBH05 | Procedimiento de simplificación paso a paso, con ley y explicación |
| 5 nov 2026 | `82de2b1` | IBH05 | Modelo de datos: diagramas, esquema PostgreSQL de 5 tablas e implementación local con evidencias |

**Punto de partida:** una calculadora booleana (tabla de verdad, SOP/POS, NAND/NOR, circuito dibujado a partir de una expresión) con documentación académica, sin editor, sin ejercicios y sin servidor.

## 1. Diagnóstico y propuesta

- Se leyó el README y el historial. Se explicó el proyecto: una aplicación educativa de álgebra booleana para estudiantes de sistemas digitales.
- A petición del usuario («siento que está muy básica»), se propuso un **problema de referencia**: la alarma del laboratorio (5 variables), y una tabla de brechas entre lo que la app hacía y lo que necesitaba.
- Se acordó implementar de inmediato (plan B), empezando por ejercicios y simplificación, y se incorporó la idea del usuario: **un editor para arrastrar compuertas** y ver tabla, expresión y caminos.

## 2. Motor del circuito, Karnaugh y pruebas (`67819f2`)

**Hecho:**
- `src/logic/circuit.ts`: circuito como grafo de compuertas, simulación, detección de ciclos, expresión, caminos y retardo, costo en chips 74xx, acomodo automático, construcción desde expresiones, conversión a solo NAND o NOR, verificación de circuitos, importar y exportar JSON.
- `src/logic/karnaugh.ts`: mapas de 1 a 5 variables con los grupos de Quine-McCluskey.

**Problemas encontrados y resueltos:**
- Una prueba de «simplificar» comparaba minterms de circuitos con distinto número de entradas: se cambió a comparar por equivalencia.
- La conversión del medio sumador a NAND dejaba un **inversor colgado** que luego se cancelaba: se añadió `pruneDead` y bajó de 6 a 5 compuertas.
- El verificador exigía que existieran entradas que la función no usaba: ahora las trata como no usadas.

## 3. Editor de circuitos, análisis y ejercicios (`67819f2`)

**Hecho:** `CircuitEditor` (arrastrar y soltar, cableado, interruptores y LED, deshacer, zoom, exportar), `CircuitAnalysis` (5 pestañas), 12 ejercicios con verificación por equivalencia y contraejemplo, generador aleatorio, y navegación entre calculadora, editor y ejercicios.

**Problemas encontrados y resueltos:**

| Hallazgo | Cómo se detectó | Solución |
|---|---|---|
| El segundo cable no se conectaba | Prueba de navegador con el ratón: el navegador emitía `pointercancel` por contenido seleccionado | `user-select: none` y bloqueo de arrastres nativos en el lienzo |
| Todas las entradas de un circuito generado quedaban apiladas en (0,0) | Captura de pantalla; las pruebas no lo cubrían | Corrección de `autoLayout` y prueba que verifica que no se apilan nodos |
| `<details>` dentro de `<dl>` (HTML inválido) y textos de bajo contraste | Auditoría de accesibilidad con axe | Se sacó el `details` y se subió el contraste |
| La fila activa de la tabla quedaba tapada por el efecto *hover* | Captura de pantalla | Estilo de fila activa con prioridad |
| Una función de 12 variables tardaba **unos 34 s** en simplificarse y se recalculaba al arrastrar | Medición propia | Análisis que ignora cambios de posición, simplificación solo en las pestañas que la usan y tope de 10 entradas |
| Pantalla con la tabla lejos del lienzo | Captura de pantalla | Análisis junto al lienzo en pantallas anchas |

## 4. Publicación del código

- Primer intento de *push*: **403** por falta de acceso de Claude al repositorio. El usuario conectó GitHub.
- A petición expresa del usuario se subió a `main` en cuatro ocasiones (`67819f2`, `26fa6e5`, `2526c71`, `16910f8`) y la rama de desarrollo `claude/project-description-507pkm` se mantuvo al día. Cada subida a `main` requirió confirmación explícita.

## 5. Página de inicio y tutorial (`7bddcc2`, `26fa6e5`)

- **Inicio** con demostración, tarjetas de herramientas y ruta de aprendizaje; **enlaces directos** por ruta (`#/calculadora`, `#/editor`, `#/ejercicios`) con soporte de atrás y adelante.
- **Decisión del usuario:** se propuso modo oscuro y se **descartó**.
- **Tutorial guiado** de 10 pasos en el editor, que detecta por sí solo cuándo se cumple cada paso. Una prueba reveló un error de interfaz: en los pasos manuales el botón decía «Saltar paso» en lugar de «Siguiente».

## 6. Rediseño de la página principal por fases

Se redactó un **plan de diseño completo** (diagnóstico, arquitectura de información, wireframe, sistema de diseño, responsive, accesibilidad, rendimiento, fases, criterios de aceptación y riesgos) y se ejecutaron tres fases:

| Fase | Commit | Contenido | Hallazgos |
|---|---|---|---|
| 1 | `2de08aa` | Tokens de diseño, componentes base, cabecera y pie globales únicos; se eliminó el encabezado propio de la calculadora | Tailwind v4 no emitía los tokens sin usar (`@theme static`); la cabecera fija podía tapar el foco (`scroll-padding-top`) |
| 2 | `2404dd8` | Módulos con capturas generadas por script, caso de la alarma con cifras calculadas por el motor, preguntas frecuentes | Una prueba anterior se rompió al crecer la página y se acotó a su panel |
| 3 | `2526c71` | Demo con un circuito real (medio sumador y mayoría de 3); `CircuitDiagram` extraído del editor y compartido | Dos expectativas de prueba eran erróneas (orden de salidas) |

**Fase 4 (móvil, saltar al contenido, arrastre táctil, auditoría completa): PENDIENTE.** El usuario decidió dejarla para después.

## 7. Ruta de aprendizaje (`16910f8`)

- 6 unidades ordenadas por dificultad y **15 ejercicios nuevos** (de 12 a 27), con «Continuar», aviso de unidad completada y botón «Siguiente».
- **Decisión de diseño:** el orden es una recomendación, no un candado.
- Una prueba mostró que la solución «simplificada» del ejercicio de paridad usaba 8 compuertas y el ejercicio pide 2: la referencia correcta es el XOR en cascada.
- Se corrigió el orden de variables de las tablas para que coincida con el enunciado, y un `div` con `aria-label` sin rol pasó a `<section>`.

## 8. Modelo de datos: un descuido reconocido

Al preguntar el usuario por la base de datos, se leyó por primera vez la carpeta `T2 Actividad - 3 Diseño del Modelo de Datos`. **Se había hablado de la «brecha con el documento académico» sin abrirla.** Hallazgo: existe un modelo completo (5 tablas, diagramas, implementación en PostgreSQL con evidencias y respaldo), pero **no está integrado en la aplicación**, que no tiene servidor ni cuentas. Se presentaron tres opciones (entrega aparte, integrarlo, o cuenta opcional) y **la decisión sigue abierta**.

## 9. Organización por Sprints (`43bd16f`)

- El usuario pidió generar los Sprints «como si se hubieran hecho desde el inicio». **No se redactó así**, porque `SCRUM.md` dice que no se presuponen fechas ni ceremonias y git conserva fechas y autores reales.
- Se creó `SPRINTS.md`: una **organización retrospectiva** con los cuatro Sprints planificados por el equipo (mismos tickets) y tres agrupaciones nuevas sin ticket (editor, ejercicios, rediseño).
- `REQUISITOS.md` estaba desactualizado: RF-02 y RF-03 figuraban como pendientes pese a existir los pasos con pruebas desde el 22 de octubre; pasaron a «parcialmente completado».

## 10. Material de apoyo para presentar

Se elaboraron, sin cambios en el código: un **briefing del Editor de circuitos** (propósito, zonas de la pantalla, usos, guion de demo, preguntas probables y límites) y **10 preguntas de práctica con sus respuestas**.

## Estado actual

| Elemento | Estado |
|---|---|
| Rama `main` | En `16910f8` (no incluye `SPRINTS.md` ni esta bitácora) |
| Rama `claude/project-description-507pkm` | En `43bd16f` más esta bitácora |
| Ejercicios / unidades | 27 / 6 |
| Pruebas al commit `16910f8` | 73 unitarias y 25 de navegador, **solo en Chromium** |
| Verificación de entrega | Pasa (`scripts/verify-delivery.mjs`) |

## Pendientes y decisiones abiertas

1. **Base de datos:** integrar al proyecto o mantener como entrega aparte (decide el equipo con el docente).
2. **Fase 4** del rediseño (móvil y accesibilidad).
3. **Revisión docente** de los 15 ejercicios nuevos, de las explicaciones de los pasos y del tutorial; no hay pruebas con estudiantes.
4. **Web Worker** para el cálculo pesado de la calculadora.
5. **Firefox, WebKit, Pixel 7 y dispositivos físicos** sin ejecutar con las pruebas nuevas; **despliegue en Vercel** sin verificar.
6. **Jira:** registrar los Sprints 5 a 7 si el equipo lo decide.
7. Subir `SPRINTS.md` y esta bitácora a `main`, si se desea.

## Notas de proceso

- El Playwright del proyecto esperaba otra versión de Chromium; se usó el instalado en el entorno mediante una configuración **temporal que no se subió** al repositorio.
- Las pruebas de navegador sobrescriben archivos de `evidencia/`; se **restauraron** antes de cada commit para no mezclar resultados de ejecuciones.
- El trabajo de desarrollo asistido por IA consta en los commits (coautoría). Quien presente el proyecto debe poder explicar el código y conocer las reglas de su curso sobre el uso de IA.

# Rendimiento del motor de minimización

Comando: `node scripts/bench-minimize.mjs`. Cinco repeticiones por combinación de variables y densidad, con semilla fija y sin condiciones X. El tiempo incluye preparar y verificar la cobertura. La medición corresponde al motor en Node, sin transferencia al worker ni renderizado. «Agotados» cuenta los casos que alcanzaron el presupuesto de nodos o de tiempo y devolvieron una cobertura verificada sin prueba de mínimo.

v24.13.0 · win32 x64 · 12th Gen Intel(R) Core(TM) i7-1255U
| Variables | Densidad | Mediana ms | Máximo ms | Método | Agotados / 5 |
| ---: | ---: | ---: | ---: | --- | ---: |
| 8 | 0.25 | 1.12 | 4.29 | exacto | 0 |
| 8 | 0.5 | 41.60 | 82.94 | exacto, heuristico | 2 |
| 8 | 0.75 | 79.57 | 92.10 | heuristico | 5 |
| 10 | 0.25 | 76.65 | 82.91 | heuristico | 5 |
| 10 | 0.5 | 83.79 | 99.13 | heuristico | 5 |
| 10 | 0.75 | 112.28 | 133.25 | heuristico | 5 |
| 12 | 0.25 | 4.11 | 4.36 | heuristico | 0 |
| 12 | 0.5 | 9.14 | 11.36 | heuristico | 0 |
| 12 | 0.75 | 15.23 | 15.82 | heuristico | 0 |
| 14 | 0.25 | 18.85 | 20.60 | heuristico | 0 |
| 14 | 0.5 | 33.76 | 35.39 | heuristico | 0 |
| 14 | 0.75 | 68.97 | 71.50 | heuristico | 0 |
| 16 | 0.25 | 79.50 | 82.42 | heuristico | 0 |
| 16 | 0.5 | 157.66 | 174.96 | heuristico | 0 |
| 16 | 0.75 | 300.18 | 315.04 | heuristico | 0 |
| 18 | 0.25 | 342.12 | 358.47 | heuristico | 0 |
| 18 | 0.5 | 740.88 | 765.09 | heuristico | 0 |
| 18 | 0.75 | 1252.63 | 1362.12 | heuristico | 0 |
| 20 | 0.25 | 1432.21 | 1535.27 | heuristico | 0 |
| 20 | 0.5 | 3394.02 | 3430.33 | heuristico | 0 |
| 20 | 0.75 | 4970.70 | 5992.01 | heuristico | 0 |

En Chromium, `tests/e2e/minimize.spec.ts` verifica el cancelado durante un cálculo, el reinicio del worker y que la tabla de 65 536 filas mantiene acotada la cantidad de filas montadas. La duración depende de la función y del equipo.

## Comparación directa con la ruta síncrona anterior

Se tomó el archivo de `git show 16910f8:src/logic/boolean.ts` y se ejecutó `calculateExpression` con `Array.from({ length: 12 }, (_, i) => 'V' + i).join('+')` en Node 24.13.0. La misma llamada sobre la versión final produjo una tabla de 4096 filas en ambos casos. Se midió con performance.now() en el equipo de la tabla.

| Implementación | OR de 12 variables |
| --- | ---: |
| Commit 16910f8 | 359426.41 ms |
| Motor v2 con la traza histórica acotada | 521.04 ms |

La referencia de aproximadamente 34 s del plan inicial corresponde a una función sin expresión ni entorno especificados. El OR anterior permite una comparación reproducible y mide el procesamiento síncrono, incluida la tabla. El flujo de la interfaz delega esa carga al worker.

## Carga inicial de Inicio

`npm run build` informó **101.44 kB gzip** del JavaScript inicial en la Fase D. El HTML de dist referencia un solo módulo de entrada. Las rutas de cálculo, editor, práctica, autoría y cuenta, y los workers se cargan bajo demanda. El presupuesto es de 150 kB gzip.

`npm run test:e2e -- --workers=3` midió cinco navegaciones a Vite Preview con contextos nuevos de Chromium 156.0.8078.4 en Windows. La mediana de loadEventEnd fue **84.20 ms** y el máximo **116.60 ms**. La medición corresponde a la máquina local y se ejecutó junto con otras pruebas del navegador. Lighthouse queda pendiente.

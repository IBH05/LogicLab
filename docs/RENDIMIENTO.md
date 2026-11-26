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

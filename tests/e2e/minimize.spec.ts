import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('cancela una expresión de 20 variables y vuelve a calcular', async ({ page }) => {
  await page.goto('/#/calculadora');
  await page.getByLabel('Expresión Booleana').fill(Array.from({ length: 20 }, (_, i) => 'V' + i).join(' ^ '));
  await page.getByRole('button', { name: 'Calcular', exact: true }).click();
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(page.getByText('Cálculo cancelado.')).toBeVisible();
  await page.getByLabel('Expresión Booleana').fill('A+B');
  await page.getByRole('button', { name: 'Calcular', exact: true }).click();
  await expect(page.getByRole('table')).toBeVisible();
});

test('edita una condición X y comprueba un resultado exacto y su mapa', async ({ page }) => {
  await page.goto('/#/calculadora');
  await page.getByRole('button', { name: 'Definir por minterms o tabla editable' }).click();
  await page.getByRole('button', { name: 'Calcular', exact: true }).click();
  await expect(page.getByText('Mínimo exacto')).toBeVisible();
  await page.getByRole('button', { name: 'Salida de fila 0: X' }).click();
  await page.getByRole('button', { name: 'Minimizar tabla editada' }).click();
  await expect(page.getByRole('button', { name: 'Salida de fila 0: 0' })).toBeVisible();
  await page.getByRole('button', { name: 'Mapa de Karnaugh' }).click();
  await expect(page.getByRole('table', { name: /Mapa de Karnaugh/ }).getByText('X', { exact: true })).toBeVisible();
});

test('la tabla de 16 variables mantiene una ventana de filas', async ({ page }) => {
  await page.goto('/#/calculadora');
  await page.getByLabel('Expresión Booleana').fill(Array.from({ length: 16 }, (_, i) => 'V' + i).join(' * '));
  await page.getByRole('button', { name: 'Calcular', exact: true }).click();
  const table = page.getByRole('table');
  await expect(table).toHaveAttribute('aria-rowcount', '65537');
  expect(await table.getByRole('row').count()).toBeLessThan(25);
});

test('termina un worker que no responde y crea otro al calcular de nuevo', async ({ page }) => {
  await page.addInitScript(() => {
    const Original = window.Worker;
    let first = true;
    window.Worker = class extends Original {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        if (!first) return;
        first = false;
        this.postMessage = () => {};
        const terminate = this.terminate.bind(this);
        this.terminate = () => {
          document.documentElement.dataset.workerTerminated = 'true';
          terminate();
        };
      }
    };
  });
  await page.goto('/#/calculadora');
  await page.getByLabel('Expresión Booleana').fill(Array.from({ length: 16 }, (_, i) => 'V' + i).join(' * '));
  await page.getByRole('button', { name: 'Calcular', exact: true }).click();
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-worker-terminated', 'true');
  await expect(page.getByText('Cálculo cancelado.')).toBeVisible();
  await page.getByRole('button', { name: 'Calcular', exact: true }).click();
  await expect(page.getByRole('table')).toHaveAttribute('aria-rowcount', '65537');
});

test('una función de 17 variables solo muestra el resumen y exporta todas las filas', async ({ page }) => {
  await page.goto('/#/calculadora');
  await page.getByLabel('Expresión Booleana').fill(Array.from({ length: 17 }, (_, i) => 'V' + i).join(' * '));
  await page.getByRole('button', { name: 'Calcular', exact: true }).click();
  await expect(page.getByText(/17 variables · 1 minterms activos/)).toBeVisible();
  await expect(page.getByRole('table')).toHaveCount(0);
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Descargar CSV' }).click();
  const file = await downloading;
  const rows = (await readFile((await file.path())!, 'utf8')).trimEnd().split('\n');
  expect(rows).toHaveLength(131073);
  expect(rows[0]).toMatch(/^Índice,V0,.*V9,F$/);
  expect(rows.at(-1)).toBe(['131071', ...Array(17).fill('1'), '1'].join(','));
});

test('mantiene POS, compuertas y propagación en modo avanzado', async ({ page }) => {
  await page.goto('/#/calculadora');
  await page.getByLabel('Expresión Booleana').fill('A*B*C*D*E*F*G*H');
  await page.getByRole('button', { name: 'Calcular', exact: true }).click();
  await page.getByRole('button', { name: 'Formas canónicas, POS y NAND/NOR' }).click();
  await expect(page.getByText(/Producto de sumas simplificado/)).toBeVisible();
  await expect(page.getByText('Solo NAND:', { exact: true })).toBeVisible();
  await expect(page.getByText('Solo NOR:', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Evaluar fila 0', exact: true }).click();
  await expect(page.getByText('Fila 0 · Salida 0')).toBeVisible();
});

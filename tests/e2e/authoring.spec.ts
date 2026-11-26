import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';

test.skip(process.env.LOGICLAB_E2E_API !== '1', 'El flujo requiere PostgreSQL y la API local.');
const origin = 'http://127.0.0.1:4173';
const options = { headers: { Origin: origin, 'Content-Type': 'application/json' } };
const password = 'Circuitos-de-prueba-para-docentes';

async function wire(page: Page, out: number, input: number) {
  const svg = page.getByRole('group', { name: 'Diagrama del circuito' });
  const from = (await svg.locator('circle[r="7"]').nth(out).boundingBox())!;
  const to = (await svg.locator('circle[data-in-pin]').nth(input).boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 });
  await page.mouse.up();
}

test('docente crea y comparte un circuito, un invitado lo resuelve y el enlace se revoca', async ({ page, browser }, info) => {
  test.skip(info.project.name !== 'chromium', 'El ciclo local de autoría se verifica en Chromium.');
  const account = await page.request.post('/api/auth/registro', { ...options, data: {
    nombre: 'Docente de prueba', correo: randomUUID() + '@logiclab.example', password, rol: 'docente', aceptoPrivacidad: true,
  } });
  expect(account.status()).toBe(201);
  const guest = await browser.newContext();
  try {
    await page.goto('/#/mis-ejercicios');
    await page.getByRole('button', { name: 'Nuevo ejercicio', exact: true }).click();
    await page.getByLabel('Título', { exact: true }).fill('AND de práctica');
    await page.getByLabel('Enunciado', { exact: true }).fill('Construye la salida F. <script>texto plano</script>');
    await page.getByLabel('Tipo de ejercicio').selectOption('circuit');
    await page.getByLabel('Expresión de salida 1').fill('A*B');
    await page.getByRole('button', { name: 'Así lo verá el alumno' }).click();
    await expect(page.getByRole('region', { name: 'Así lo verá el alumno' }).getByText(/<script>texto plano<\/script>/)).toBeVisible();
    await page.getByRole('button', { name: 'Guardar ejercicio' }).click();
    await expect(page.getByText('Ejercicio guardado.')).toBeVisible();
    await page.getByLabel('Compartir por enlace').click();
    await expect(page.getByLabel('Compartir por enlace')).toBeChecked();
    const url = await page.getByLabel('Enlace del ejercicio').inputValue();
    expect(url).toMatch(/#\/e\/[2-9A-HJ-NP-Z]{10}$/);

    const student = await guest.newPage();
    await student.goto(url);
    const svg = student.getByRole('group', { name: 'Diagrama del circuito' });
    await student.getByRole('button', { name: /^Agregar AND/ }).dragTo(svg, { targetPosition: { x: 340, y: 105 } });
    await wire(student, 0, 1);
    await wire(student, 1, 2);
    await wire(student, 2, 0);
    await student.getByRole('button', { name: 'Comprobar circuito' }).click();
    await expect(student.getByText(/¡Correcto! Tu circuito cumple/)).toBeVisible();

    await page.getByRole('button', { name: 'Revocar enlace' }).click();
    await expect(page.getByText('Enlace revocado.')).toBeVisible();
    await student.reload();
    await expect(student.getByText('Este ejercicio no está disponible.', { exact: false })).toBeVisible();
  } finally {
    await guest.close();
    await page.request.delete('/api/cuenta', { ...options, data: { password } });
  }
});

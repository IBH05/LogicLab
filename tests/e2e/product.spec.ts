import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { devices, expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const origin = 'http://127.0.0.1:4173';
const withApi = process.env.LOGICLAB_E2E_API === '1';
const headers = { Origin: origin, 'Content-Type': 'application/json' };
const originalPassword = 'Cuenta-de-prueba-LogicLab-26';
const changedPassword = 'Clave-nueva-Lógica-con-circuitos-26';
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

async function audit(page: Page, state: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(tags).analyze();
  expect(violations.map(item => ({ id: item.id, target: item.nodes.map(node => node.target) })), state).toEqual([]);
}
async function openEditor(page: Page) {
  await page.addInitScript(() => localStorage.setItem('logiclab.tutorial.v1', 'done'));
  await page.goto('/#/editor');
  await expect(page.getByRole('group', { name: 'Diagrama del circuito' })).toBeVisible();
}
async function signIn(page: Page, correo: string, password: string) {
  await page.goto('/#/acceso');
  await page.getByRole('tab', { name: 'Iniciar sesión' }).click();
  await page.getByLabel('Correo', { exact: true }).fill(correo);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Guardado', selected: true })).toBeVisible();
}

test('registro, importación, circuito, historial, contraseña, exportación y borrado con API real', async ({ page }, info) => {
  test.skip(!withApi || info.project.name !== 'chromium', 'Se verifica contra la API local en Chromium.');
  const correo = randomUUID() + '@logiclab.example';
  await page.addInitScript(() => {
    localStorage.setItem('logiclab.progress.v1', JSON.stringify(['g-xor']));
    localStorage.setItem('logiclab.tutorial.v1', 'done');
  });
  let password = originalPassword;
  try {
    await page.goto('/#/acceso');
    await page.getByRole('tab', { name: 'Crear cuenta' }).click();
    await page.getByRole('button', { name: 'Registrarme' }).click();
    await expect(page.getByLabel('Nombre', { exact: true })).toBeFocused();
    await expect(page.getByLabel('Nombre', { exact: true })).toHaveAttribute('aria-invalid', 'true');
    await page.getByLabel('Nombre', { exact: true }).fill('Estudiante de prueba');
    await page.getByLabel('Correo', { exact: true }).fill(correo);
    await page.getByLabel('Contraseña', { exact: true }).fill(password);
    await page.getByLabel('Acepto el aviso de privacidad.').check();
    await page.getByRole('button', { name: 'Registrarme' }).click();
    await expect(page.getByRole('heading', { name: 'Estudiante de prueba', exact: true })).toBeVisible();

    const importButton = page.getByRole('button', { name: 'Importar 1 ejercicio resuelto de este navegador' });
    await importButton.click();
    await expect(importButton).toBeHidden();
    await page.goto('/#/ejercicios');
    await expect(page.getByText('1 de 29 resueltos · se guarda en tu cuenta')).toBeVisible();
    await expect(importButton).toBeHidden();
    await page.getByRole('button', { name: /De un enunciado a una expresión/ }).click();
    await page.getByRole('button', { name: /Comparador de 1 bit/ }).click();
    await page.getByLabel('Tu respuesta').fill("A*B'");
    await page.getByRole('button', { name: 'Comprobar', exact: true }).click();
    await expect(page.getByText('2 de 29 resueltos · se guarda en tu cuenta')).toBeVisible();

    await page.goto('/#/editor');
    await page.getByRole('button', { name: 'Alarma del laboratorio' }).click();
    await page.getByRole('button', { name: 'Guardar en mi cuenta' }).click();
    await page.getByLabel('Nombre del circuito').fill('Alarma guardada');
    await page.getByLabel('Nombre del circuito').press('Enter');
    await expect(page.getByText('Circuito guardado en tu cuenta.')).toBeVisible();
    await page.getByRole('button', { name: 'Limpiar todo' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Borrar todo', exact: true }).click();
    await page.getByRole('button', { name: 'Mis circuitos' }).click();
    await page.getByRole('button', { name: 'Abrir Alarma guardada' }).click();
    await expect(page.getByText('Circuito «Alarma guardada» abierto.')).toBeVisible();

    await page.goto('/#/cuenta');
    await expect(page.getByRole('tab', { name: 'Guardado', selected: true })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Progreso en ejercicios' }).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '2');
    await page.getByRole('button', { name: 'Abrir Alarma guardada en el editor' }).click();
    await expect(page.getByRole('group', { name: 'Diagrama del circuito' }).locator('circle[r="7"]').first()).toBeVisible();
    await page.goto('/#/cuenta');
    await page.getByRole('button', { name: 'Activarlo en Perfil' }).click();
    await page.getByText('Guardar historial de operaciones', { exact: true }).click();
    await expect(page.getByRole('switch')).toBeChecked();
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(page.getByText('Preferencias guardadas.')).toBeVisible();
    await page.goto('/#/calculadora');
    await page.getByLabel('Expresión Booleana').fill('A+A');
    await page.getByRole('button', { name: 'Calcular', exact: true }).click();
    await page.getByText('Historial reciente', { exact: true }).click();
    await expect(page.getByText('A+A → A')).toBeVisible();

    await page.goto('/#/cuenta');
    await expect(page.getByRole('region', { name: 'Historial de la calculadora' }).getByText('A+A → A')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Ejercicios que creaste' })).toHaveCount(0);
    await page.getByRole('tab', { name: 'Seguridad y datos' }).click();
    const currentPassword = page.getByLabel('Contraseña actual', { exact: true });
    await currentPassword.fill('Contraseña incorrecta');
    await page.getByLabel('Nueva contraseña', { exact: true }).fill(changedPassword);
    await page.getByRole('button', { name: 'Cambiar contraseña', exact: true }).click();
    await expect(currentPassword).toHaveAccessibleDescription('La contraseña actual no es correcta.');
    await expect(currentPassword).toBeFocused();
    await currentPassword.fill(password);
    await expect(currentPassword).toHaveAttribute('aria-invalid', 'false');
    await page.getByRole('button', { name: 'Cambiar contraseña', exact: true }).click();
    await expect(page.getByText(/Contraseña actualizada/)).toBeVisible();
    password = changedPassword;

    const downloading = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Exportar mis datos' }).click();
    const file = await downloading;
    expect(file.suggestedFilename()).toBe('logiclab-mis-datos.json');
    const exported = JSON.parse(await readFile((await file.path())!, 'utf8'));
    expect(exported.usuario.correo).toBe(correo);
    expect(exported.circuitos).toHaveLength(1);
    expect(exported.resueltos).toHaveLength(2);
    expect(exported.intentos).toHaveLength(1);
    expect(exported.historial).toHaveLength(1);
    expect(exported.usuario.password_hash).toBeUndefined();

    await page.locator('summary').filter({ hasText: 'Estudiante de prueba' }).click();
    await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Bienvenido de nuevo' })).toBeVisible();
    await signIn(page, correo, password);
    await page.getByRole('button', { name: 'Borrar Alarma guardada' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Borrar', exact: true }).click();
    await expect(page.getByText('Circuito borrado.')).toBeVisible();
    await page.getByRole('tab', { name: 'Seguridad y datos' }).click();
    await page.getByRole('button', { name: 'Borrar mi cuenta…' }).click();
    await page.getByLabel('Contraseña para confirmar').fill(password);
    await page.getByRole('button', { name: 'Sí, borrar todo' }).click();
    await expect(page.getByRole('heading', { name: 'Bienvenido de nuevo' })).toBeVisible();
    expect((await page.request.get('/api/auth/yo')).status()).toBe(401);
  } finally {
    await page.request.delete('/api/cuenta', { headers, data: { password } });
  }
});

test('el enlace de salto y el cableado del editor funcionan con teclado', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium', 'El flujo de teclado se verifica en Chromium.');
  await openEditor(page);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Saltar al contenido' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  for (const name of ['Entrada', 'NOT', 'Salida']) {
    await page.getByRole('button', { name: new RegExp('^Agregar ' + name) }).click();
  }
  const workspace = page.getByLabel('Lienzo del circuito', { exact: true });
  await workspace.focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('group', { name: 'Entrada A', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Pin de salida de Entrada A' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Entrada 1 de NOT' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByText(/Destino: entrada 1 de Salida F/)).toBeVisible();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Escape');
  await expect(page.getByText('Conexión cancelada.')).toBeVisible();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Pin de salida de NOT' }).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Cable conectado.', { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Tabla de verdad' }).click();
  await expect(page.locator('[role=tabpanel] tbody tr')).toHaveCount(2);
  await expect(page.locator('[role=tabpanel] tbody tr').first()).toContainText('1');
  await page.getByRole('group', { name: 'NOT', exact: true }).focus();
  await page.keyboard.press('Delete');
  await expect(page.getByRole('group', { name: 'NOT', exact: true })).toHaveCount(0);
});

test('Pixel 7 a 390 px abre el menú y construye un circuito con gestos táctiles', async ({ browser }, info) => {
  test.skip(info.project.name !== 'chromium', 'Las entradas táctiles se emulan con CDP.');
  const context = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, baseURL: origin });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  const drag = async (from: { x: number; y: number }, to: { x: number; y: number }) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
    for (let i = 1; i <= 8; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x + (to.x - from.x) * i / 8, y: from.y + (to.y - from.y) * i / 8 }] });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  try {
    await page.addInitScript(() => localStorage.setItem('logiclab.tutorial.v1', 'done'));
    await page.goto('/');
    const menu = page.getByRole('button', { name: 'Abrir menú' });
    expect((await menu.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await menu.tap();
    await expect(page.getByRole('dialog', { name: 'Menú' })).toBeVisible();
    await audit(page, 'menú móvil abierto');
    const close = page.getByRole('button', { name: 'Cerrar menú' });
    await expect(close).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByRole('dialog').getByRole('link', { name: 'Iniciar sesión' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(close).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(menu).toBeFocused();
    await menu.tap();
    await page.getByRole('dialog').getByRole('button', { name: 'Editor de circuitos' }).tap();
    await expect(page.getByRole('dialog')).toBeHidden();

    await page.getByRole('button', { name: /^Agregar Entrada/ }).tap();
    await page.getByRole('button', { name: /^Agregar Salida/ }).tap();
    const palette = page.getByRole('button', { name: /^Agregar NOT/ });
    await palette.scrollIntoViewIfNeeded();
    await palette.evaluate(element => element.scrollIntoView({ block: 'start' }));
    const diagram = page.getByRole('group', { name: 'Diagrama del circuito' });
    const svg = (await diagram.boundingBox())!;
    const source = (await palette.boundingBox())!;
    await drag({ x: source.x + source.width / 2, y: source.y + source.height / 2 }, { x: svg.x + 95, y: svg.y + 150 });
    await expect(diagram.getByRole('group', { name: 'NOT', exact: true })).toHaveCount(1);

    const center = async (name: string) => {
      const pin = diagram.getByRole('button', { name, exact: true });
      await pin.scrollIntoViewIfNeeded();
      const rect = (await pin.boundingBox())!;
      return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    };
    await drag(await center('Pin de salida de Entrada A'), await center('Entrada 1 de NOT'));
    await expect(page.getByText('Cable conectado.', { exact: true })).toBeVisible();
    await drag(await center('Pin de salida de NOT'), await center('Entrada 1 de Salida F'));
    await page.getByRole('tab', { name: 'Tabla de verdad' }).tap();
    await expect(page.locator('[role=tabpanel] tbody tr')).toHaveCount(2);
  } finally { await context.close(); }
});

test('axe WCAG A/AA cubre rutas públicas, error de acceso, cuenta y vista previa docente', async ({ page }, info) => {
  test.skip(!withApi || info.project.name !== 'chromium', 'Las vistas autenticadas requieren la API local.');
  const routes = [
    ['', 'Aprende lógica digital construyendo circuitos'], ['calculadora', 'Calculadora booleana'], ['editor', 'Editor de circuitos lógicos'],
    ['ejercicios', 'Ejercicios'], ['acceso', 'Bienvenido de nuevo'], ['cuenta', 'Mi cuenta'],
    ['privacidad', 'Aviso de privacidad'], ['mis-ejercicios', 'Mis ejercicios'], ['e/AAAAAAAAAA', 'Ejercicio por enlace'],
  ];
  for (const [path, title] of routes) {
    await page.goto('/#/' + path);
    await expect(page.getByRole('heading', { level: 1, name: title, exact: path !== '' })).toBeVisible();
    await audit(page, 'ruta ' + path);
  }

  await page.goto('/#/acceso');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByText('Escribe un correo válido.')).toBeVisible();
  await audit(page, 'acceso con errores');
  const created = await page.request.post('/api/auth/registro', { headers, data: {
    nombre: 'Docente de accesibilidad', correo: randomUUID() + '@logiclab.example', rol: 'docente', password: originalPassword, aceptoPrivacidad: true,
  } });
  expect(created.status()).toBe(201);
  try {
    await page.goto('/#/cuenta');
    await page.reload();
    await expect(page.getByText('Perfil y preferencias')).toBeVisible();
    await audit(page, 'mi cuenta autenticada');
    await page.goto('/#/mis-ejercicios');
    await page.getByRole('button', { name: 'Nuevo ejercicio', exact: true }).click();
    await page.getByRole('button', { name: 'Guardar ejercicio' }).click();
    await expect(page.getByRole('alert')).toContainText('Título');
    await audit(page, 'autoría con errores');
    await page.getByRole('button', { name: 'Duplicar como plantilla' }).click();
    await page.getByRole('button', { name: 'Así lo verá el alumno' }).click();
    await expect(page.getByRole('region', { name: 'Así lo verá el alumno' })).toBeVisible();
    await audit(page, 'autoría con vista previa');

    const entry = await page.request.post('/api/ejercicios', { headers, data: {
      title: 'AND accesible', statement: 'Evalúa A y B.', kind: 'expression', topic: 'Lógica', level: 1,
      vars: [{ name: 'A', desc: '' }, { name: 'B', desc: '' }], outputs: [{ name: 'F', expr: 'A*B' }], hints: [], explanation: '',
    } });
    expect(entry.status()).toBe(201);
    const row = await entry.json();
    const share = await page.request.post('/api/ejercicios/' + row.id + '/codigo', { headers, data: {} });
    const shared = await share.json();
    await page.goto('/#/e/' + shared.codigoCompartir);
    await expect(page.getByLabel('Tu respuesta')).toBeVisible();
    await audit(page, 'enlace con ejercicio activo');
  } finally {
    await page.request.delete('/api/cuenta', { headers, data: { password: originalPassword } });
  }
});

test('el modo invitado permite practicar cuando la API es inaccesible', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium', 'La recuperación se verifica en Chromium.');
  if (withApi) await page.route('**/api/**', route => route.abort());
  await page.goto('/#/ejercicios');
  await expect(page.getByText('para guardar tu progreso en la nube.')).toBeVisible();
  for (const row of [0, 1, 2, 3]) await page.getByRole('button', { name: new RegExp('Salida de la fila ' + row + ':') }).click();
  for (const row of [0, 3]) await page.getByRole('button', { name: new RegExp('Salida de la fila ' + row + ':') }).click();
  await page.getByRole('button', { name: 'Comprobar', exact: true }).click();
  await expect(page.getByText('1 de 29 resueltos · se guarda en este navegador')).toBeVisible();
  await page.reload();
  await expect(page.getByText('1 de 29 resueltos · se guarda en este navegador')).toBeVisible();
});

test('mide cinco navegaciones locales de Inicio', async ({ browser }, info) => {
  test.skip(info.project.name !== 'chromium', 'La medición local se toma en Chromium.');
  const measurements = [];
  for (let i = 0; i < 5; i++) {
    const context = await browser.newContext({ baseURL: origin });
    try {
      const page = await context.newPage();
      await page.goto('/', { waitUntil: 'load' });
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      measurements.push(await page.evaluate(() => (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming).loadEventEnd));
    } finally { await context.close(); }
  }
  measurements.sort((a, b) => a - b);
  const result = { navegador: browser.version(), repeticiones: measurements.length, medianaMs: measurements[2], maximoMs: measurements.at(-1) };
  expect(result.medianaMs).toBeGreaterThan(0);
  console.log('Carga de Inicio: ' + JSON.stringify(result));
  await info.attach('carga-local-inicio', { body: JSON.stringify(result), contentType: 'application/json' });
});

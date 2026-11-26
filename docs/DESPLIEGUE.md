# Instalación y despliegue de LogicLab

## Entorno local

Se utiliza Node.js 24.x y npm. `.nvmrc` y `package.json` fijan la familia de Node. No se necesitan variables de entorno, claves de API ni base de datos para el prototipo.

```sh
git clone https://github.com/IBH05/LogicLab.git
cd LogicLab
npm ci
npm run dev
```

Desarrollo: `http://127.0.0.1:5173`. Vite puede elegir otro puerto si está ocupado. Para validar producción:

```sh
npm test
npm run build
npm run preview
```

Preview: `http://127.0.0.1:4173`. Es un servidor local de comprobación, no un servidor de producción.

## GitHub

Repositorio existente: https://github.com/IBH05/LogicLab. Es público según la API consultada durante la auditoría. Rama predeterminada remota: `main`. Se conservó el commit inicial `0dff94d1804484efe1d5792c266532b2c090f3a1` al integrar con `git merge --ff-only origin/main`.

Antes de publicar, revisar `git diff --cached`, documentos y metadatos. Los nombres personales en documentos requieren autorización para su exposición pública. Tras aprobación:

```sh
git fetch origin
git status
git log --oneline --graph --all -10
git push -u origin main
```

Si el remoto avanzó, integrar con revisión y resolver conflictos; no forzar el push. Utilizar Git Credential Manager o `gh auth login` mediante navegador. Nunca pegar contraseñas ni tokens en el README, terminal compartida o conversación.

## Vercel

Estado de esta entrega: configuración local preparada; publicación y conexión GitHub pendientes de autorización y acceso. `npx --yes vercel whoami` confirmó **Logged out**. Iniciar sesión mediante `npx vercel login`, sin compartir contraseñas ni tokens por chat. No hay navegador conectado disponible para operar la cuenta desde esta sesión. URL de producción: **pendiente de despliegue verificado**.

| Ajuste | Valor |
|---|---|
| Repositorio | `IBH05/LogicLab`, existente |
| Framework Preset | Vite |
| Root Directory | Raíz del repositorio (`./`) |
| Node.js | 24.x |
| Install Command | `npm ci` |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Production Branch | `main` |
| Variables de entorno | Ninguna |
| Rewrites | Ninguno: sólo existe `/` |

Con autorización de publicación, iniciar sesión en Vercel, revisar si ya existe un proyecto para este repositorio e importarlo sólo si falta. Autorizar la GitHub App para este repositorio, revisar los ajustes anteriores y desplegar. Confirmar en Settings → Git la conexión y `main` como rama de producción. Los pushes/merges a main deben generar producción y las otras ramas previews según la configuración de la cuenta.

No colocar documentos en `public/`. El sitio sólo necesita `dist/`; `.vercelignore` excluye originales, evidencia y documentación de cargas CLI. La configuración debe permitir incluir `evidencia/` en Git sin servirla desde Vercel.

## Validación externa requerida

Registrar URL real, commit desplegado, estado Ready, HTTP 200, carga de JS/CSS, cálculo de `A+A*B`, error de `A&`, tabla, circuito y vista móvil. Revisar que los PDF/DOCX no se sirvan como recursos estáticos. Para acreditar automatización, comprobar un despliegue provocado por un push autorizado y relacionarlo con el SHA de GitHub. No basta con un deploy manual por CLI.

Para actualizar, abrir PR, revisar CI e integrar en main. Ante una regresión, usar `git revert` sobre el commit problemático y desplegar de nuevo; una reversión de despliegue desde Vercel requiere revisar su efecto y autorización correspondiente.

## Fuentes técnicas

- [Vite en Vercel](https://vercel.com/docs/frameworks/frontend/vite).
- [Configuración del build](https://vercel.com/docs/builds/configure-a-build).
- [Integración con Git](https://vercel.com/docs/git).
- [Despliegue estático con Vite](https://vite.dev/guide/static-deploy).


## PostgreSQL local

Copia .env.example a .env. Con Docker Compose ejecuta `npm run db:up` para crear logiclab_dev y logiclab_test. A continuación ejecuta `npm run db:migrate` y, en otra terminal, `npm run dev:api`. Vite sirve la interfaz y reenvía /api. `npm run db:reset` pide confirmar el nombre de logiclab_dev y exige un servidor local.

Sin Docker, instala PostgreSQL 17 desde [la página oficial](https://www.postgresql.org/download/). Crea un rol de desarrollo con LOGIN y CREATEDB, y dos bases propiedad de ese rol llamadas logiclab_dev y logiclab_test. Ajusta DATABASE_URL al puerto y las credenciales locales. Para `npm run test:api`, apunta DATABASE_URL a logiclab_test. Los valores del entorno del proceso tienen prioridad sobre .env.

Después de migrar, ejecuta `npm run db:seed`. La siembra carga el banco de ejercicios del repositorio y se puede repetir. `APP_ORIGIN` admite orígenes separados por comas y exige el puerto exacto de la interfaz. En desarrollo usa `NODE_ENV=development`.

No hay recuperación automática por correo. Olvidar la contraseña implica perder el acceso hasta que un operador con acceso autorizado a la base ejecute `node --env-file-if-exists=.env scripts/admin-reset-password.mjs <correo>`. La operación revoca todas las sesiones y muestra una contraseña temporal. El correo y el rol son autodeclarados. El rol docente habilita la autoría de ejercicios propios.

El hash Argon2id usa la configuración mínima publicada por [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html). La lista de bloqueo lleva la licencia de SecLists en el servidor. Las llamadas públicas por IP en Vercel toman la [cabecera de la plataforma](https://vercel.com/docs/headers/request-headers) y guardan solo el hash de la dirección.

# Instalación y despliegue de LogicLab

## Entorno local

Se utiliza Node.js 24.x y npm. `.nvmrc` y `package.json` fijan la familia de Node. El modo invitado arranca con Vite. Las funciones de cuenta usan las variables de .env.example y la base local documentada abajo.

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

La revisión de estas fases se realiza en sus ramas locales. La publicación y la integración en la rama remota quedan pendientes de autorización.

## Vercel

La configuración de compilación y la entrada de la API están preparadas para una revisión posterior en Vercel. La compilación verificada se sirve localmente desde Vite.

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
| Variables de entorno | DATABASE_URL, DB_DRIVER, APP_ORIGIN, SESSION_DAYS, NODE_ENV |
| Rutas | SPA por hash y las solicitudes a `/api/*` pasan por `api/handler.ts` |

Con autorización de publicación, iniciar sesión en Vercel, revisar si ya existe un proyecto para este repositorio e importarlo sólo si falta. Autorizar la GitHub App para este repositorio, revisar los ajustes anteriores y desplegar. Confirmar en Settings → Git la conexión y `main` como rama de producción. Los pushes/merges a main deben generar producción y las otras ramas previews según la configuración de la cuenta.

No colocar documentos en `public/`. Los archivos estáticos salen de `dist/` y las rutas de cuenta usan la función API; `.vercelignore` excluye originales, evidencia y documentación de cargas CLI. La configuración debe permitir incluir `evidencia/` en Git sin servirla desde Vercel.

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

Las contraseñas nuevas se guardan con scrypt. Las cuentas con un hash Argon2id se actualizan a scrypt al iniciar sesión correctamente. Ocho fallos para un mismo correo dentro de 15 minutos bloquean el acceso durante 15 minutos a partir del octavo fallo. La lista de contraseñas comunes lleva la licencia de SecLists en el servidor. Las llamadas públicas por IP en Vercel toman la cabecera de la plataforma y guardan solo el hash de la dirección.

Para revisar cuentas y autoría en local, mantén `npm run dev:api` en una terminal y `npm run dev` en otra. Usa el origen configurado en APP_ORIGIN. Para probar la compilación en el puerto 4173, incluye `http://127.0.0.1:4173` en APP_ORIGIN o usa el perfil de pruebas de navegador.

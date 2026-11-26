# Accesibilidad

## Navegación con teclado

- Tab desde la página enfoca **Saltar al contenido**. Intro lleva el foco al contenido de la vista activa.
- En pantallas pequeñas, abre el menú y recórrelo con Tab y Mayús+Tab. Escape cierra el menú y devuelve el foco al botón de apertura.
- En el editor, Tab entra al lienzo y las flechas recorren nodos. Intro sobre una salida prepara el cable. Selecciona un destino con las flechas y confirma con Intro. Escape cancela y Supr borra la selección. Espacio alterna una entrada lógica. La región de estado anuncia los destinos y las conexiones.
- Los formularios de cuenta enlazan las etiquetas y los errores a sus campos. El foco va al primer campo con error. Los campos de contraseña permiten pegar y usan el atributo autocomplete.

## Alcance de la auditoría automática

Playwright y axe prueban criterios WCAG A y AA implementados por axe en Inicio, Calculadora, Editor, Ejercicios, Acceso, Mi cuenta, Privacidad, Mis ejercicios y la ruta por enlace. También se revisan menú móvil abierto, formularios con errores, cuenta autenticada y vista previa docente. El caso de Pixel 7 emulado usa 390 px de ancho y eventos táctiles reales del navegador.

Los objetivos de navegación, la paleta y los botones principales en pantallas pequeñas tienen una dimensión mínima de 44 px. Los pines del SVG conservan su escala y separación para distinguir conexiones. El cableado tiene un recorrido alternativo completo con teclado. Los estilos usan tokens, foco visible y preferencias de movimiento reducido.

## Comprobaciones manuales

- [ ] Recorrer todas las rutas con teclado y confirmar el orden del foco, el desplazamiento y los controles que se abren sobre la página.
- [ ] Con un lector de pantalla, comprobar la apertura del menú, los errores de formulario, los cambios de señal y los anuncios de conexiones.
- [ ] A 200 % de zoom, revisar textos, menús, formularios, barra del editor y desplazamiento en los dos ejes.
- [ ] En teléfonos físicos y con lápiz, comprobar el arrastre de compuertas y el alcance de los pines.
- [ ] Revisar los diagramas y las condiciones X con distintas configuraciones de contraste.

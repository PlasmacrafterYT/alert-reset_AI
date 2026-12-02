# AlertReset AI – Landing page

Landing page del proyecto **AlertReset AI** (UP-Code Group · UPC · 1ASI0784 HCI for UX Design).
Hecha con HTML, CSS y JavaScript puros, sin dependencias ni build.

## Estructura

```
alertreset-ai/
├── index.html
├── css/styles.css
├── js/main.js
├── img/imagen.png      (fondo de la portada)
└── README.md
```

## Cómo abrirla en VS Code

1. Descomprime el .zip y abre la carpeta `alertreset-ai` en VS Code (`Archivo > Abrir carpeta`).
2. Instala la extensión **Live Server** (Ritwick Dey).
3. Clic derecho en `index.html` > **Open with Live Server**.

(También puedes abrir `index.html` directamente en el navegador.)

## Dónde editar

- **Textos y secciones:** `index.html`
- **Colores:** variables al inicio de `css/styles.css` (`:root`), tomadas de la guía de estilos del informe (sección 4.1.1)
- **Imagen de la portada:** `img/imagen.png`. Para cambiarla, guarda otra en `img/` y actualiza la ruta `url("../img/imagen.png")` en `.hero` (aparece dos veces: escritorio y tablet/móvil) dentro de `css/styles.css`.
- **Umbrales de la demo:** se configuran en la propia página, en el panel (`#panel`). Los valores por defecto están en `DEFAULT_CONFIG`, en la sección 3 de `js/main.js`.
- **Escenarios de la demo:** catálogo `SCENARIOS` en la sección 3 de `js/main.js`
- **Inicio de sesión:** tarjeta en la portada de `index.html` y sección 6 de `js/main.js` (`MIN_PASS` define el mínimo de caracteres). Es demostrativo: acepta cualquier correo válido y una contraseña de 6+ caracteres; solo guarda el correo en el navegador.

## Panel del gestor (segmento 3)

| Tarjeta | Qué hace | HU |
|---------|----------|----|
| Umbrales de habituación | Tiempo de respuesta rápida (0,3 a 10 s) y respuestas rápidas seguidas (2 a 4) | HU34 |
| Estrategia por nivel | Advertencia estándar, ruptura visual o ruptura con consecuencia, siempre o solo con habituación | HU37 |
| Niveles y microverificación | Nivel de riesgo de cada acción y activación de la microverificación (solo riesgo alto o crítico) | HU33, HU35 |
| Mensaje contextual | Edita el mensaje y la consecuencia, con vista previa obligatoria antes de publicar | HU36 |
| Resultados por tipo de alerta | Respuestas, tiempo medio y tasa de respuestas rápidas por periodo | HU39, HU41 |
| Tradicional frente a adaptativa | Compara tiempos, cancelaciones y comprensión por variante | HU42 |

En la demo se puede elegir la acción final y el tipo de advertencia (adaptativa o tradicional).

## Datos guardados

Todo se guarda solo en el navegador (`localStorage`):

- `alertreset_config_v1`: configuración del panel
- `alertreset_metrics_v1`: respuestas de la demo (máximo 500 registros)
- `alertreset_user`: correo de la sesión (con "Mantener la sesión" desmarcado va en `sessionStorage`)

En cada respuesta, el campo `micro` registra la microverificación:

| Valor | Significado |
|-------|-------------|
| `null` | No se mostró |
| `{ "correct": true }` | Respuesta correcta |
| `{ "correct": false }` | Respuesta incorrecta |
| `{ "correct": null }` | Sin responder (se canceló la alerta antes de comprobar una respuesta) |

El porcentaje de "Comprensión verificada" solo considera las respondidas: las "sin responder" quedan fuera del numerador y del denominador y se cuentan aparte. Si ninguna se respondió, se muestra "Sin datos".

Los registros guardados antes de este cambio anotaban las no respondidas como `{ "correct": false }`. No se pueden distinguir de las incorrectas canceladas, así que se siguen contando como incorrectas; **Borrar mis registros** las elimina junto con el resto.

Las respuestas se borran con el botón **Borrar mis registros**. La configuración se borra desde DevTools › Application › Local Storage. Si el navegador no permite guardar, la página funciona igual, pero los cambios duran solo mientras esté abierta.

## Datos simulados

El panel incluye registros de ejemplo generados en memoria. Están rotulados, se pueden excluir con la casilla "Incluir datos simulados de ejemplo" y nunca se guardan.

## Responsive

En el panel hay 2 columnas por encima de 960 px y 1 columna por debajo. Las tablas tienen desplazamiento horizontal accesible con el teclado.

El CSS usa tres puntos de quiebre (al final de `styles.css`):

| Ancho | Qué cambia |
|-------|------------|
| ≤ 1100 px | La portada se ajusta (login más angosto) |
| ≤ 960 px  | Menú hamburguesa, portada apilada (texto arriba, login abajo), rejillas a 2 columnas |
| ≤ 600 px  | Rejillas a 1 columna, espaciados más compactos |

## Subir a GitHub Pages

1. Sube el contenido de esta carpeta al repositorio (`index.html` en la raíz).
2. En el repositorio: **Settings > Pages > Deploy from a branch > main / (root)**.
3. Tu sitio quedará en `https://TU-USUARIO.github.io/NOMBRE-REPO/`.

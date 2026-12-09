# FluxStats visual toolkit: diseño

## Propósito

Convertir FluxStats en una herramienta de identidad visual para README sin perder sus tarjetas actuales. La primera entrega amplía los badges estáticos y añade un estudio visual; las entregas posteriores incorporan métricas reales y microvisualizaciones compactas. XML Studio sirve como primer preset y caso de uso visual.

## Evidencia del proyecto

- `/api/decor/badge` ya valida `label`, `value` e `icon`, genera SVG con ancho calculado y usa caché HTTP de 24 horas.
- `src/cards/decor.ts` mezcla badge, terminal y divisor. El generador en `src/pages/generator.tsx` y `public/assets/generator.js` solo modela tarjetas que requieren `username`.
- `src/themes/index.ts` centraliza tokens y `tests/unit/themes.test.ts` comprueba contraste de texto.
- XML Studio usa fondo `#0a0b0d`, superficies `#121418`/`#111317`, texto `#f8fafc`, acento `#00e599`, Plus Jakarta Sans en la interfaz y JetBrains Mono para datos. Fuentes: `../xml-landing/src/styles/global.css` y `../xml-studio/src/assets.ts`.

## Alcance y decisiones

1. Mantener `/api/decor/badge` con el aspecto actual si no se pasan parámetros nuevos. Añadir `/api/badges/static` como ruta principal que comparte esquema y renderer. Un modo `legacy` interno conserva el aspecto heredado; `style=classic` explícito y la nueva ruta usan la composición bicolor. No romper URLs existentes.
2. Ofrecer seis composiciones: `classic`, `outline`, `terminal`, `soft`, `minimal`, `editorial`. Cada una cambia geometría, separación y jerarquía; todas aceptan tema y opciones comunes.
3. Usar parámetros URL en `snake_case`, como el resto de la API. Valores iniciales: `radius=6`, `height=30`, `padding=11`, `font_size=12`, `font_weight=600`, `separator=true`, `uppercase=true`, `transparent=false`; `style` es opcional en el esquema y se resuelve por ruta (`legacy` para la URL heredada sin opciones nuevas; `classic` para la URL nueva).
4. Acotar números, longitud de texto y colores en Zod. Usar únicamente iconos de una lista interna; los logotipos de Simple Icons requieren un catálogo de nombres permitido y revisión de licencia. No aceptar SVG arbitrario por URL.
5. Añadir tema `xml-studio` como preset público de FluxStats; el estudio puede mostrar el isotipo solo si se incorpora como recurso permitido. El aspecto editorial y los tokens provienen de los repositorios locales, no de las capturas ilustrativas.
6. Separar en el generador las pestañas `Cards` y `Badges`. Badges no exige `username`; el preview, la URL, Markdown, HTML y copiar comparten el estado del formulario. La vista previa usa la URL real del endpoint.
7. Para badges dinámicos, empezar por GitHub (`stars`, `forks`, `release`, `license`, `issues`, `ci`, `commits`) y añadir npm después. `ci` debe definir workflow/rama y distinguir sin ejecuciones de fallo. `commits` muestra un período explícito y no publica un total truncado como exacto. Cada fuente tiene TTL y cabeceras acordes a su volatilidad.
8. `uptime` se pospone hasta tener monitores registrados por el operador, historial y protección contra SSRF. No se consultan destinos arbitrarios desde un parámetro público.
9. Las Microcards reutilizan tokens, renderizado y fuentes de datos, con gráficos SVG simples (`bar`, `sparkline`, `progress`). Nunca presentarán datos ilustrativos como reales.

## Fuera de alcance inicial

- Compatibilidad completa con la API de Shields.io.
- Servicio de monitorización de uptime, cuentas de usuario, almacenamiento persistente o editor de SVG libre.
- Renombrar las tarjetas existentes o rehacer todo el generador en otro framework.
- Imágenes Open Graph de `Flux Social`; queda como línea de producto futura, sin ruta ni promesa de entrega en estas fases.

## Riesgos que debe cubrir la implementación

- El cálculo actual `monoWidth` solo sirve para tipografía monoespaciada: los SVG de badges conservan una pila mono; la interfaz del estudio puede usar Plus Jakarta Sans. Comprobar que etiquetas largas, CJK y emoji no se corten.
- Contraste de texto en cada composición, en especial texto oscuro sobre menta y tema claro; `transparent` necesita un tratamiento explícito.
- CDN y caché en memoria pueden servir métricas viejas: el TTL de los datos y `Cache-Control` deben concordar, y los errores no pueden quedar cacheados como éxito.
- Las respuestas de error SVG deben seguir siendo visibles en README, sin filtrar secretos ni permitir inyección en texto, colores o rutas.

## Entregas independientes

1. Núcleo de badges + preset XML Studio + documentación y compatibilidad.
2. Badge Studio con generación de código y preview.
3. Badges GitHub y npm con caché por métrica.
4. Microcards con datos reales o series explícitas y límites estrictos.

Cada entrega se puede revisar y publicar por separado. El roadmap ampliado puede reordenarse según uso real del estudio.

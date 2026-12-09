# FluxStats Visual Toolkit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Añadir badges de seis estilos, un Badge Studio y, por fases, métricas dinámicas y Microcards con XML Studio como primer preset.

**Architecture:** Un esquema de opciones y un renderer de badge independientes de decoración sirven tanto la URL heredada como la nueva ruta estática. Los adaptadores de datos dinámicos producen un modelo normalizado que usa ese mismo renderer; Microcards añade otro renderer sobre las mismas fuentes. El generador sigue en Hono JSX y JavaScript sin build frontend.

**Tech Stack:** Bun, TypeScript, Hono, Zod, SVG, CSS/JavaScript existentes, `bun:test`.

**Spec:** `docs/superpowers/specs/2026-12-09-fluxstats-visual-toolkit-design.md`

## Global Constraints

- Conservar la apariencia y la URL de `/api/decor/badge` cuando no se usan opciones nuevas; `legacy` es un modo interno, nunca un valor público de `style`.
- Consultas URL en `snake_case`; texto y atributos SVG escapados.
- Preset `xml-studio`: `#0a0b0d` fondo, `#00e599` acento, `#f8fafc` texto principal; el SVG usa tipografía mono para conservar la medición de ancho.
- No aceptar SVG ni URL de uptime arbitrarios del público.
- Entregar cada fase sin romper cards, decoraciones ni URLs previas.

## Review Focus

- Texto con `&`, `<`, comillas, CJK y emoji: SVG válido, sin inyección ni recorte visible (Tarea 2).
- Radios y alturas extremos: dimensiones válidas y contenido centrado (Tarea 2).
- Colores personalizados con contraste insuficiente: comportamiento explícito y comprobado (Tarea 3).
- Repositorio inexistente, API limitada y release ausente: badge de estado útil y caché corta (Tarea 6).
- Datos de CI/commits faltantes: mostrar `unknown` o `no data`, nunca inventar éxito ni actividad (Tareas 7 y 9).

---

## Fase 1 — Núcleo público de badges

### Tarea 1: Contrato de consulta y compatibilidad

**Files:** Modify `src/domain/StatsSchema.ts`, `src/routes/decor.ts`; create `src/routes/badges.ts`; modify `src/app.ts`; test `tests/unit/schema.test.ts`, `tests/unit/decor.test.ts`.

**Interfaces:** `BadgeQuerySchema` produce `style?: 'classic' | 'outline' | 'terminal' | 'soft' | 'minimal' | 'editorial'`, `radius`, `height`, `padding`, `font_size`, `font_weight`, `separator`, `uppercase`, `transparent`, `icon_color`, `label_color`, `value_color` además de los campos actuales. `/api/badges/static` resuelve `style ?? 'classic'`; `/api/decor/badge` resuelve `legacy` si no hay opciones nuevas.

- [ ] Escribir pruebas fallidas de valores por defecto, rangos (`height` 20–64, `radius` 0–32 limitado a mitad de altura, `padding` 4–32, `font_size` 9–24, `font_weight` 400/500/600/700) y enum de estilos; comprobar la resolución distinta de `style` por ruta y la compatibilidad de `/api/decor/badge` sin opciones nuevas.
- [ ] Ejecutar `bun test tests/unit/schema.test.ts tests/unit/decor.test.ts` y confirmar fallo por opciones/ruta ausentes.
- [ ] Implementar el esquema y montar `/api/badges`; dejar el endpoint heredado como alias. Validar colores hexadecimales con el helper actual y booleanos con `queryBoolean`.
- [ ] Ejecutar las mismas pruebas y `bun run typecheck`; confirmar éxito.
- [ ] Commit: `feat: define badge customization API`.

### Tarea 2: Seis composiciones SVG

**Files:** Create `src/cards/badge.ts`; modify `src/cards/decor.ts`, `src/cards/icons.ts`, `src/routes/decor.ts`, `src/routes/badges.ts`; test `tests/unit/badge.test.ts`.

**Interfaces:** `renderBadge(options: BadgeRenderOptions): string` se exporta desde `src/cards/badge.ts`. `BadgeRenderOptions` usa la salida validada de `BadgeQuerySchema`, `theme: Theme` y un estilo resuelto que incluye `legacy` interno; la firma del wrapper existente en `decor.ts` se conserva si la requieren otros consumidores.

- [ ] Escribir pruebas fallidas de dimensiones, seis geometrías distinguibles, variantes con/sin valor/icono, compatibilidad del SVG por defecto, escapes y límites de ancho con texto CJK/emoji.
- [ ] Ejecutar `bun test tests/unit/badge.test.ts tests/unit/decor.test.ts` y confirmar fallo esperado.
- [ ] Extraer el renderer actual como modo interno `legacy` y definir composición por estilo: `classic` dos áreas, `outline` trazo y fondo discreto, `terminal` prompt, `soft` superficie suave, `minimal` texto y separador, `editorial` jerarquía apilada. Reutilizar `svgDocument`, `esc` y `monoWidth`; añadir `dot`, `check`, `code` al catálogo interno.
- [ ] Ejecutar pruebas, `bun run typecheck` y `bun run preview`; revisar muestras oscuras y claras, números extremos y texto largo.
- [ ] Commit: `feat: render six badge styles`.

### Tarea 3: Preset XML Studio, contraste y documentación estática

**Files:** Modify `src/themes/index.ts`, `README.md`; test `tests/unit/themes.test.ts`, `tests/unit/badge.test.ts`.

**Interfaces:** `theme=xml-studio` aparece en `THEME_NAMES` y `THEME_GROUPS`; el preset no altera el tema por defecto global.

- [ ] Escribir pruebas fallidas para tokens XML, contraste WCAG AA de textos y valores sobre cada superficie usada, y comportamiento de `transparent` y colores personalizados con contraste pobre.
- [ ] Ejecutar `bun test tests/unit/themes.test.ts tests/unit/badge.test.ts` y confirmar fallo esperado.
- [ ] Añadir el tema y reglas de color legible por composición; documentar parámetros, límites, seis estilos, compatibilidad y ejemplos Markdown reales con `xml-studio`.
- [ ] Ejecutar pruebas y `bun run typecheck`; revisar SVG `classic`, `outline` y `editorial` en el preset.
- [ ] Commit: `feat: add XML Studio badge preset`.

## Fase 2 — Badge Studio

### Tarea 4: Formulario y estado independiente de username

**Files:** Modify `src/pages/generator.tsx`, `public/assets/generator.js`, `public/assets/generator.css`; test `tests/unit/generator.test.ts`.

**Interfaces:** Pestañas `Cards`/`Badges`; estado de badge serializado en la URL de la página; `cardParams` deja de insertar `username` para la pestaña Badges. El endpoint de preview es `/api/badges/static`.

- [ ] Escribir prueba fallida de render de pestañas, controles `label`, `value`, `theme`, `style`, `icon`, radio y altura; verificar que la configuración de badges no declara `username`.
- [ ] Ejecutar `bun test tests/unit/generator.test.ts` y confirmar fallo esperado.
- [ ] Implementar pestañas y opciones con etiquetas accesibles; conservar la pestaña Cards y su estado actual. Generar URL con `URLSearchParams`; actualizar preview y Markdown/HTML al editar sin requerir GitHub username.
- [ ] Ejecutar `bun test tests/unit/generator.test.ts`, `bun run typecheck` y prueba manual en `bun run dev`: cambiar controles, copiar Markdown, recargar enlace, navegar con teclado y revisar móvil.
- [ ] Commit: `feat: add badge studio`.

### Tarea 5: Galería y catálogo de iconos

**Files:** Modify `src/pages/generator.tsx`, `public/assets/generator.js`, `public/assets/generator.css`, `src/cards/icons.ts`; test `tests/unit/generator.test.ts`, `tests/unit/badge.test.ts`.

**Interfaces:** La galería muestra los seis estilos con el mismo texto y tema; el selector enumera solo iconos permitidos. Simple Icons, si se incorpora, usa nombres preseleccionados convertidos a paths locales durante desarrollo, nunca SVG remoto ni markup de la query.

- [ ] Escribir pruebas fallidas para seis previews y rechazo de nombres de icono desconocidos.
- [ ] Ejecutar pruebas afectadas y confirmar fallo.
- [ ] Implementar galería y selector; empezar por iconos propios. Incorporar logotipos tecnológicos solo tras revisar licencia, tamaño y contraste; documentar la lista admitida.
- [ ] Ejecutar pruebas y revisión visual en temas claro/oscuro, ancho móvil y `prefers-reduced-motion`.
- [ ] Commit: `feat: add badge style gallery`.

## Fase 3 — Métricas dinámicas

### Tarea 6: Adaptador GitHub básico

**Files:** Create `src/github/badge-metrics.ts`, `src/domain/BadgeMetric.ts`; modify `src/routes/badges.ts`, `src/domain/StatsSchema.ts`, `README.md`; test `tests/unit/badge-metrics.test.ts`, `tests/unit/route.test.ts`.

**Interfaces:** `loadGitHubBadgeMetric(owner: string, repo: string, kind: 'stars' | 'forks' | 'release' | 'license' | 'issues'): Promise<Result<BadgeMetric, AppError>>`. Rutas `/api/badges/github/{kind}?owner=...&repo=...`; `BadgeMetric` contiene `label`, `value`, `icon?`, `status?`.

- [ ] Escribir pruebas fallidas con `fetch` simulado: normalización de las cinco métricas, owner/repo válidos, repo 404, release ausente y API limitada.
- [ ] Ejecutar pruebas afectadas y confirmar fallo.
- [ ] Implementar adaptador HTTP GitHub y ruta que pasa el resultado al renderer común. Usar token de servidor si existe; jamás incluirlo en SVG o errores. Cachear solo éxitos; comenzar con TTL de datos/CDN: contadores 10 min, release/licencia 1 h, errores 60 s.
- [ ] Ejecutar pruebas, `bun run typecheck` y requests locales con mocks; comprobar `Cache-Control` por métrica.
- [ ] Commit: `feat: add GitHub repository badges`.

### Tarea 7: CI y actividad de commits

**Files:** Modify `src/github/badge-metrics.ts`, `src/routes/badges.ts`, `src/domain/StatsSchema.ts`, `README.md`; test `tests/unit/badge-metrics.test.ts`.

**Interfaces:** `/api/badges/github/ci?owner=...&repo=...&workflow=...` toma el último run completo del workflow en la rama por defecto; `/api/badges/github/commits?owner=...&repo=...&days=30` devuelve commits del repositorio en la ventana UTC indicada (`days` 1–90). Estados `success`, `failure`, `pending`, `unknown`.

- [ ] Escribir pruebas fallidas de workflow inexistente, run en progreso, run ausente, paginación/límite de commits y ventana UTC; si se supera el límite de 1000 commits, el total debe figurar como indisponible, nunca como exacto.
- [ ] Ejecutar pruebas afectadas y confirmar fallo.
- [ ] Consultar el run más reciente del workflow en la rama por defecto, incluso si está en progreso. Paginar commits hasta agotar la ventana o alcanzar el límite explícito de 1000; TTL/CDN CI 2 min, commits 15 min, errores 60 s. No interpretar ausencia de runs como éxito.
- [ ] Ejecutar pruebas, typecheck y revisar README con ejemplos que indiquen workflow y período.
- [ ] Commit: `feat: add CI and commit badges`.

### Tarea 8: Descargas npm

**Files:** Create `src/npm/downloads.ts`; modify `src/routes/badges.ts`, `src/domain/StatsSchema.ts`, `README.md`; test `tests/unit/npm-downloads.test.ts`.

**Interfaces:** `/api/badges/npm/downloads?package=...&period=last-week|last-month`; el adaptador devuelve `BadgeMetric` y admite paquetes con scope codificados en URL.

- [ ] Escribir pruebas fallidas para paquete normal/scoped, no encontrado, timeout y respuesta inválida.
- [ ] Ejecutar prueba y confirmar fallo.
- [ ] Implementar cliente con timeout y validación de respuesta; TTL/CDN de 1 h para éxito y 60 s para error.
- [ ] Ejecutar pruebas, typecheck y request local con mocks.
- [ ] Commit: `feat: add npm download badges`.

## Fase 4 — Flux Microcards

### Tarea 9: Renderer compacto y series de datos

**Files:** Create `src/cards/microcard.ts`, `src/domain/MicrocardSchema.ts`, `src/routes/microcards.ts`; modify `src/app.ts`, `README.md`; test `tests/unit/microcards.test.ts`.

**Interfaces:** `renderMicrocard({theme,label,value,kind,points}: MicrocardRenderOptions): string`; `/api/microcards/static?label=...&value=...&kind=bar|sparkline|progress&points=...`. `points` acepta 2–30 valores finitos 0–100; `progress` acepta un porcentaje 0–100.

- [ ] Escribir pruebas fallidas de las tres geometrías, series vacías/no finitas, 30 puntos máximos, escala, escapes y SVG estático sin datos ficticios.
- [ ] Ejecutar pruebas afectadas y confirmar fallo.
- [ ] Implementar renderer SVG y ruta con caché 24 h. Reutilizar tema, `svgDocument`, escaping y helpers de chart cuando apliquen.
- [ ] Ejecutar pruebas, typecheck y revisar SVG a 1×/2× en temas XML y claro.
- [ ] Commit: `feat: add static microcards`.

### Tarea 10: Microcards alimentadas por métricas

**Files:** Modify `src/routes/microcards.ts`, `src/github/badge-metrics.ts`, `README.md`; test `tests/unit/microcards.test.ts`.

**Interfaces:** Primera fuente real: `/api/microcards/github/commits?owner=...&repo=...&days=30`, con serie diaria y total. Usa el mismo contrato de ventana/caché que la Tarea 7; si faltan datos, muestra `no data`.

- [ ] Escribir prueba fallida de agregación diaria UTC, días sin commits, ausencia de datos y errores de GitHub.
- [ ] Ejecutar prueba y confirmar fallo.
- [ ] Reutilizar el adaptador de commits para producir serie diaria sin una segunda consulta por imagen; renderizar barras o sparkline compacta.
- [ ] Ejecutar pruebas y typecheck; comprobar que el TTL es el de los datos, no el de decoración.
- [ ] Commit: `feat: add GitHub activity microcard`.

## Cierre y límites posteriores

- [ ] Ejecutar `bun test`, `bun run typecheck` y `bun run preview` tras cada fase; revisar manualmente endpoints públicos y README antes de publicar.
- [ ] Considerar `Flux Social` como plan separado. Para `/api/badges/uptime`, definir primero monitores registrados, almacenamiento de historial, política de sondeo y protección SSRF; no añadir una URL pública arbitraria.

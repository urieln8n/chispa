# Cena de Navidad · juego de los pastores (LEEME)

Estado a 20 dic 2026 (tarde). La cena es el lunes 21 dic 2026, 20:00, Pizzería La Pizza Loca (Creu Coberta 64, Barcelona).

## Lo esencial
- Web: https://pastores.andresrendon.com (enlace de los pastores, sin recuadro secreto)
- Enlace del equipo: https://pastores.andresrendon.com/?equipo (con «palabras para los pastores»)
- Anfitrión: https://pastores.andresrendon.com/?anfitrion · clave en `wrangler.jsonc` → `env.cena.vars.CENA_CLAVE`
- Guía para quien lo lleva: https://claude.ai/artifact/HA7uj986ALpGZr6q1Bted2
- Pastores: «pastor Gustavo» y «pastora Valeria» (siempre con el título). Ministerio: Evangelismo Cosechadores. Meta: Torre de Gracia.

## Cómo se publica (no hace falta ningún PC)
- Todo vive en la rama `cena-navidad` de `urieln8n/chispa`. NO se mezcla con `main` (Lumbrera).
- Cloudflare (Worker `cena-navidad`, Workers Builds) publica solo en ~2 minutos cada push a esa rama.
  Ajustes: rama de producción `cena-navidad`, comando de despliegue `npx wrangler deploy --env cena`, sin comando de compilación.
- Comprobar: `gh api repos/urieln8n/chispa/commits/cena-navidad/check-runs` → «Workers Builds: cena-navidad» = success.
- Los avisos de fallo de «lumbrera» y «chispa» en esa rama son compilaciones de prueba: se ignoran.

## Cambios sin tocar código (desde el móvil, en la propia web)
Panel del anfitrión → «Preparar las preguntas»: crear rondas, añadir, corregir o borrar preguntas de los 4 tipos.
OJO: lo editado ahí se guarda en el servidor y MANDA sobre lo que hay en el código para esa ronda.

## Archivos
- `src/cena-preguntas.js` — rondas y preguntas de serie, frases de la votación, «para conocernos».
- `src/index.js` — rutas `/api/cena/*` (actual, general, perfil, gracias, rondas, editor, ronda, partida, momento, reiniciar).
- `src/almacen.js` — estado de la noche (`cena*`): apuntados, puntos, rondas jugadas, momento final (se apaga solo a las 3 h).
- `src/juego.js` — motor compartido con Lumbrera. Tipos nuevos, solo para la cena: `revela`, `abierta`, `tarjeta`; votación `voto`.
- `public/cena.html` — portada, bienvenida, historia de Torre de Gracia, registro, guion del anfitrión (`GUION`), editor, momento final.
- `public/cena-mando.html` — mando del anfitrión (no juega).
- `public/jugar.html` — móvil del invitado (compartido; ramas `MARCA.id === 'cena'`).
- `public/styles.css` — `tema-cena` (Navidad) y `tema-boca` (azul y oro, rondas de los pastores).
- `public/cena-arte/` — fotos.

## Guion actual (5 pasos, desde el 20 dic por la tarde)
1. Calentamiento (8) · 2. Pastores: ¡adivina quién! (5) · 3. Pastores: su forma de ser (5) · 4. Pastores: sobre su carácter (5) ·
5. Cierre: gracias a los pastores y Torre de Gracia. Las 15 de los pastores son todas «¿quién de los dos?» (tipo `revela`).
Juego extra fuera del guion: «¿Quién es más probable que…?».
El registro pide SOLO el nombre. Ya no hay «para conocernos», sueños, palabras para los pastores ni «¿Quién dijo…?»;
el enlace `?equipo` sigue funcionando pero es igual que el normal. Tampoco están las preguntas escritas ni «Con el corazón».

## Probar en local antes de subir
`npx wrangler dev --env cena --port 8787 --ip 127.0.0.1` y Playwright a 390 px. Hay que borrar `.wrangler/state` al acabar.

## Reglas
- La noche de la cena no se publica nada mientras haya una ronda abierta: un despliegue reinicia las conexiones.
- Antes de la cena: «Borrar puntos y rondas» (conserva a los apuntados). Nunca «Borrar todo».

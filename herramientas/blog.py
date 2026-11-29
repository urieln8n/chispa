#!/usr/bin/env python3
"""Genera el blog de Lumbrera: public/blog/index.html, public/blog/<slug>.html y public/blog/articulos.json.

Uso: python3 herramientas/blog.py [carpeta-del-repo]
Los artículos están en herramientas/blog_articulos.py. Las preguntas del mini quiz salen de
public/biblia/temas.json (las mismas, ya revisadas, que usa la app).
"""
import html, json, random, re, sys, urllib.parse
from pathlib import Path

RAIZ = Path(sys.argv[1] if len(sys.argv) > 1 else '.')
sys.path.insert(0, str(Path(__file__).parent))
from blog_articulos import ARTICULOS  # noqa: E402

ORIGEN = 'https://genesis.andresrendon.com'
OG = ORIGEN + '/app/og-lumbrera.jpg'
AUTOR = {'@type': 'Person', 'name': 'Andrés Rendón', 'url': 'https://www.andresrendon.com/'}
EDITOR = {'@type': 'Organization', 'name': 'Lumbrera', 'url': ORIGEN + '/', 'logo': {'@type': 'ImageObject', 'url': ORIGEN + '/app/icono-512.png'}}
MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

e = html.escape


def rv(ref):
    """Enlace a la cita en la Reina-Valera 1960 (como en la app)."""
    q = urllib.parse.quote(ref.replace('–', '-').replace('—', '-'))
    return f'<a class="ref" href="https://www.biblegateway.com/passage/?search={q}&amp;version=RVR1960" target="_blank" rel="noopener">{e(ref)}</a>'


def fecha_larga(iso):
    a, m, d = iso.split('-')
    return f'{int(d)} de {MESES[int(m) - 1]} de {a}'


def enl(h):
    """[[Libro 1:2]] -> enlace a la RV1960."""
    return re.sub(r'\[\[(.+?)\]\]', lambda m: rv(m.group(1)), h)


def texto_plano(h):
    h = re.sub(r'\[\[(.+?)\]\]', r'\1', h)
    return re.sub(r'<[^>]+>', '', h).replace('&amp;', '&').replace('&nbsp;', ' ').strip()


def palabras(art):
    total = ' '.join([art['respuesta']] + [s['html'] for s in art['secciones']] + [f['r'] for f in art['faq']])
    return len(texto_plano(total).split())


def quiz(art, temas):
    t = next(x for x in temas['temas'] if x['id'] == art['tema'])
    preguntas = [t['lecciones'][0]['preguntas'][i] for i in art['quiz']]
    rnd = random.Random(art['slug'])
    bloques = []
    for n, q in enumerate(preguntas, 1):
        if q['t'] == 'vf':
            ops = [('Verdadero', q['v'] is True), ('Falso', q['v'] is False)]
            enun = 'Verdadero o falso: ' + q['q']
        else:
            ops = [(q['ok'], True)] + [(m, False) for m in q['malas']]
            rnd.shuffle(ops)
            enun = q['q'].replace('___', '_____')
        correcta = next(o for o, ok in ops if ok)
        botones = ''.join(f'<button type="button" data-ok="{1 if ok else 0}">{e(o)}</button>' for o, ok in ops)
        exp = f' {e(q["exp"])}' if q.get('exp') else ''
        bloques.append(f'''<li class="q"><p>{e(enun)}</p><div class="ops">{botones}</div>
<details><summary>Ver respuesta</summary><p><b>{e(correcta)}</b>.{exp} {rv(q["ref"])}</p></details></li>''')
    return f'''<section class="quiz" id="quiz" aria-labelledby="quiz-t">
<h2 id="quiz-t">Pon a prueba lo que has leído</h2>
<p class="pie-q">5 preguntas de la lección «{e(t['nombre'])}: {e(t['lecciones'][0]['titulo'])}» de Lumbrera. Toca una respuesta.</p>
<ol class="qs">{''.join(bloques)}</ol>
<p class="marcador" id="marcador" aria-live="polite"></p>
<a class="btn grande" href="/aprender?tema={art['tema']}">Haz la lección completa de {e(t['nombre'].lower())} en Lumbrera</a>
<p class="pie-q">Gratis, sin registro y con 30 preguntas por tema.</p>
</section>'''


ESTILO = '''<link rel="stylesheet" href="/styles.css">
<style>
  body{line-height:1.7}
  .envoltura{max-width:760px;margin:0 auto;padding:0 18px 60px}
  header.sup{display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:16px 0}
  header.sup .marca{display:flex;align-items:center;gap:.5rem;color:var(--texto);text-decoration:none;font-family:var(--tit);font-weight:800;font-size:1.2rem}
  header.sup .marca img{width:34px;height:34px;border-radius:10px}
  .migas{font-size:.85rem;color:var(--suave);margin:.4rem 0 1rem}.migas a{color:var(--suave)}
  h1{font-size:clamp(1.8rem,5vw,2.5rem);line-height:1.15;margin:.2rem 0 .6rem}
  .meta-a{color:var(--suave);font-size:.9rem;margin:0 0 1.2rem}
  .respuesta{background:rgba(242,196,107,.1);border-left:4px solid var(--ambar);border-radius:0 14px 14px 0;padding:1rem 1.2rem;margin:0 0 1.4rem}
  .respuesta b.et{display:block;color:var(--ambar);font-size:.78rem;letter-spacing:.12em;text-transform:uppercase;margin-bottom:.3rem}
  .respuesta p{margin:0}
  nav.indice{background:rgba(36,30,82,.6);border:1px solid #362e74;border-radius:14px;padding:.8rem 1.1rem;margin:0 0 1.6rem}
  nav.indice b{font-size:.9rem}nav.indice ol{margin:.4rem 0 0;padding-left:1.2rem}nav.indice a{color:var(--texto)}
  h2{font-size:1.45rem;line-height:1.25;margin:2.2rem 0 .6rem}
  h3{font-size:1.12rem;margin:1.5rem 0 .3rem}
  blockquote{margin:.5rem 0;padding:.2rem 0 .2rem 1rem;border-left:3px solid #4a3f9a;font-style:italic;color:#E9E3FF}
  a.ref{color:var(--ambar);font-weight:800;text-decoration:none;font-size:.92rem;white-space:nowrap}
  .nota-salud{background:rgba(46,167,196,.12);border:1px solid rgba(46,167,196,.45);border-radius:14px;padding:.9rem 1.1rem;margin:1.4rem 0}
  .faq details{background:rgba(36,30,82,.6);border:1px solid #362e74;border-radius:12px;padding:.6rem .9rem;margin:.5rem 0}
  .faq summary{cursor:pointer;font-weight:800}.faq details p{margin:.5rem 0 0}
  .quiz{background:linear-gradient(180deg,#2A2163,#211a52);border-radius:22px;padding:1.2rem 1.2rem 1.4rem;margin:2.4rem 0}
  .quiz h2{margin-top:.2rem}.pie-q{color:var(--suave);font-size:.92rem;margin:.3rem 0 .8rem}
  ol.qs{padding-left:1.3rem;margin:0}ol.qs li{margin:1rem 0}ol.qs li>p{margin:0 0 .5rem;font-weight:700}
  .ops{display:grid;gap:.45rem}
  .ops button{text-align:left;font:inherit;font-weight:700;color:var(--texto);background:#1B1640;border:1px solid #3d3485;border-radius:12px;padding:.6rem .8rem;cursor:pointer}
  .ops button.bien{background:#1f6b4f;border-color:#2EAF7D}.ops button.mal{background:#6e2338;border-color:#E2557A}
  .ops button:disabled{cursor:default}
  .quiz details{margin-top:.4rem;font-size:.92rem}.quiz summary{cursor:pointer;color:var(--ambar);font-weight:800}
  .marcador{font-weight:800;color:var(--ambar);min-height:1.4em}
  .quiz .btn{display:block;text-align:center;text-decoration:none;margin-top:.6rem}
  .relacionados{display:grid;gap:.7rem;margin:1rem 0}
  .tarjeta-a{display:block;background:rgba(36,30,82,.6);border:1px solid #362e74;border-radius:16px;padding:1rem 1.1rem;color:var(--texto);text-decoration:none}
  .tarjeta-a b{display:block;font-family:var(--tit);font-size:1.15rem;line-height:1.25}.tarjeta-a span{color:var(--suave);font-size:.92rem}
  .tarjeta-a small{color:var(--ambar);font-weight:800;letter-spacing:.08em;text-transform:uppercase;font-size:.72rem}
  footer.pie-p{margin-top:3rem;color:var(--suave);font-size:.85rem;text-align:center}footer.pie-p a{color:var(--suave)}
  form.testi{display:grid;gap:.6rem;background:rgba(36,30,82,.6);border:1px solid #362e74;border-radius:18px;padding:1.1rem}
  form.testi label{font-weight:700;font-size:.92rem}
  form.testi input[type=text],form.testi textarea{font:inherit;color:var(--texto);background:#1B1640;border:1px solid #3d3485;border-radius:12px;padding:.6rem .8rem;width:100%;box-sizing:border-box}
  form.testi textarea{min-height:160px}
  form.testi .fila{display:flex;gap:.5rem;align-items:flex-start;font-weight:600;font-size:.92rem}
  .trampa{position:absolute;left:-9999px}
</style>'''

CABECERA = '''<header class="sup"><a class="marca" href="/"><img src="/app/icono-192.png" alt="" width="34" height="34">Lumbrera</a>
<a class="btn peq" href="/aprender">Jugar gratis</a></header>'''

PIE = '''<footer class="pie-p"><p><a href="/blog/">Blog</a> · <a href="/aprender">Aprende la Biblia jugando</a> · <a href="/preguntas">Preguntas bíblicas</a> · <a href="/grupos">Para grupos</a> · <a href="/tienda/">Tienda</a> · <a href="/privacidad-lumbrera">Privacidad</a></p>
<p>Hecho por Andrés Rendón · <a href="https://www.andresrendon.com/">Visita mi web</a> · <a href="https://www.instagram.com/andresrendon.ai/">Sígueme en Instagram</a></p>
<p>Las citas bíblicas son fragmentos breves de la Reina-Valera 1960 (© Sociedades Bíblicas en América Latina, 1960; © renovado Sociedades Bíblicas Unidas, 1988), con enlace al texto completo.</p></footer>'''

SCRIPT_QUIZ = '''<script>
(function () {
  var bien = 0, hechas = 0, total = document.querySelectorAll('.quiz .q').length;
  document.querySelectorAll('.quiz .q').forEach(function (li) {
    li.querySelectorAll('.ops button').forEach(function (b) {
      b.addEventListener('click', function () {
        var ok = b.dataset.ok === '1';
        li.querySelectorAll('.ops button').forEach(function (x) { x.disabled = true; if (x.dataset.ok === '1') x.classList.add('bien'); });
        if (!ok) b.classList.add('mal');
        li.querySelector('details').open = true;
        hechas++; if (ok) bien++;
        if (hechas === total) document.getElementById('marcador').textContent = bien + ' de ' + total + (bien === total ? ' · ¡Perfecto! 🎉' : ' · ¿Repasamos en la app?');
      });
    });
  });
})();
</script>'''


def pagina_articulo(art, temas, todos):
    url = f'{ORIGEN}/blog/{art["slug"]}'
    minutos = max(3, round(palabras(art) / 200))
    indice = ''.join(f'<li><a href="#{s["id"]}">{e(s["titulo"])}</a></li>' for s in art['secciones']) + '<li><a href="#preguntas">Preguntas frecuentes</a></li><li><a href="#quiz">Mini quiz</a></li>'
    secciones = ''.join(f'<section id="{s["id"]}"><h2>{e(s["titulo"])}</h2>{enl(s["html"])}</section>' for s in art['secciones'])
    faq = ''.join(f'<details><summary>{e(f["p"])}</summary><p>{enl(f["r"])}</p></details>' for f in art['faq'])
    otros = [a for a in todos if a['slug'] != art['slug']]
    rel = ''.join(f'<a class="tarjeta-a" href="/blog/{a["slug"]}"><small>Artículo</small><b>{e(a["titulo"])}</b><span>{e(a["descripcion"])}</span></a>' for a in otros)
    ld = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': 'Lumbrera', 'item': ORIGEN + '/'},
            {'@type': 'ListItem', 'position': 2, 'name': 'Blog', 'item': ORIGEN + '/blog/'},
            {'@type': 'ListItem', 'position': 3, 'name': art['titulo'], 'item': url}]},
        {'@type': 'BlogPosting', 'headline': art['titulo'], 'description': art['descripcion'], 'image': OG,
         'datePublished': art['fecha'], 'dateModified': art.get('modificado', art['fecha']), 'inLanguage': 'es',
         'author': AUTOR, 'publisher': EDITOR, 'mainEntityOfPage': url, 'keywords': ', '.join(art['claves']),
         'wordCount': palabras(art), 'about': {'@type': 'Thing', 'name': art['tema_nombre']}},
        {'@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': f['p'], 'acceptedAnswer': {'@type': 'Answer', 'text': texto_plano(f['r'])}} for f in art['faq']]},
    ]}
    return f'''<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#1B1640">
<title>{e(art["titulo"])} · Lumbrera</title>
<meta name="description" content="{e(art["descripcion"])}">
<link rel="canonical" href="{url}">
<link rel="icon" href="/app/icono-192.png" type="image/png">
<link rel="apple-touch-icon" href="/app/apple-touch-icon.png">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Lumbrera">
<meta property="og:locale" content="es_ES">
<meta property="og:url" content="{url}">
<meta property="og:title" content="{e(art["titulo"])}">
<meta property="og:description" content="{e(art["descripcion"])}">
<meta property="og:image" content="{OG}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="article:published_time" content="{art["fecha"]}">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
{ESTILO}
</head>
<body class="tema-fe">
<div class="envoltura">
{CABECERA}
<p class="migas"><a href="/">Lumbrera</a> › <a href="/blog/">Blog</a> › {e(art["tema_nombre"])}</p>
<article>
<h1>{e(art["titulo"])}</h1>
<p class="meta-a">Por <a href="https://www.andresrendon.com/" style="color:var(--suave)">Andrés Rendón</a> · <time datetime="{art["fecha"]}">{fecha_larga(art["fecha"])}</time> · {minutos} min de lectura</p>
<div class="respuesta"><b class="et">Respuesta corta</b><p>{enl(art["respuesta"])}</p></div>
<nav class="indice" aria-label="En este artículo"><b>En este artículo</b><ol>{indice}</ol></nav>
{secciones}
<section id="preguntas" class="faq"><h2>Preguntas frecuentes</h2>{faq}</section>
{quiz(art, temas)}
</article>
<h2>Sigue leyendo</h2>
<div class="relacionados">{rel}<a class="tarjeta-a" href="/blog/#testimonio"><small>Comparte</small><b>¿Dios ha hecho algo en tu vida?</b><span>Cuéntanos tu testimonio para animar a otros.</span></a></div>
{PIE}
</div>
{SCRIPT_QUIZ}
</body>
</html>
'''


def pagina_indice(todos):
    url = ORIGEN + '/blog/'
    tarjetas = ''.join(f'<a class="tarjeta-a" href="/blog/{a["slug"]}"><small>{e(a["tema_nombre"])} · {fecha_larga(a["fecha"])}</small><b>{e(a["titulo"])}</b><span>{e(a["descripcion"])}</span></a>' for a in todos)
    ld = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': 'Lumbrera', 'item': ORIGEN + '/'},
            {'@type': 'ListItem', 'position': 2, 'name': 'Blog', 'item': url}]},
        {'@type': 'Blog', 'name': 'Blog de Lumbrera', 'url': url, 'inLanguage': 'es', 'publisher': EDITOR,
         'description': 'Lo que dice la Biblia sobre la vida diaria: ansiedad, perdón, familia y más, con versículos explicados y testimonios.',
         'blogPost': [{'@type': 'BlogPosting', 'headline': a['titulo'], 'url': f'{ORIGEN}/blog/{a["slug"]}', 'datePublished': a['fecha'], 'author': AUTOR} for a in todos]},
    ]}
    return f'''<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#1B1640">
<title>Blog de Lumbrera · Lo que dice la Biblia sobre tu vida</title>
<meta name="description" content="Artículos sobre lo que dice la Biblia de la ansiedad, el perdón, la familia y más: versículos explicados, ejemplos bíblicos, un mini quiz y testimonios reales.">
<link rel="canonical" href="{url}">
<link rel="icon" href="/app/icono-192.png" type="image/png">
<link rel="apple-touch-icon" href="/app/apple-touch-icon.png">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Lumbrera">
<meta property="og:locale" content="es_ES">
<meta property="og:url" content="{url}">
<meta property="og:title" content="Blog de Lumbrera · Lo que dice la Biblia sobre tu vida">
<meta property="og:description" content="Versículos explicados, ejemplos bíblicos y testimonios reales.">
<meta property="og:image" content="{OG}">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
{ESTILO}
</head>
<body class="tema-fe">
<div class="envoltura">
{CABECERA}
<p class="migas"><a href="/">Lumbrera</a> › Blog</p>
<h1>Lo que dice la Biblia sobre tu vida</h1>
<p class="meta-a" style="font-size:1.05rem">Artículos cortos sobre temas de cada día, con los versículos explicados, personas de la Biblia que pasaron por lo mismo y un mini quiz para repasar. Cada artículo enlaza con su lección en <a href="/aprender" style="color:var(--ambar)">Lumbrera</a>.</p>
<div class="relacionados">{tarjetas}</div>

<section id="testimonio">
<h2>Comparte tu testimonio</h2>
<p>¿Dios ha cambiado algo en tu vida? Tu historia puede animar a quien hoy pasa por lo mismo. Léela antes de enviarla: la revisamos y, si nos das permiso, la publicamos en este blog.</p>
<form class="testi" id="f-testi">
  <label for="t-msg">Tu testimonio</label>
  <textarea id="t-msg" name="mensaje" required minlength="40" maxlength="3000" placeholder="Cuéntanos qué pasó, cómo lo viviste y qué cambió…"></textarea>
  <label for="t-nombre">Tu nombre (opcional)</label>
  <input type="text" id="t-nombre" name="nombre" maxlength="80" placeholder="Por ejemplo: Marta, de Sevilla">
  <label for="t-contacto">Email o teléfono (opcional, solo para hablar contigo antes de publicar)</label>
  <input type="text" id="t-contacto" name="contacto" maxlength="120">
  <input type="text" class="trampa" name="web" tabindex="-1" autocomplete="off" aria-hidden="true">
  <label class="fila"><input type="radio" name="publicar" value="nombre" checked><span>Se puede publicar con mi nombre</span></label>
  <label class="fila"><input type="radio" name="publicar" value="anonimo"><span>Publicadlo sin mi nombre</span></label>
  <label class="fila"><input type="checkbox" id="t-ok" required><span>Acepto que Lumbrera guarde estos datos para revisar y publicar mi testimonio, como explica la <a href="/privacidad-lumbrera" style="color:var(--ambar)">política de privacidad</a>.</span></label>
  <button class="btn" type="submit">Enviar testimonio</button>
  <p id="t-res" aria-live="polite" style="margin:0;font-weight:700"></p>
</form>
<p class="meta-a" style="margin-top:.8rem">No escribas datos de otras personas sin su permiso ni nada que no quieras que se lea en público.</p>
</section>
{PIE}
</div>
<script>
document.getElementById('f-testi').addEventListener('submit', async function (ev) {{
  ev.preventDefault();
  var f = ev.target, res = document.getElementById('t-res'), b = f.querySelector('button');
  b.disabled = true; res.textContent = 'Enviando…';
  try {{
    var r = await fetch('/api/testimonio', {{ method: 'POST', headers: {{ 'content-type': 'application/json' }}, body: JSON.stringify({{
      mensaje: f.mensaje.value, nombre: f.nombre.value, contacto: f.contacto.value, web: f.web.value,
      publicar: f.publicar.value, consentimiento: document.getElementById('t-ok').checked }}) }});
    var d = await r.json();
    if (!r.ok) throw new Error(d.error || 'No se ha podido enviar');
    f.reset(); res.textContent = '✅ ¡Gracias! Lo leeremos con cariño antes de publicarlo.';
  }} catch (e) {{ res.textContent = e.message; }}
  b.disabled = false;
}});
</script>
</body>
</html>
'''


def main():
    temas = json.loads((RAIZ / 'public/biblia/temas.json').read_text())
    destino = RAIZ / 'public/blog'
    destino.mkdir(parents=True, exist_ok=True)
    todos = sorted(ARTICULOS, key=lambda a: a['fecha'], reverse=True)
    for art in todos:
        (destino / f'{art["slug"]}.html').write_text(pagina_articulo(art, temas, todos))
        print(f'blog/{art["slug"]}.html · {palabras(art)} palabras')
    (destino / 'index.html').write_text(pagina_indice(todos))
    lista = [{'slug': a['slug'], 'titulo': a['titulo'], 'descripcion': a['descripcion'], 'fecha': a['fecha'], 'tema': a['tema']} for a in todos]
    (destino / 'articulos.json').write_text(json.dumps({'articulos': lista}, ensure_ascii=False, separators=(',', ':')))
    print('blog/index.html y blog/articulos.json')


if __name__ == '__main__':
    main()

# Genera la web (en/es) y una vista previa con los dos idiomas. Uso: python3 build.py <repo> <salida>
import sys,json,shutil,pathlib
try:
 from PIL import Image
except ImportError:
 Image=None
repo,out=map(pathlib.Path,sys.argv[1:3])
URL='https://vitorsinc.github.io/doryanilab/'; GH='https://github.com/Vitorsinc/doryanilab'; DL=GH+'/releases/latest'
NINJA='<a href="https://poe.ninja">poe.ninja</a>'
T={
'en':dict(
 title='DoryaniLab: free Path of Exile 2 overlay, price check and PoB2 character sheet',
 desc='Free, open-source Windows overlay and desktop companion for Path of Exile 2. Price check, real PoB2 DPS/EHP upgrades, full Character sheet with automatic Optimizer, crafting planner and in-game screen readings.',
 nav=['Features','In-game readings','Privacy','Install'],dl='Download for Windows',src='Source code',
 h1='See what an item is worth, and what it does for your build',
 lead='Press <kbd>Ctrl</kbd> <kbd>C</kbd> on any item in Path of Exile 2. DoryaniLab shows its price and how much your DPS and EHP would change, without leaving the game.',
 small='Free and open source. Windows 10 and 11. No Overwolf, no ads, no accounts.',
 a1='DoryaniLab overlay showing the price of a rare ring, its mods and trade listings compared with the build',
 uh='Your real build does the maths',
 up='DoryaniLab runs Path of Building 2 in the background, giving you a full Character sheet, live Stats and real upgrade numbers from your own gear, skills and passives.',
 ul=['Real PoE2 inventory with socketed runes, List view with % DPS / % EHP per slot and automatic “Weakest piece” detection.',
  'Automatic Optimizer (no guide needed) for your next passive nodes and supports, plus Find upgrade on trade (including tree jewels).',
  'Import from PoB2, pobb.in, pastebin.com, poe.ninja codes or .build files from the in-game planner.'],
 a2='Character view with live Stats, PoE2 inventory grid with runes, tree jewels and Find upgrade',
 fh='Everything else, in one window for your second monitor',
 f=[('personaje','Character','Live Stats sidebar, real PoE2 inventory with runes, List view with % DPS / % EHP, tree jewels and Find upgrade side by side.'),
  ('optimizador','Optimizer','Calculates your next passive tree nodes (1–3 points) and alternative supports with PoB2, no guide required.'),
  ('skills','Skills','Active gems and supports colored by attribute, skill DPS, available Spirit and “If disabled” impact on hover.'),
  ('guia','Guide','Your build against a guide: which supports, passives and items to change first, with the DPS and EHP each one gives you.'),
  ('precio','Price Check','Currency, gems and uniques from poe.ninja. Rares and bases from the official trade site, scoring each listing against your build.'),
  ('crafteo','Craft','Odds and cost of every way to get a mod, a route planner that tells you whether to craft or buy, and an emulator.'),
  ('mercado','Market','Prices since league start, search by effect, and alerts over the game when something reaches your target price.'),
  ('mapas','Maps','Warns you about Waystone mods to avoid, generates stash search strings and tracks real profit per map.'),
  ('templo','Temple','Reads your Vaal temple board in-game and suggests rooms to place, with Custom strategy and layout builder.'),
  ('stash','Wealth','Reads your currency and special tabs in-game, charts your daily wealth and advises on your public listings in Your shop.')],
 cap='Screenshots of version 0.12.0 with a sample build and sample listings.',
 rh='In-game readings',
 rp='Press your capture hotkey in-game to overlay live prices and tiers right on top of the game UI — also works for Nameless Seer in Moment of Zen.',
 r=[('stash','Stash','Value over each slot and tab total in Divines, with an eye button to hide them.'),
  ('ritual','Ritual','Estimated price over each favour reward, highlighting the best picks in green.'),
  ('expedicion','Expedition','Value of each Runeshape combination aligned next to its reward, plus trade check for gems.'),
  ('pozo','Well of Souls','Exact tier next to each option so you can pick at a glance.')],
 ph='What it reads, and what it never does',
 yes='It reads',no='It never',
 yl=['The item text you copy with Ctrl+C','The screen when you press your capture hotkey. Automatic reads are off by default','The game’s log file, for zones, maps and whispers','Prices from poe.ninja, poe2scout and the official trade site'],
 nl=['Reads the game’s memory or changes its files','Plays for you: each key or button does one action at most','Asks for an account or a login','Collects analytics or telemetry'],
 ih='Install it in a minute',
 il=['Download the <strong>.exe installer</strong> from the latest release and run it. It doesn’t need administrator rights.',
  'If Windows SmartScreen appears, choose <strong>More info</strong>, then <strong>Run anyway</strong>. The installer has no commercial certificate yet; the code is public so you can check it.',
  'In the game, use the <strong>English</strong> client and <strong>Windowed Fullscreen</strong>. Then press Ctrl+C on an item.'],
 opt='Path of Building 2 is optional. If you don’t have it, the app can download its engine for you. DoryaniLab itself is available in English and Spanish.',
 bug='Report a problem',
 legal='This product isn’t affiliated with or endorsed by Grinding Gear Games in any way. Path of Exile is a trademark of Grinding Gear Games.',
 kofi='DoryaniLab is free. If you find it useful, you can <a href="https://ko-fi.com/vitorsinc">support me on Ko-fi</a>.',
 cred='GPL-3.0 licence. Built with the work of Path of Building Community, LazyPoe2 and Temple Solver.'),
'es':dict(
 title='DoryaniLab: overlay gratis para Path of Exile 2 con precios, Personaje y PoB2',
 desc='Overlay gratuito y de código abierto para Path of Exile 2 en Windows. Tasación al instante, mejoras reales con Path of Building 2, ficha completa de Personaje con Optimizador automático, planificador de crafteo y lectura in-game.',
 nav=['Funciones','Lectura in-game','Privacidad','Instalar'],dl='Descargar para Windows',src='Código fuente',
 h1='Mira cuánto vale un item y qué le hace a tu build',
 lead='Pulsa <kbd>Ctrl</kbd> <kbd>C</kbd> sobre cualquier item de Path of Exile 2. DoryaniLab te enseña su precio y cuánto cambiarían tu DPS y tu EHP, sin salir del juego.',
 small='Gratis y de código abierto. Windows 10 y 11. Sin Overwolf, sin anuncios y sin cuentas.',
 a1='Overlay de DoryaniLab con el precio de un anillo raro, sus mods y las ofertas comparadas con la build',
 uh='Las cuentas salen de tu build real',
 up='DoryaniLab usa Path of Building 2 en segundo plano para ofrecerte una ficha completa de Personaje, Stats en vivo y mejoras reales a partir de tu equipo, skills y pasivas.',
 ul=['Inventario real de PoE2 con runas engarzadas, vista Lista con % DPS / % EHP por pieza y aviso de «Pieza más floja».',
  'Optimizador automático sin guía para próximos nodos del árbol y supports, más Buscar mejora en el trade (incluidas joyas).',
  'Importa desde PoB2, enlaces de pobb.in o pastebin.com, códigos de poe.ninja o archivos .build del planificador.'],
 a2='Vista Personaje con Stats en vivo, inventario real de PoE2 con runas, joyas del árbol y Buscar mejora',
 fh='Y todo lo demás, en una ventana para tu segundo monitor',
 f=[('personaje','Personaje','Columna fija de Stats en vivo, inventario real de PoE2 con runas, vista Lista con % DPS / % EHP, joyas y Buscar mejora.'),
  ('optimizador','Optimizador','Calcula con PoB2 tus próximos nodos del árbol (1–3 puntos) y mejores supports sin necesidad de guía.'),
  ('skills','Skills','Gemas activas y supports por color de atributo, DPS por habilidad, Espíritu disponible e impacto «Si la desactivas».'),
  ('guia','Guía','Tu build frente a una guía: qué supports, pasivas y piezas cambiar primero y cuánto DPS/EHP te da cada una.'),
  ('precio','Price Check','Currency, gemas y únicos con poe.ninja. Raros y bases con el trade oficial, valorando cada oferta con tu build.'),
  ('crafteo','Craft','Probabilidad y coste de cada mod, planificador que dice si craftear o comprar hecho, y emulador sin gastar.'),
  ('mercado','Mercado','Precios desde el inicio de la liga, búsqueda por efecto y avisos sobre el juego al llegar a tu precio objetivo.'),
  ('mapas','Mapas','Avisa de los mods de Waystone a evitar, genera texto para el buscador del stash y mide el beneficio real por mapa.'),
  ('templo','Templo','Lee tu tablero del templo Vaal en el juego y propone qué salas colocar, con estrategia Propia y creador de distribución.'),
  ('stash','Patrimonio','Lee tus pestañas de currency y especiales en el juego, sigue tu evolución diaria y revisa tus anuncios en «Tu tienda».')],
 cap='Capturas de la versión 0.12.0 con una build y ofertas de ejemplo.',
 rh='Lectura in-game',
 rp='Pulsa tu atajo de captura en el juego para ver precios y tiers directamente encima de la interfaz — también funciona con Nameless Seer en Moment of Zen.',
 r=[('stash','Stash','Precio sobre cada hueco y total de la pestaña en Divines, con botón de ojo para ocultarlos.'),
  ('ritual','Ritual','Valor estimado sobre cada recompensa del altar, destacando en verde las más valiosas.'),
  ('expedicion','Expedición','Valor de cada combinación de runas alineado junto a la recompensa y consulta de gemas en el trade.'),
  ('pozo','Well of Souls','Tier exacto junto a cada opción para elegir al instante.')],
 ph='Qué lee y qué no hace nunca',
 yes='Lee',no='Nunca',
 yl=['El texto del item que copias con Ctrl+C','La pantalla cuando pulsas tu atajo de captura. Las lecturas automáticas vienen apagadas','El registro del juego, para zonas, mapas y whispers','Precios de poe.ninja, poe2scout y el trade oficial'],
 nl=['Lee la memoria del juego ni cambia sus archivos','Juega por ti: cada tecla o botón hace como mucho una acción','Pide una cuenta ni que inicies sesión','Recoge analíticas ni telemetría'],
 ih='Instálala en un minuto',
 il=['Descarga el <strong>instalador .exe</strong> de la última versión y ejecútalo. No necesita permisos de administrador.',
  'Si aparece Windows SmartScreen, pulsa <strong>Más información</strong> y <strong>Ejecutar de todas formas</strong>. El instalador aún no tiene certificado comercial; el código es público y puedes revisarlo.',
  'Pon el juego en <strong>inglés</strong> y en <strong>ventana sin bordes</strong>. Después pulsa Ctrl+C sobre un item.'],
 opt='Path of Building 2 es opcional. Si no lo tienes, la app puede descargar su motor. DoryaniLab está en español y en inglés.',
 bug='Avisar de un fallo',
 legal='Este producto no está afiliado a Grinding Gear Games ni respaldado por ellos de ninguna manera. Path of Exile es una marca registrada de Grinding Gear Games.',
 kofi='DoryaniLab es gratis. Si te sirve, puedes <a href="https://ko-fi.com/vitorsinc">apoyarme en Ko-fi</a>.',
 cred='Licencia GPL-3.0. Hecha con el trabajo de Path of Building Community, LazyPoe2 y Temple Solver.')}
CSS='''
:root{color-scheme:dark;--slate:#0e1215;--teal:#123c3b;--bright:#5fc0b7;--ink:#f6f0dd;--soft:#c9c3b1;--gold:#d5c98d;--ruby:#d2434a;--line:#d5c98d3d}
*{box-sizing:border-box;min-width:0}html{scroll-behavior:smooth}
body{margin:0;background:var(--slate);color:var(--ink);font:17px/1.55 "Exo 2","Segoe UI",sans-serif;overflow-x:clip}
.w{max-width:1240px;margin:auto;padding-inline:clamp(16px,4vw,40px)}
a{color:var(--gold);text-underline-offset:4px}:focus-visible{outline:3px solid var(--gold);outline-offset:3px}
img{display:block;width:100%;height:auto}ul,ol{margin:0;padding:0;list-style:none}h1,h2,h3,p{margin:0}
h1,h2{font-weight:600;line-height:1.08;text-wrap:balance}h1{font-size:clamp(34px,4.6vw,54px)}h2{font-size:clamp(27px,3.2vw,38px)}
.hero{background:radial-gradient(circle at 74% 45%,#1f5f5b,transparent 46%),var(--teal);overflow:clip}
header{display:flex;align-items:center;gap:8px 26px;flex-wrap:wrap;padding-block:16px}
.logo{display:flex;align-items:center;gap:10px;margin-inline-end:auto;font:700 26px/1 "Alegreya SC",Georgia,serif;color:var(--gold);text-decoration:none}.logo img{width:42px}
nav{display:flex;gap:4px 22px;flex-wrap:wrap}nav a{color:var(--ink);text-decoration:none;padding-block:9px;display:block}nav a:hover{text-decoration:underline}
.top{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr);gap:clamp(24px,5vw,72px);align-items:center;padding-block:clamp(20px,3vw,40px) 0}
.top>div:first-child{padding-bottom:clamp(20px,4vw,56px)}
.lead{font-size:clamp(18px,1.6vw,21px);margin-block:22px 28px;max-width:34em}
kbd{font:600 .82em "Exo 2",sans-serif;padding:3px 9px 4px;border:1px solid var(--gold);border-bottom-width:3px;border-radius:5px;color:var(--gold);white-space:nowrap}
.btns{display:flex;flex-wrap:wrap;gap:12px 24px;align-items:center}
.btn{background:var(--gold);color:#17180f;font-weight:700;text-decoration:none;padding:13px 24px;border-radius:5px}.btn:hover{background:#ede3b4}
.small{font-size:15px;color:var(--soft);margin-top:20px}
.shot{position:relative;align-self:end;max-width:500px;width:100%;justify-self:center;height:min(620px,56vw);overflow:hidden;border-radius:8px 8px 0 0;box-shadow:0 0 70px #0009}
.medal{position:absolute;width:760px;max-width:none;opacity:.13;right:-180px;top:-20px;pointer-events:none}.rel{position:relative}
section{padding-block:clamp(44px,5vw,68px)}
.up{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.5fr);gap:clamp(24px,4vw,56px);align-items:center}
.up p{margin-block:16px 22px;color:var(--soft)}.up li{padding-block:13px;border-top:1px solid var(--line)}
.crop{overflow:hidden;border:1px solid var(--line);border-radius:6px}
.feat{background:#161d21}.gal{position:relative;margin-top:34px;--l:34%}
.gal li{width:var(--l);border-top:1px solid var(--line)}
.gal button{all:unset;box-sizing:border-box;cursor:pointer;display:block;width:100%;padding:10px 14px;font-weight:600;font-size:19px}
.gal button:focus-visible{outline:3px solid var(--gold);outline-offset:-3px}
.gal li p{margin-top:-6px;padding:0 14px 12px;font-size:15px;line-height:1.45;color:var(--soft);cursor:pointer}
.gal .on{background:#1d4b49;box-shadow:inset 3px 0 var(--ruby)}.gal .on p{color:var(--ink)}.gal li:not(.on):hover{background:#1b2529}
.gal figure{margin:0;display:none}.gal .on figure{display:block;position:absolute;left:calc(var(--l) + 28px);right:0;top:0}
.gal figure img{border:1px solid var(--line);border-radius:6px}.cap{font-size:14px;color:var(--soft);margin-top:18px}
.read p.rp{margin-top:14px;color:var(--soft);max-width:48em}
.rgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px;margin-top:28px}
.rcard{margin:0;background:#161d21;border:1px solid var(--line);border-radius:6px;overflow:hidden;display:flex;flex-direction:column}
.rcard img{aspect-ratio:1/1;object-fit:cover;object-position:top center}
.rcard figcaption{padding:14px 16px;font-size:15px;color:var(--soft)}.rcard strong{color:var(--ink);display:block;margin-bottom:4px;font-size:17px}
.priv{background:#171b1e;color:var(--ink);border-block:1px solid var(--line)}.two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:clamp(24px,5vw,72px);margin-top:30px}
.two h3{font-size:22px;padding-bottom:10px;border-bottom:2px solid var(--gold);color:var(--gold)}.two li{padding-block:12px;border-bottom:1px solid var(--line);color:var(--soft)}.two .no h3{border-color:#c44950;color:#e07378}
.inst ol{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(20px,3vw,44px);margin-block:30px 28px;counter-reset:n}
.inst li{counter-increment:n;border-top:1px solid var(--line);padding-top:14px;overflow-wrap:break-word}.inst li::before{content:counter(n);display:block;font-size:34px;font-weight:600;line-height:1.2;color:var(--bright)}
.opt{color:var(--soft);max-width:44em;margin-bottom:28px}
footer{background:var(--teal);padding-block:30px;font-size:15px;color:var(--soft)}footer p+p{margin-top:6px}
@media(min-width:861px){.gal{min-height:calc((min(100vw,1240px) - 80px)*.66*.625)}.gal li:not(.on) p{display:none}}
@media(max-width:860px){.top,.up,.two,.inst ol,.rgrid{grid-template-columns:minmax(0,1fr)}.shot{height:auto;aspect-ratio:1/1.05;max-width:440px}.top>div:first-child{padding-bottom:0}
.gal li{width:auto}.gal .on figure{position:static;padding:0 14px 16px}nav{order:3;width:100%}h2 br{display:none}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
'''
JS='''for(const li of document.querySelectorAll('.gal li'))li.addEventListener('click',()=>{for(const x of li.parentNode.children){const on=x===li;x.classList.toggle('on',on);x.querySelector('button').setAttribute('aria-expanded',on)}});'''
FONTS='<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Exo+2:wght@400;600;700&family=Alegreya+SC:wght@700&display=swap">'
def body(l,r,other):
 t=T[l];o='es' if l=='en' else 'en'
 img=lambda n,a,w,h,lz=True:f'<img src="{r}img/{l}/{n}.webp" alt="{a}" width="{w}" height="{h}"{" loading=lazy" if lz else ""}>'
 li=lambda x:''.join(f'<li>{i}</li>' for i in x)
 ids=['features','readings','privacy','install']
 nav=''.join(f'<a href="#{l}-{i}">{n}</a>' for i,n in zip(ids,t['nav']))
 gal=''.join(f'<li{" class=on" if k==0 else ""}><button aria-expanded="{"true" if k==0 else "false"}">{n}</button><p>{d}</p><figure>{img("panel-"+i,"DoryaniLab: "+n,1600,1000)}</figure></li>' for k,(i,n,d) in enumerate(t['f']))
 reads=''.join(f'<figure class="rcard"><img src="{r}img/lectura-{i}.jpg" alt="DoryaniLab: {n}" loading="lazy"><figcaption><strong>{n}</strong>{d}</figcaption></figure>' for i,n,d in t['r'])
 return f'''<div class="hero"><div class="w rel"><img class="medal" src="{r}img/doryanilab.svg" alt="">
<header class="rel"><a class="logo" href="#{l}-top"><img src="{r}img/doryanilab.svg" alt="" width="42" height="42">DoryaniLab</a><nav>{nav}</nav><a href="{other}" hreflang="{o}" lang="{o}" data-lang="{o}">{"Español" if o=="es" else "English"}</a></header>
<div class="top rel" id="{l}-top"><div><h1>{t["h1"]}</h1><p class="lead">{t["lead"]}</p><div class="btns"><a class="btn" href="{DL}">{t["dl"]}</a><a href="{GH}">{t["src"]}</a></div><p class="small">{t["small"]}</p></div>
<div class="shot">{img("overlay-precio",t["a1"],798,1059,False)}</div></div></div></div>
<main><section><div class="w up"><div><h2>{t["uh"]}</h2><p>{t["up"]}</p><ul>{li(t["ul"])}</ul></div><div class="crop">{img("panel-personaje",t["a2"],1600,1000)}</div></div></section>
<section class="feat" id="{l}-features"><div class="w"><h2>{t["fh"]}</h2><ul class="gal">{gal}</ul><p class="cap">{t["cap"]}</p></div></section>
<section class="read" id="{l}-readings"><div class="w"><h2>{t["rh"]}</h2><p class="rp">{t["rp"]}</p><div class="rgrid">{reads}</div></div></section>
<section class="priv" id="{l}-privacy"><div class="w"><h2>{t["ph"]}</h2><div class="two"><div><h3>{t["yes"]}</h3><ul>{li(t["yl"])}</ul></div><div class="no"><h3>{t["no"]}</h3><ul>{li(t["nl"])}</ul></div></div></div></section>
<section class="inst" id="{l}-install"><div class="w"><h2>{t["ih"]}</h2><ol>{li(t["il"])}</ol><p class="opt">{t["opt"]}</p><div class="btns"><a class="btn" href="{DL}">{t["dl"]}</a><a href="{GH}/issues">{t["bug"]}</a></div></div></section></main>
<footer><div class="w"><p>{t["kofi"]}</p><p>{t["legal"]}</p><p>{t["cred"]}</p></div></footer>'''
def page(l):
 t=T[l];r='' if l=='en' else '../';u=URL+('' if l=='en' else 'es/')
 ld=json.dumps({"@context":"https://schema.org","@type":"SoftwareApplication","name":"DoryaniLab","applicationCategory":"GameApplication","operatingSystem":"Windows 10, Windows 11","url":u,"downloadUrl":DL,"description":t['desc'],"offers":{"@type":"Offer","price":"0","priceCurrency":"EUR"}},ensure_ascii=False)
 return f'''<!DOCTYPE html>
<html lang="{l}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{t["title"]}</title>
<meta name="description" content="{t["desc"]}"><link rel="canonical" href="{u}">
<link rel="alternate" hreflang="en" href="{URL}"><link rel="alternate" hreflang="es" href="{URL}es/"><link rel="alternate" hreflang="x-default" href="{URL}">
<meta property="og:type" content="website"><meta property="og:title" content="{t["title"]}"><meta property="og:description" content="{t["desc"]}"><meta property="og:url" content="{u}"><meta property="og:image" content="{URL}img/{l}/panel-inicio.jpg"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="{r}img/doryanilab.svg">{FONTS}<style>{CSS}</style><script type="application/ld+json">{ld}</script></head>
<body>{body(l,r,"es/" if l=="en" else "../")}<script>{JS}</script></body></html>'''
site=out/'site';pre=out/'preview'
shutil.rmtree(out,ignore_errors=True);(site/'es').mkdir(parents=True)
(site/'img').mkdir(parents=True,exist_ok=True)
for r_id,_,_ in T['es']['r']:
 shutil.copy(repo/'docs/imagenes'/f'lectura-{r_id}.jpg',site/'img'/f'lectura-{r_id}.jpg')
for l in T:
 d=site/'img'/l;d.mkdir(parents=True);s=repo/'docs/imagenes'/l
 if Image is not None:
  for i,_,_ in T[l]['f']:Image.open(s/f'panel-{i}.png').convert('RGB').resize((1600,1000),Image.LANCZOS).save(d/f'panel-{i}.webp',quality=84)
  Image.open(s/'overlay-precio.png').convert('RGB').save(d/'overlay-precio.webp',quality=90)
  Image.open(s/'panel-inicio.png').convert('RGB').crop((0,0,2160,1134)).resize((1200,630),Image.LANCZOS).save(d/'panel-inicio.jpg',quality=86)
shutil.copy(repo/'app/icono/doryanilab.svg',site/'img')
(site/'index.html').write_text(page('en'),encoding='utf-8');(site/'es/index.html').write_text(page('es'),encoding='utf-8')
(site/'sitemap.xml').write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>{URL}</loc></url><url><loc>{URL}es/</loc></url></urlset>\n',encoding='utf-8')
pre.mkdir();shutil.copytree(site/'img',pre/'img')
(pre/'index.html').write_text(f'''<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Borrador de la web de DoryaniLab</title>
{FONTS}<style>{CSS}</style></head><body><div id="es" lang="es">{body("es","","#en")}</div><div id="en" lang="en" hidden>{body("en","","#es")}</div>
<script>{JS}
for(const a of document.querySelectorAll('[data-lang]'))a.addEventListener('click',e=>{{e.preventDefault();for(const l of ['es','en'])document.getElementById(l).hidden=l!==a.dataset.lang;scrollTo(0,0)}});</script></body></html>''',encoding='utf-8')

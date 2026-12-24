# API oficial de GGG para Path of Exile 2

Qué ofrece GGG para PoE2, qué usa ya DoryaniLab y qué conviene vigilar. **Revisado el 24 de diciembre de 2026** con la documentación de la 1.0.0 de PoE2. GGG la cambia con cada liga: antes de programar algo, compruébalo en la fuente.

| Página oficial | Para qué |
| --- | --- |
| [Primeros pasos y normas](https://www.pathofexile.com/developer/docs) | Condiciones, límites y registro de apps |
| [Autorización](https://www.pathofexile.com/developer/docs/authorization) | OAuth 2.1 y permisos (scopes) |
| [Referencia](https://www.pathofexile.com/developer/docs/reference) | Endpoints y tipos |
| [Archivos del juego](https://www.pathofexile.com/developer/docs/game) | Filtros de objetos y `.build` |
| [Datos exportados](https://www.pathofexile.com/developer/docs/data) | Árbol de pasivas |
| [Cambios](https://www.pathofexile.com/developer/docs/changelog) | **Lo primero que hay que mirar en cada liga** |

## Resumen

- Sin cuenta ni registro se puede usar el **Currency Exchange**, los **Endgame Castles**, el árbol de pasivas y el formato `.build`.
- Personajes, ligas, clasificaciones y filtros de PoE2 existen, pero piden una app registrada, y GGG **no admite apps nuevas ahora mismo**.
- **El stash de PoE2 no tiene API**, ni el de la cuenta ni las pestañas públicas. Por eso la app lo lee de la pantalla.

## Disponible para PoE2 sin registro

### Currency Exchange

`GET https://web.poecdn.com/api/currency-exchange/poe2/<hora>`

- `<hora>` es una marca de tiempo unix redondeada a la hora. Sin ella, devuelve la primera hora del historial.
- Cada respuesta resume una hora de **todas las ligas**. Solo salen los mercados con movimiento.
- `next_change_id` es la hora siguiente. Si coincide con la pedida, no hay nada más nuevo: hay que esperar al cambio de hora.
- Cada elemento de `markets` trae `league`, `market_id`, `market_pair`, `volume_traded`, `lowest_stock`, `highest_stock`, `lowest_ratio` y `highest_ratio`.
- Es historial: la hora en curso no aparece. GGG avisa de que puede borrar los datos antiguos.
- Probado el 24-12-2026 desde un PC: responde sin cuenta, conserva al menos 100 días, no trae únicos y cada hora pesa unos 3,5 MB. Conviene guardar en caché solo la liga activa.

### Endgame Castles

`GET https://web.poecdn.com/api/endgame-castles/<liga>`

Solo para las ligas de Conquerors of Wraeclast. Por cada castillo da posición, facción (`Ezomyte`, `Maraketh` o `Karui`), cuenta dueña, fuerza relativa, comandantes, castillos vecinos, cuándo se capturó y estado (atacado, destruido, arma preparada…). `meta.last_update` dice de cuándo son los datos. Sin probar por nosotros.

### Archivos y datos

- **Build Planner** (solo PoE2, versión 1, experimental): archivos `.build` en JSON dentro de `Documentos\My Games\Path of Exile 2\BuildPlanner`. El juego detecta los cambios de esa carpeta. Lleva ascendencia, pasivas, gemas y huecos del equipo, con intervalos de nivel y notas.
- **Árbol de pasivas**: [poe2-skilltree-export](https://github.com/grindinggear/poe2-skilltree-export).

## Disponible para PoE2 con app registrada

Servidor: `https://api.pathofexile.com`. Todo va con OAuth 2.1.

| Endpoint | Permiso | Qué da en PoE2 | ¿App de escritorio? |
| --- | --- | --- | --- |
| `/profile` | `account:profile` | Datos de la cuenta | Sí |
| `/character/poe2` y `/character/poe2/<nombre>` | `account:characters` | Personajes: equipo, gemas, joyas y pasivas. **Sin el inventario** (quitado en octubre de 2025) | Sí |
| `/account/leagues/poe2` | `account:leagues` | Ligas de la cuenta | Sí |
| `/item-filter` (con `realm: poe2`) | `account:item_filter` | Leer, crear y cambiar filtros de objetos | Sí |
| `/league?realm=poe2` | `service:leagues` | Lista de ligas | No, pide servidor propio |
| `/league/<liga>/ladder?realm=poe2` | `service:leagues:ladder` | Clasificación, solo los 1000 primeros | No, pide servidor propio |

Una app de escritorio es un «cliente público»:

- Usa Authorization Code con PKCE y vuelve a una dirección local, como `http://127.0.0.1:8080/callback`.
- El acceso dura 10 horas y se renueva durante 7 días.
- Comparte los límites de peticiones con los demás clientes públicos.
- No puede usar los permisos `service:*`.

## Solo para PoE1

- Stash de la cuenta (`account:stashes`) y de la guild.
- Pestañas públicas (`service:psapi`).
- Datos de cuenta por liga (`account:league_accounts`), como el atlas.
- Partidas PvP y clasificaciones de eventos.

## Qué usa DoryaniLab

| Función | Fuente | ¿Documentada por GGG? |
| --- | --- | --- |
| Guía: leer archivos `.build` | Formato Build Planner | Sí |
| Precios de raros y búsquedas | `www.pathofexile.com/api/trade2` | **No** |
| Precios de currency y únicos | poe.ninja | No es de GGG |
| Patrimonio y loot | Lectura de pantalla | No hay API |

**Sobre trade2:** es la API interna de la web del trade. GGG dice que rechaza las peticiones de acceso a sus API internas y que usar por ingeniería inversa endpoints sin documentar incumple sus condiciones (7i). Puede cambiar o cerrarse sin aviso. La app hace una búsqueda por acción del usuario y respeta los límites que devuelve el servidor.

## Normas que nos afectan

- **Límites:** cambian sin aviso. Hay que leer las cabeceras `X-Rate-Limit-*` y esperar lo que diga `Retry-After` tras un 429. Muchas respuestas 4xx seguidas también bloquean.
- **User-Agent:** con OAuth, `OAuth {clientId}/{versión} (contact: {contacto})`.
- **Credenciales:** nunca en el código ni en el instalador.
- **Pantalla y portapapeles:** una lectura por cada pulsación manual. La captura «Al abrir el inventario» no lo cumple; por eso viene apagada y está avisada en [instalacion.md](instalacion.md).
- **Macros:** se lanzan a mano y hacen una sola acción en el juego.
- **Registro del juego (`Client.txt`):** se puede leer si el usuario sabe qué se hace con esos datos.
- **Prohibido** interactuar con el juego o modificar sus archivos: puede costar la cuenta.
- **Aviso visible** de que el producto no está afiliado ni respaldado por GGG. Ya está en la app y en el README.

## Qué vigilar

Al salir una liga o un parche grande, mira la página de cambios y busca «PoE2».

| Si GGG habilita… | Nos permitiría |
| --- | --- |
| Registro de apps nuevas | Importar el personaje propio sin PoB2 ni poe.ninja, y subir filtros de objetos |
| Stash de la cuenta para PoE2 | Calcular Patrimonio sin capturas de pantalla |
| Pestañas públicas para PoE2 | Precios de raros sin depender de trade2 |
| Una API de trade documentada | Dejar la API interna |

Ya disponible y sin usar en la versión 0.8.2:

- **Currency Exchange:** volumen e historial oficiales de currency, como apoyo o alternativa a poe.ninja.
- **Endgame Castles:** estado de los castillos de la liga.

## Historial para PoE2

| Fecha | Cambio |
| --- | --- |
| 16-01-2025 | Filtros de objetos |
| 28-03-2025 | Personajes |
| 05-04-2025 | Lista de ligas |
| 27-08-2025 | Currency Exchange, entonces con permiso |
| 28-10-2025 | Los personajes dejan de incluir el inventario |
| 26-05-2026 | Clasificaciones, 1000 primeros |
| 21-07-2026 | Currency Exchange pasa a ser público |
| 12-11-2026 | Ligas de la cuenta, documentadas como activas |
| 18-12-2026 | Endgame Castles, público |

Al revisar esta página, cambia la fecha del principio y añade aquí lo nuevo.

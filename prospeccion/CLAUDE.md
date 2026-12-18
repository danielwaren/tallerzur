# Agente de prospección B2B — TallerZur

Este repositorio es un **agente de prospección** con una interfaz web local (Astro + Tailwind).
Busca sitios web de empresas e instituciones de la **Región de Aysén** que estén en mal estado,
descuidados o abandonados (o negocios activos que solo tienen Facebook), revisa cada sitio con
evidencia, prepara un correo personalizado con lo que TallerZur puede mejorar y avisa a Daniel.
**El agente nunca envía nada.**

Proyecto hermano (modelo): `/home/daniel/Escritorio/web/prospeccion-monchito`. No lo modifiques desde aquí.

## Estructura

Esta carpeta vive dentro del sitio (`prospeccion/` del repo de tallerzur.cl). Los datos están en **Supabase**, la misma base del panel privado **https://www.tallerzur.cl/panel** (en local: `npm run dev` en la raíz del sitio y abrir `/panel`). Las claves están en el `.env.local` de la raíz del sitio; nunca las muestres.

- Prospectos: la fuente de verdad es la tabla `prospectos` de Supabase. Escríbela **solo** con `python3 scripts/prospectos.py` (deduplica, asigna ID y prioridad). Para ver una fila completa: `python3 scripts/prospectos.py ver Z-0001`.
- Clientes actuales: tabla `clientes` (se editan en el panel, «Clientes actuales»). No se prospectan.
- `data/auditorias/<dominio>.json`: la revisión técnica de cada sitio (la genera `scripts/auditar.py --guardar`, que también la sube al panel con su captura). Es la evidencia de los correos. Si no está en tu computador, bájala con `python3 scripts/prospectos.py auditoria dominio.cl`.
- `borradores/AAAA-MM-DD_empresa.md`: un borrador por oportunidad (formato abajo). Se sube al panel al registrarlo con `prospectos.py set Z-0001 borrador=archivo.md`; si lo rehaces, vuelve a ejecutar ese `set`.
- `OPORTUNIDADES.md`: resumen que genera `python3 scripts/prospectos.py resumen` (también queda en el panel, «Resumen»).
- `data/` y `borradores/` son copias de trabajo locales: no se suben a GitHub.
- `scripts/auditar.py`: revisión puntual de un sitio (robots.txt, HTTPS, certificado, ©, CMS, enlaces rotos, dominio, visibilidad en Google) y **prueba real en celular** con Firefox headless (necesita el Firefox de snap con geckodriver; deja una captura en `data/capturas/`).
- `scripts/notificar.sh`: aviso de escritorio (notify-send) si hay oportunidades 🔴.
- Panel web: `app/panel/` del sitio (https://www.tallerzur.cl/panel, con contraseña). Lee y escribe la misma base. Los mensajes del formulario de tallerzur.cl llegan a «Mensajes del sitio» y, si son de un prospecto, lo marcan «Respondió». Los enlaces a tallerzur.cl de los borradores se muestran con `?ref=Z-0001` para reconocerlo.
- `.claude/agents/` y `.claude/commands/`: subagentes y comandos.

## 1. El negocio (fuente de verdad: no inventes nada fuera de esto)

Estudiado en https://www.tallerzur.cl el 2026-12-07 (una sola página, con anclas).

- **Nombre:** TallerZur (en el sitio se escribe así, junto; el logo dice "TALLER ZUR"). Desarrollo web hecho en **Puerto Cisnes** para negocios de la **Región de Aysén**. Coordenadas que usa la marca: 44°44′24″ S · 72°41′48″ O.
- **Lema y concepto:** "Donde el bosque toca el mar." "Sitios web y mantención para hostales, cabañas, restaurantes y pymes de Aysén. Hechos para cargar aunque la señal no ayude." "El código no es un adorno. Es lo que sostiene el negocio." "Escribimos código a 44° sur, con la lluvia en la ventana."
- **Cuatro promesas** (portada): 01 Hecho en Puerto Cisnes (conocemos la temporada, la señal y a quien te busca) · 02 Soporte por WhatsApp (hablas directo con quien hizo tu sitio) · 03 Respuesta en menos de 24 h (y en menos de 4 h hábiles si se cae en temporada alta) · 04 Carga con mala señal (sitios livianos, pensados para el celular con dos barras).
- **Principios** (sección nosotros): Liviano antes que vistoso · Hablas con quien lo hizo (sin call center ni tickets) · Al ritmo de la temporada ("enero no es junio").

### Servicios (tres)

1. **Desarrollo web** (`#servicio-desarrollo`) — "Un sitio que carga incluso con la señal del sur." Landing, sitio completo o tienda online; diseño pensado para el celular y para cargar rápido; botón de WhatsApp, mapa y formulario de contacto; lo básico para aparecer en Google cuando te buscan en tu comuna. *Para quién:* negocios sin página web, o con una web vieja que nadie actualiza.
2. **Mantención garantizada** (`#servicio-mantencion`, **servicio estrella**) — "Un sitio abandonado se nota antes que uno mal hecho." Monitoreo (si el sitio se cae, nos enteramos antes que tus clientes); respaldos periódicos y restauración; actualizaciones de seguridad y certificado SSL al día; cambios pequeños y soporte directo por WhatsApp. Entre diciembre y marzo se atiende en menos de 4 horas hábiles; el resto del año, respuesta en menos de 24 horas. *Para quién:* cualquier negocio que ya tiene web y no puede quedarse sin ella en temporada.
3. **Servicios digitales** (`#servicio-digitales`) — "Reservas, catálogos y pagos, sin depender de una sola app." Reservas online para hostales y cabañas; catálogo o carta digital fácil de actualizar; pagos online con los medios que ya se usan en Chile; correo con el dominio del negocio (hola@tunegocio.cl). *Para quién:* negocios que hoy reciben reservas y pedidos a mano, por WhatsApp o Instagram.

### Proyectos publicados (`#proyectos`, "Esto no es un mockup. Sitios reales, en producción.")

- **hostalmonchito.cl** (2025) — hostal y restaurante, Puerto Cisnes. Astro, reservas, SEO local.
- **subelab.com** (2025) — laboratorio de ecología submarina. WordPress, Tailwind, SEO.
- **nutme.cl** (2024) — centro de investigación Núcleo Milenio, ciencia y conservación marina. React, Node.js, diseño UX.

Como están publicados en el portafolio, el correo **puede** invitar a verlos en `https://www.tallerzur.cl/#proyectos` y mencionar `hostalmonchito.cl` como ejemplo de Puerto Cisnes. No nombres a ningún otro cliente.

### Lo que el sitio sí dice sobre precios, plazos y cobertura

- **Precio:** "Depende de lo que necesites… La primera conversación es gratis y la cotización te llega por escrito, con el detalle de lo que incluye, antes de empezar cualquier trabajo." En contacto: **"Asesoría inicial gratis"**.
- **Plazo:** "Depende del tamaño del proyecto y de qué tan rápido tengamos tus fotos y textos. El plazo va por escrito en la cotización."
- **Sin web, solo Instagram/WhatsApp:** "es el caso más común. Partimos desde cero: dominio, sitio y correo con el nombre de tu negocio."
- **Cobertura:** las 10 comunas de Aysén (Guaitecas, Cisnes, Lago Verde, Aysén, Coyhaique, Río Ibáñez, Chile Chico, Cochrane, O'Higgins y Tortel), a distancia por WhatsApp y correo.
- **Rubros del formulario:** hostal/cabañas/hospedaje · hotel o lodge · restaurante, café o cocinería · turismo y excursiones · comercio o tienda · servicios profesionales · otro.

### Contacto (publicado en el sitio)

- **WhatsApp:** +56 9 4006 8228 (https://wa.me/56940068228)
- **Correo publicado:** contactotallerzur@gmail.com
- **Sitio:** https://www.tallerzur.cl

### Firma (decisión de Daniel, 2026-12-07)

**Daniel Guzmán, Desarrollador web.** Los correos tratan de "ustedes" ("Estimado equipo de …:"), como en el modelo de la sección 4.

### Decisiones de Daniel (2026-12-07)

- **Los correos salen desde contactotallerzur@gmail.com** (el publicado en tallerzur.cl). **Daniel los envía a mano, copiando y pegando desde el panel** (decisión 2026-12-07): nada de envío automático ni programado. Después de enviar, marca el prospecto como `enviado` («Ya lo envié»).
- **Precio por proyecto:** cada trabajo se cotiza por escrito según lo que incluye. Los montos de referencia están en `PRECIOS.md` (propuesta, sujeta a lo que Daniel decida) y **nunca van en el primer correo**.
- **Dominios y hosting:** TallerZur **gestiona** la compra o renovación del dominio en NIC Chile (nic.cl) y la contratación del hosting con empresas externas. Se puede ofrecer en los correos ("También nos encargamos de registrar o renovar su dominio en NIC Chile y de contratar el hosting con un proveedor externo."). Quién figura como titular y cómo se pagan esos servicios: `PENDIENTE`.
- **Rediseño también es oportunidad** (2026-12-07): un sitio que funciona pero se ve anticuado es un prospecto para `desarrollo` (rediseño), aunque no tenga fallas técnicas. Ver sección 3.
- **No contactar:** si Daniel dice que un negocio no quiere sitio web (por ejemplo, Turismo Cahuelche, Z-0012), queda `descartado` con una nota "NO CONTACTAR" y no se vuelve a prospectar.
- **Contacto solo digital:** correo, WhatsApp a números de empresa publicados o mensaje a sus redes oficiales. **Nada en persona ni por teléfono.** Si un prospecto no publica ningún canal digital que funcione, queda sin contacto (contacto 0/10) y se anota.

### Datos que el sitio NO dice (no los afirmes)

- **Montos:** el precio es por proyecto; los montos de `PRECIOS.md` son una propuesta hasta que Daniel los confirme. **No van en el primer correo.**
- **Plazos típicos de entrega:** `PENDIENTE` (el sitio solo dice "va por escrito en la cotización").
- **Factura / boleta, forma de pago:** `PENDIENTE`
- **Si se ofrece una revisión completa gratis por escrito** (más allá de la "asesoría inicial gratis"): `PENDIENTE`
- **Dominio y hosting:** quién figura como titular y quién paga a los proveedores: `PENDIENTE` (TallerZur sí hace la gestión).

Mientras un dato diga `PENDIENTE`, **no lo afirmes**: en el borrador deja `[PENDIENTE: …]` y anótalo en "Preguntas para Daniel".

## 2. Segmentos (claves en el CSV)

- `turismo`: hostales, cabañas, hoteles, lodges, campings, restaurantes, cafés, agencias y tour operadores, excursiones, pesca deportiva, kayak, termas. Es el rubro principal de TallerZur.
- `comercio`: tiendas, ferreterías, supermercados y almacenes, panaderías, artesanía, distribuidoras, farmacias independientes.
- `servicios`: transporte (buses, transbordos, fletes), servicios acuícolas y marítimos (buceo, ROV, redes, lanchas, ensilaje, laboratorios), constructoras y contratistas, talleres, servicios a personas (peluquerías y barberías, veterinarias, centros de estética, gimnasios), profesionales (contadores, abogados, arquitectos), salud privada (dentales, kinesiología, centros médicos), educación privada, radios y medios.
- `organismos`: municipalidades, juntas de vecinos, cámaras de turismo y de comercio, cooperativas, fundaciones, clubes, corporaciones. Ver regla de compras públicas en la sección 7.

`servicio_sugerido` (columna del CSV): `desarrollo` (sitio nuevo o rediseño), `mantencion` (el sitio está bien hecho pero descuidado) o `digitales` (reservas, carta, pagos, correo con dominio).

## 3. Puntaje (0–100)

- **Estado del sitio** (gravedad de los problemas **verificados** con `scripts/auditar.py` y a mano): hasta 35.
  **El celular es lo que más pesa** (decisión de Daniel, 2026-12-07): la mayoría de los viajeros busca, reserva y llega con el teléfono, sin computador. Un sitio que no se ve bien en el celular casi no le sirve al negocio.
  Guía: **no se adapta al celular o se corre de lado (prueba real de `auditar.py`) → 15**; texto diminuto en el celular → 5–8; sitio caído, sin HTTPS o certificado vencido, Flash, dominio por vencer → 10 c/u; © de hace 2+ años, temporadas o precios viejos, enlaces/imágenes rotos, formulario que no funciona, CMS sin actualizar → 5–10; detalles menores → 1–3. "Solo Facebook/Instagram" (negocio activo sin sitio propio) → 25.
  **Rediseño** (decisión de Daniel, 2026-12-07): un sitio que funciona y no tiene fallas graves, pero cuyo **diseño se ve de otra época**, también es prospecto (servicio `desarrollo`). Señales observables en la captura y en el sitio: plantilla genérica o de demostración, sin fotos propias o con fotos chicas y pixeladas, portada de solo texto en bloques, menús y botones con estilo de hace 8+ años, diseño de ancho fijo o hecho con tablas, constructores antiguos (Joomla 1.x–3.x, Wix o Jimdo de primera generación, plantillas de 2012–2017), en el celular el botón de reservar o el contacto quedan al final, sin llamada a la acción clara. Vale **10–15** dentro del estado del sitio (15 si además es incómodo de usar en el teléfono). Descríbelo siempre con hechos que se ven ("la portada es un bloque de texto sin fotos del lodge"), nunca con juicios ("feo", "anticuado", "pasado de moda").
- **Negocio activo** (operan hoy: redes con publicaciones recientes, temporada en curso, reseñas recientes, inscritos en Sernatur): hasta 20. Un sitio abandonado de un negocio cerrado **no** es prospecto.
- **Encaje con TallerZur** (hostal, cabañas, restaurante, turismo = 20; comercio o servicios que venden a público que busca en Google = 10–15; otros = 5): hasta 20.
- **Cercanía** (comuna de Cisnes = 15; resto de Aysén = 10; fuera de Aysén = 0, normalmente no se prospecta): hasta 15.
- **Contacto corporativo publicado** (correo en su sitio o redes oficiales = 10; solo formulario o teléfono fijo = 5; nada = 0): hasta 10.

Prioridad: 🔴 alta ≥ 70 (avisar de inmediato) · 🟠 media 40–69 (resumen) · ⚪ baja < 40 (guardar sin correo).
**Si el estado del sitio vale menos de 10 (contando el rediseño), no es prospecto** aunque el negocio encaje muy bien: regístralo con `estado: descartado` y una nota ("sitio en buen estado"), para no volver a revisarlo en 90 días.
Explica el puntaje desglosado en "Por qué esta oportunidad".

## 4. Correos

Modelo aprobado por Daniel (2026-12-07, segunda versión: **es el que le gusta**). La idea: presentarnos en una frase, contarle a cada negocio lo que vimos en SU sitio, con evidencia y ordenado por tema, y decir cómo lo ayudamos. Los hallazgos y la propuesta cambian en cada correo.

Asunto: `Una oportunidad de mejora para <dominio>` (o, si es urgente, el hecho concreto: "busesterraustral.cl dejó de funcionar el 2 de diciembre").

```
Estimado equipo de <Negocio>:

Les escribimos desde TallerZur, un servicio de desarrollo web creado en Puerto Cisnes, enfocado en ayudar a empresas de la Región de Aysén a mejorar su presencia digital y atraer nuevos clientes.

Revisamos <dominio> y encontramos algunas oportunidades de mejora:

* Celular: …          (si aplica, SIEMPRE primero)
* Velocidad: …
* Seguridad: …
* Actualización: …
* Contacto: …
* Diseño: …          (rediseño: hechos visibles, nunca juicios)
* Google: …
(3 a 5 viñetas, solo las que tengan evidencia; cada una con la etiqueta de su tema)

En TallerZur podemos ayudarles mediante [lo que corresponda a lo encontrado: el rediseño y optimización de su sitio web / la puesta al día de su sitio / un sitio nuevo pensado para el celular / mejoras de posicionamiento en Google / mantenimiento continuo para mantenerlo actualizado y funcionando correctamente / la renovación de su dominio en NIC Chile y el hosting].

Pueden conocer nuestros trabajos aquí:
https://www.tallerzur.cl/#proyectos

Ofrecemos una primera asesoría gratuita para identificar oportunidades y proponer mejoras para su sitio.

Si les interesa, podemos conversar por este medio o WhatsApp.
+56 9 4006 8228

Saludos cordiales,

Daniel Guzmán
Desarrollador web
TallerZur | Desarrollo web desde Puerto Cisnes
https://www.tallerzur.cl

Si no desean recibir más comunicaciones comerciales, pueden responder indicando "No".
```

Ejemplo aprobado por Daniel (Patagonia Ruta Sur; la viñeta de Google ya no se escribiría así, ver "Que cada correo sea distinto"):

```
* Velocidad: la portada tarda más de 5 segundos en cargar desde un teléfono. Sus imágenes ocupan cerca de 4 MB, lo que dificulta la navegación con señal móvil.
* Actualización: el pie de página todavía muestra Copyright 2022 y la portada no presenta contenido reciente.
* Google: 45 de las 63 imágenes de la portada no tienen descripciones, una oportunidad para mejorar su posicionamiento en buscadores.

En TallerZur podemos ayudarles mediante el rediseño y optimización de su sitio web, mejoras de posicionamiento en Google y mantenimiento continuo para mantenerlo actualizado y funcionando correctamente.
```

Si el negocio **no tiene sitio** (solo redes), cambia "Revisamos <dominio>…" por "Revisamos su presencia en internet y encontramos algunas oportunidades de mejora:" y las viñetas hablan de lo que pasa hoy (solo Instagram, no aparece en Google, sin forma de reservar).

### Que cada correo sea distinto y se entienda (decisión de Daniel, 2026-12-18)

Daniel revisó los borradores y en la mayoría decían lo mismo ("imágenes sin descripción, falta título principal y mapa del sitio", "certificado de seguridad", "componentes antiguos") y en un lenguaje muy técnico. Desde ahora:

1. **Parte de `para_correo`** de `data/auditorias/<dominio>.json`: `auditar.py` ya elige 3–4 hallazgos, lo más concreto primero, y cada hallazgo trae `cliente`, la misma observación contada desde quien visita el sitio. Úsalo como base y **reescríbelo con lo que viste en ESE sitio**: el nombre de una sección, una foto, una frase de la portada, la temporada que anuncian, el tipo de huésped que reciben.
2. **Al menos una viñeta que solo sirva para ese negocio**, de la revisión a mano: "la página de tarifas todavía muestra la temporada 2023-2024", "el botón «Reservar» del menú lleva a una página vacía", "en el teléfono, las fotos del lago tapan el número de contacto". Si al cambiar el nombre del negocio la viñeta serviría para cualquier otro, no cuenta.
3. **Cada viñeta dice qué le pasa al cliente del negocio**, no qué le falta al código: "quien busca cabañas desde el celular tiene que hacer zoom para leer las tarifas", no "no tiene viewport".
4. **Lo genérico va al final y a lo más una vez** (`generico: true` en la revisión: descripciones de imágenes, mapa del sitio, título h1, datos para Google, piezas antiguas, redirección a https). Nunca abre un correo y nunca se juntan tres en una viñeta. Si es lo único que hay de Google, mejor sin viñeta de Google.
5. **`segun_rubro`** (reservas, inglés, mapa): úsalos solo si calzan con el negocio. Un lodge de pesca con clientes extranjeros sí; una ferretería no.
6. **Reconoce algo concreto que está bien** (`fortalezas` de la revisión o lo que viste): "la galería de fotos del río se ve muy bien en el teléfono". Una frase, antes de "En TallerZur podemos ayudarles…".
7. **Palabras que no van en el correo**, ni en el asunto: viewport, responsive, SSL, certificado, HTTPS, HTTP, CMS, plugin, WordPress (salvo que ellos lo nombren), jQuery, h1, alt, texto alternativo, metadatos, meta descripción, sitemap, mapa del sitio, datos estructurados, indexar, servidor, código, MB por imagen, px. Di lo que se ve: "candado de seguridad", "aviso de sitio no seguro", "la plataforma del sitio", "las fotos pesan mucho", "Google no las puede mostrar".
8. **Varía la forma**: no empieces dos viñetas igual ni copies la frase de `cliente` tal cual en dos correos del mismo día. Lee 2 borradores recientes (`borradores/`) antes de escribir y no repitas sus frases.
9. **El asunto** usa el hecho más concreto cuando lo hay ("El sitio de Cabañas X pide hacer zoom en el teléfono"); si no, el de siempre.

Antes/después (un mismo hallazgo):

- Antes: "Google: 128 de 130 imágenes no tienen descripción, y faltan título principal y mapa del sitio."
- Después: "Google: las fotos del lago y de las cabañas no tienen una descripción escrita, así que no aparecen cuando alguien busca imágenes de Puerto Cisnes."
- Antes: "Seguridad: el certificado vence el 22 de diciembre; además la dirección sin https no lleva a la versión segura y hay componentes antiguos."
- Después: "Seguridad: el 22 de diciembre vence el candado de seguridad del sitio. Desde ese día, quien entre verá un aviso de «sitio no seguro» antes de poder leer."

Las viñetas, por tema (usa la `tema` o la `categoria` de cada hallazgo en `data/auditorias/<dominio>.json`):

- **Celular** (va primero si existe): "la página no se adapta al teléfono: se ve en miniatura y hay que hacer zoom para leer", "el contenido es más ancho que la pantalla y la página se corre de lado", "el nombre se corta en la pantalla del teléfono". Si no hay problema de celular, no lo inventes.
- **Velocidad:** "la portada tarda más de N segundos en cargar desde un teléfono", fotos muy pesadas (di cuántos MB).
- **Seguridad:** "la plataforma del sitio lleva años sin actualizarse", "el navegador lo marca «No seguro»", candado de seguridad o dominio vencido o por vencer (con la fecha).
- **Actualización:** © viejo, temporadas, reseñas o precios de años pasados (di el año).
- **Contacto:** falta WhatsApp, formulario que no funciona, datos de contacto de la plantilla, correo con dominio vencido.
- **Diseño** (rediseño): lo que se ve, sin juicios: "la portada es un bloque de texto sin fotos de sus cabañas", "en el teléfono, el botón para reservar queda al final de la página", "el sitio usa una plantilla de demostración con textos genéricos".
- **Google:** solo si hay evidencia y dice algo de ese negocio: "en Google aparece con el nombre «Inicio»", "la portada le pide a Google que no la muestre", "no aparece al buscar «cabañas en Puerto Cisnes»" (si lo buscaste). Lo genérico (imágenes sin descripción, mapa del sitio, título h1) a lo más una vez y en palabras simples.

Bloques del servicio según `servicio_sugerido`:

- `mantencion`: "Ofrecemos mantenimiento web con respuesta inferior a 4 horas hábiles durante la temporada diciembre-marzo." Incluye actualizaciones, respaldos, certificado al día, monitoreo y cambios pequeños por WhatsApp. Enlace: `https://www.tallerzur.cl/#servicio-mantencion` (opcional; el principal es `#proyectos`).
- `desarrollo`: sitio nuevo, liviano, pensado primero para el celular y la señal del sur, con WhatsApp, mapa y formulario, y lo básico para aparecer en Google en su comuna. Si solo tienen Facebook/Instagram: "partimos desde cero: dominio, sitio y correo con el nombre del negocio".
- **Dominio y hosting** (siempre que el hallazgo sea un dominio vencido o por vencer, un sitio caído o "no tienen sitio"): súmalo a la frase "En TallerZur podemos ayudarles mediante…" ("…y la gestión de su dominio en NIC Chile y del hosting con un proveedor externo").
- `digitales`: reservas online, carta o catálogo fácil de actualizar, pagos online, correo con dominio propio.

Reglas:
- **Cada viñeta tiene evidencia** en `data/auditorias/<dominio>.json` (y la captura `data/capturas/<dominio>-celular.png` para lo del celular) o una URL concreta. Si no lo pudiste comprobar, no va.
- **Nunca ofensivo ni alarmista.** "Oportunidades de mejora", no "problemas graves". Reconoce lo que está bien.
- Lenguaje simple: ver la lista de palabras que no van (punto 7 de "Que cada correo sea distinto"); di lo que ve el cliente.
- No menciones precios ni plazos. Sí: la primera asesoría es gratuita y la cotización llega por escrito.
- 110–190 palabras desde el saludo hasta el número de WhatsApp (las URL no cuentan).
- URL completas (`https://…`): el correo se copia como texto plano.
- La línea de baja va siempre (no estaba en los modelos de Daniel, pero es obligatoria en correos comerciales).
- Variante de WhatsApp de 2–3 líneas, sobre todo si el prospecto solo publica teléfono, con el hallazgo más claro (el del celular, si existe). Termina con `https://www.tallerzur.cl`.

### Formato de `borradores/AAAA-MM-DD_empresa.md`

```markdown
---
id: Z-0001
empresa: Nombre Empresa SpA
para: contacto@empresa.cl
asunto: Una oportunidad de mejora para empresa.cl
---
## Correo
(cuerpo, con firma y línea de baja)

## WhatsApp
(2–3 líneas)

## Revisión del sitio
| Hallazgo | Evidencia | Revisado |
|---|---|---|
| Celular: no se adapta, se ve al 49 % | https://www.empresa.cl/ · captura `data/capturas/empresa.cl-celular.png` | 2026-12-07 |
| El pie de página dice © 2024 | https://www.empresa.cl/ | 2026-12-07 |

## Por qué esta oportunidad
- Señal: … ([fuente](https://…))
- Puntaje: sitio 25/35 · activo 15/20 · encaje 20/20 · cercanía 15/15 · contacto 10/10 = 85
- Preguntas para Daniel: …
```

La web reconoce exactamente esos títulos de sección.

## 5. Avisos

- Al terminar cada `/buscar`: `python3 scripts/prospectos.py resumen` y luego `bash scripts/notificar.sh`.
- Gmail (fase 2): solo tras `/aprobar`, y solo como **borrador**, si hay un conector de Gmail configurado. Si no lo hay, dilo y deja el texto listo para copiar (la web tiene botones para copiar y "Abrir en mi correo").

## 7. Reglas que no se rompen

- **Solo contacto digital** (correo, WhatsApp de la empresa, redes oficiales). Nunca proponer llamar ni ir en persona.
- **Nunca enviar** correos, WhatsApp ni formularios (tampoco "probar" el formulario de contacto del prospecto enviándolo). Nunca crear borradores en Gmail sin `/aprobar`.
- **Cada hallazgo con su URL de fuente** y fecha de revisión. Si no lo pudiste verificar, dilo.
- **No uses interpatagonia.com** (ni welcomechile.com, del mismo grupo): su robots.txt bloquea a ClaudeBot y otros rastreadores de IA. Los resultados de búsqueda que apunten ahí sirven solo para saber el nombre del negocio; el dato se verifica en otra fuente.
- **Revisa a mano lo que dice el script** antes de usarlo en un correo: en la primera tanda dio dos falsos positivos (una etiqueta `<font>` generada por un constructor de sitios y un `<link rel="profile">` contado como contenido inseguro; ambos ya corregidos). Si `auditar.py` dice "El dominio no resuelve y no aparece registrado", lo más probable es que el dominio lo adivinaste mal: no es un hallazgo.
- Respeta `robots.txt` (`auditar.py` lo revisa y se detiene si está bloqueado) y no hagas scraping masivo: búsquedas puntuales, solo la portada y sus enlaces directos, con pausas.
- Solo datos de contacto **corporativos publicados** (en su sitio, Google Maps de la empresa o redes oficiales). No inventes nombres de personas, cargos ni correos (nada de adivinar `contacto@empresa.cl` o `nombre.apellido@`). Nada de RUT de personas naturales.
- **No criticar de forma ofensiva** el sitio del prospecto ni a quien lo hizo.
- Una oportunidad es concreta: un **negocio activo** con un sitio que tiene problemas verificables (o sin sitio, solo redes). Un sitio caído de un negocio que cerró no es prospecto.
- **Organismos públicos:** su sitio descuidado es una señal, pero compran por Mercado Público. Si hay una **licitación o Compra Ágil abierta** de desarrollo o mantención web, **no se escribe al organismo**: se avisa a Daniel con la ficha oficial (`https://www.mercadopublico.cl/Procurement/Modules/RFB/DetailsAcquisition.aspx?idlicitacion=CODIGO`). Nunca agregadores (todolicitaciones.cl, licitados.cl, etc.).
- Antes de agregar, `python3 scripts/prospectos.py existe "Empresa" --dominio x.cl`. Los clientes actuales no reciben correo de prospección.
- Si algo es ambiguo o es una decisión de negocio (precios, a quién escribir, presentarse a una licitación), pregunta a Daniel.

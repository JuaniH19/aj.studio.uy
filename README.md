# A J Aesthetic Clinic

Sitio web de A J Aesthetic Clinic (@aj.studio.uy), centro estético de Andrea y Julieta en Uruguay.

El sitio (en `public/`) es estático, sin compilación. Las reservas online corren en un Cloudflare Worker (`src/worker.js`) con una base D1, así que **se publica como Worker** (no como Pages).

## Reservas online

- **Clientas:** `/reservar.html` (servicio → con quién → día y hora → datos → confirmar). Reciben un código y un link para ver, cambiar o cancelar el turno hasta 2 horas antes, más el turno para Google Calendar o `.ics`.
- **Panel para Andrea y Julieta:** `/panel/`. Agenda del día con avisos de turnos nuevos, cambiados o cancelados; cargar turnos tomados por WhatsApp; horarios de cada una; servicios (duración, precio opcional, quién lo hace); días libres.
- **Mientras no haya horarios y duraciones cargados en el panel**, la web sigue mandando todo a WhatsApp y `/reservar.html` muestra "Reservas online muy pronto". Apenas se cargan, aparecen solos los botones de reserva online.
- Reglas (en `src/dominio.js`): turnos cada 15 min, al menos 1 h de anticipación, hasta 60 días adelante, hora de Uruguay. Máximo 3 turnos futuros por celular. No puede haber dos turnos superpuestos para la misma profesional.

## Publicar en Cloudflare

El repo está conectado a Cloudflare (Workers → aj-studio-uy → Builds): cada push a `main` se publica solo.

- **Base de datos:** no hay que crearla a mano. En el primer deploy, wrangler crea la base D1 `aj-reservas` y la conecta (por eso `wrangler.jsonc` no lleva `database_id`). Las tablas, las dos profesionales y los servicios se crean solos la primera vez que la web consulta la API.
- **Usuarios del panel:** en la compu, `npm run usuario -- andrea "Andrea" "una-contraseña-larga" --sql`. Imprime dos líneas de SQL (sin la contraseña, solo su hash): pegarlas en Cloudflare → Storage & databases → D1 → aj-reservas → Console y ejecutar. Lo mismo para Julieta. Sirve también para cambiar una contraseña.
- **Avisos por correo (opcional)** con [Resend](https://resend.com): en el Worker → Settings → Variables and secrets, agregar el secreto `RESEND_API_KEY`, y en `wrangler.jsonc` → `vars` completar `REMITENTE` (por ej. `AJ Aesthetic Clinic <turnos@su-dominio>`) y `AVISO_EMAIL` (adonde llega el aviso de cada reserva). Sin esto todo funciona igual y los turnos se ven en el panel.

Desde la compu, con `npx wrangler login`, también se puede publicar con `npm run deploy` y crear usuarios con `--remote` en vez de `--sql`.

La web queda en `https://aj-studio-uy.<subdominio>.workers.dev` o en un dominio propio (Workers → Settings → Domains). La imagen para compartir, el `canonical`, los datos `ld+json` y el sitemap usan `https://aj-studio-uy.juanihermelo37.workers.dev`: si se pasa a un dominio propio, hay que cambiarlo en `index.html`, `privacidad.html`, `reservar.html`, `robots.txt` y `sitemap.xml`.

## Probar en la compu

```
npm run db:local
npm run usuario -- prueba "Prueba" "clave-de-prueba-123"
npm run dev        # http://127.0.0.1:8787
npm test           # pruebas de la lógica de horarios
```

## Qué se edita y dónde

- **Textos:** el español es el contenido de cada etiqueta; portugués e inglés van en `data-pt` y `data-en`. Se puede enlazar con `?lang=pt` o `?lang=en`.
- **WhatsApp:** los dos números están en `NEGOCIO.whatsapp`, al principio de `public/app.js`, y en el HTML (botones y pie). Los mensajes que se arman según el servicio están en `MENSAJE` y `SERVICIOS`.
- **Dirección, mapa, "Cómo llegar" y opiniones de Google:** completar `NEGOCIO` en `public/app.js`. Las secciones aparecen solas cuando tienen datos.
- **Servicios:** sección `#servicios` de `index.html`. Para sumar uno, copiar una tarjeta, poner su foto 4:5 en `public/img/` y agregar su nombre en `SERVICIOS` y en los chips de `#reservar`.
- **Horarios, duraciones y precios:** se cargan desde el panel (`/panel/`), no en el código.

## Origen de fotos y videos

Todo sale del Instagram @aj.studio.uy. Antes de publicar hace falta el OK de las dueñas, sobre todo para las fotos donde se ven caras de clientas.

| Archivo en `public/` | Publicación |
| --- | --- |
| `video/portada`, `img/portada.webp`, `img/g-salon`, `g-arcos`, `g-sillon`, `g-mesas`, `g-camilla`, `img/compartir.jpg` | reel de la inauguración (7/12/2026) |
| `img/inauguracion.webp` | reel de la inauguración: corte de cinta |
| `img/logo.*`, `favicon.png`, `img/icono.png` | logo, recortado del reel de presentación (3/12/2026) |
| `img/s-softgel` | "Softgel" (19/12/2026) |
| `img/s-kapping`, `img/g-kapping` | "Kapping con BuilderGel" (11/12/2026) |
| `img/s-semipermanente` | carrusel "Consejitos" (15/12/2026) |
| `img/s-lifting`, `img/g-lifting` | "Lifting de pestañas coreano" (19/12/2026): se ve la cara de una clienta |
| `img/g-via-lactea` | "Kapping vía láctea" (19/12/2026) |
| `img/g-invierno` | publicación del 18/12/2026 |
| `img/g-softgel-cafe` | "Softgel" (12/12/2026) |
| `img/g-navidad` | publicación del 15/12/2026 |

Las descripciones de los servicios son las del carrusel "Consejitos" y las de cada publicación. La historia sale de las publicaciones del 3, 4 y 7 de diciembre de 2026.

Hecho por [ZAJUX](https://www.zajux.com).

# A J Aesthetic Clinic

Sitio web de A J Aesthetic Clinic (@aj.studio.uy), centro estético de Andrea y Julieta en Uruguay.

Es un sitio estático, sin compilación. Todo lo que se publica está en `public/`.

## Publicar en Cloudflare

- **Pages (recomendado):** conectar el repo, sin comando de build, carpeta de salida `public`. Si el proyecto se llama `aj-studio-uy`, queda en `https://aj-studio-uy.pages.dev`.
- **Workers:** `wrangler.jsonc` ya apunta a `public/` (comando de deploy: `npx wrangler deploy`).

La imagen para compartir, el `canonical`, los datos `ld+json` y el sitemap usan `https://aj-studio-uy.pages.dev`. Si se publica en otro dominio, hay que cambiarlo en `index.html`, `privacidad.html`, `robots.txt` y `sitemap.xml`.

## Qué se edita y dónde

- **Textos:** el español es el contenido de cada etiqueta; portugués e inglés van en `data-pt` y `data-en`. Se puede enlazar con `?lang=pt` o `?lang=en`.
- **WhatsApp:** los dos números están en `NEGOCIO.whatsapp`, al principio de `public/app.js`, y en el HTML (botones y pie). Los mensajes que se arman según el servicio están en `MENSAJE` y `SERVICIOS`.
- **Dirección, mapa, "Cómo llegar" y opiniones de Google:** completar `NEGOCIO` en `public/app.js`. Las secciones aparecen solas cuando tienen datos.
- **Servicios:** sección `#servicios` de `index.html`. Para sumar uno, copiar una tarjeta, poner su foto 4:5 en `public/img/` y agregar su nombre en `SERVICIOS` y en los chips de `#reservar`.
- **Horario y precios:** no se publicaron porque no están confirmados.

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

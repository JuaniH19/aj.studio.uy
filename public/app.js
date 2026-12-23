/* A J Aesthetic Clinic · app.js */
(() => {
  'use strict';

  /* ---------- Datos del negocio ----------
     Completar cuando el negocio los confirme. Lo que queda vacío no se muestra. */
  const NEGOCIO = {
    whatsapp: ['59898041951', '59891507221'],   // 098 041 951 y 091 507 221 (del logo)
    direccion: '',        // ej.: 'Av. Ejemplo 1234, Montevideo'
    mapaEmbed: '',        // URL de Google Maps > Compartir > Insertar un mapa (solo el src del iframe)
    comoLlegar: '',       // URL de Google Maps del local (Compartir > Copiar vínculo)
    opinionesGoogle: '',  // URL de las reseñas en Google
    // Reseñas reales copiadas de Google, con permiso: { texto, autora, estrellas }
    resenas: []
  };

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const leer = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

  /* ---------- Idiomas ---------- */
  const IDIOMAS = ['es', 'pt', 'en'];
  const HTML_LANG = { es: 'es-UY', pt: 'pt-BR', en: 'en' };
  const TITULO = {
    es: 'A J Aesthetic Clinic · Uñas y pestañas · Uruguay',
    pt: 'A J Aesthetic Clinic · Unhas e cílios · Uruguai',
    en: 'A J Aesthetic Clinic · Nails & lashes · Uruguay'
  };
  const TITULO_PRIV = {
    es: 'Política de privacidad · A J Aesthetic Clinic',
    pt: 'Política de privacidade · A J Aesthetic Clinic',
    en: 'Privacy policy · A J Aesthetic Clinic'
  };
  const DESCRIPCION = {
    es: 'Centro estético de Andrea y Julieta. Soft gel, kapping, semipermanente y lifting de pestañas coreano. Reservá tu turno por WhatsApp.',
    pt: 'Espaço de estética de Andrea e Julieta. Soft gel, kapping, semipermanente e lifting de cílios coreano. Agende pelo WhatsApp.',
    en: 'Beauty studio by Andrea and Julieta. Soft gel, kapping, semi-permanent polish and Korean lash lift. Book on WhatsApp.'
  };
  const SERVICIOS = {
    softgel: { es: 'soft gel', pt: 'soft gel', en: 'soft gel' },
    kapping: { es: 'kapping', pt: 'kapping', en: 'kapping' },
    semipermanente: { es: 'semipermanente', pt: 'semipermanente', en: 'semi-permanent polish' },
    lifting: { es: 'lifting de pestañas', pt: 'lifting de cílios', en: 'lash lift' },
    cejas: { es: 'laminado o perfilado de cejas', pt: 'laminação ou design de sobrancelhas', en: 'brow lamination or shaping' }
  };
  // s: servicio elegido · '' = reserva sin servicio · 'consulta' = pregunta
  const MENSAJE = {
    es: s => s === 'consulta' ? '¡Hola! Quería hacerles una consulta.' : s ? `¡Hola! Quiero reservar un turno de ${s}. ¿Qué días tienen disponibles?` : '¡Hola! Quiero reservar un turno. ¿Qué días tienen disponibles?',
    pt: s => s === 'consulta' ? 'Olá! Gostaria de fazer uma pergunta.' : s ? `Olá! Quero agendar um horário de ${s}. Quais dias vocês têm disponíveis?` : 'Olá! Quero agendar um horário. Quais dias vocês têm disponíveis?',
    en: s => s === 'consulta' ? "Hi! I'd like to ask you something." : s ? `Hi! I'd like to book an appointment for ${s}. Which days do you have available?` : "Hi! I'd like to book an appointment. Which days do you have available?"
  };

  let lang = 'es';
  const esInicio = !!$('#inicio');
  const textos = $$('[data-pt]');
  textos.forEach(el => { el.dataset.es ??= el.textContent; });
  const alts = $$('[data-alt-pt]');
  alts.forEach(el => { el.dataset.altEs ??= el.alt; });
  const rotulos = $$('[data-label-pt]');
  rotulos.forEach(el => { el.dataset.labelEs ??= el.getAttribute('aria-label') || ''; });

  const cap = l => l[0].toUpperCase() + l.slice(1);
  const duracion = m => m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`;

  function idioma(l) {
    lang = IDIOMAS.includes(l) ? l : 'es';
    document.documentElement.lang = HTML_LANG[lang];
    textos.forEach(el => { el.textContent = el.dataset[lang]; });
    alts.forEach(el => { el.alt = el.dataset['alt' + cap(lang)]; });
    rotulos.forEach(el => { el.setAttribute('aria-label', el.dataset['label' + cap(lang)]); });
    $$('[data-bloque]').forEach(el => { el.hidden = el.dataset.bloque !== lang; });
    $$('[data-lang]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
    document.title = (esInicio ? TITULO : TITULO_PRIV)[lang];
    const d = $('meta[name="description"]');
    if (d && esInicio) d.content = DESCRIPCION[lang];
    actualizarWhatsApp();
    rotuloPausa();
  }

  $$('[data-lang]').forEach(b => b.addEventListener('click', () => {
    idioma(b.dataset.lang);
    guardar('aj-idioma', lang);
    const u = new URL(location.href);
    if (u.searchParams.has('lang')) { u.searchParams.delete('lang'); history.replaceState(null, '', u); }
  }));

  /* ---------- WhatsApp ---------- */
  let elegido = 'softgel';
  const waLink = (linea, servicio) => {
    const s = servicio === 'consulta' ? 'consulta' : SERVICIOS[servicio]?.[lang] || '';
    return `https://wa.me/${NEGOCIO.whatsapp[linea] || NEGOCIO.whatsapp[0]}?text=${encodeURIComponent(MENSAJE[lang](s))}`;
  };
  function actualizarWhatsApp() {
    $$('.js-wa').forEach(a => {
      const linea = Number(a.dataset.linea || 0);
      // Las tarjetas llevan su propio servicio; los botones de "Reservar" usan el elegido en los chips.
      const servicio = a.dataset.servicio || (a.closest('.lineas') ? elegido : '');
      a.href = waLink(linea, servicio);
    });
  }
  $$('#chips [role="radio"]').forEach(b => b.addEventListener('click', () => {
    elegido = b.dataset.servicio;
    $$('#chips [role="radio"]').forEach(x => x.setAttribute('aria-checked', String(x === b)));
    actualizarWhatsApp();
  }));
  // Flechas en el grupo de chips (radiogroup accesible)
  $('#chips')?.addEventListener('keydown', e => {
    const bs = $$('#chips [role="radio"]');
    const i = bs.indexOf(document.activeElement);
    if (i < 0) return;
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const n = bs[(i + d + bs.length) % bs.length];
    n.focus(); n.click();
  });
  // "Reservar" en una tarjeta también deja marcado ese servicio abajo
  $$('.tarjeta .js-wa').forEach(a => a.addEventListener('click', () => {
    const chip = $(`#chips [data-servicio="${a.dataset.servicio}"]`);
    chip?.click();
  }));

  /* ---------- Reservas online ----------
     El sistema de turnos abre cuando hay horarios y servicios con duración cargados en el panel.
     Mientras tanto (o si la API no responde) todo sigue yendo a WhatsApp. */
  let reservables = null;
  const urlReserva = s => '/reservar.html' + (reservables?.has(s) ? `?servicio=${encodeURIComponent(s)}` : '');
  function pasarAOnline(ids) {
    reservables = new Set(ids);
    $$('.js-online').forEach(el => { el.hidden = false; });
    $$('.js-solo-wa').forEach(el => { el.hidden = true; });
    $$('.lineas .boton').forEach(el => el.classList.add('boton-borde'));
    $$('.portada .js-wa.boton-claro').forEach(el => el.classList.replace('boton-claro', 'boton-vidrio'));
    // Tarjetas de servicios reservables y barra inferior: al asistente, en la misma pestaña
    $$('.tarjeta .js-wa, #barra-reserva').forEach(a => {
      if (a.dataset.servicio && !reservables.has(a.dataset.servicio)) return;
      a.classList.remove('js-wa');
      a.removeAttribute('target'); a.removeAttribute('rel');
      a.href = urlReserva(a.dataset.servicio);
    });
    pintarBotonOnline();
  }
  // El botón de la sección sigue al chip elegido; "Otra consulta" o un servicio sin turnos online va solo a WhatsApp
  function pintarBotonOnline() {
    const b = $('#reservar-online');
    if (!b || !reservables) return;
    const si = reservables.has(elegido);
    b.href = urlReserva(elegido);
    $$('.reservar-online, .o-wa').forEach(el => { el.hidden = !si; });
  }
  $$('#chips [role="radio"]').forEach(c => c.addEventListener('click', pintarBotonOnline));
  if (esInicio && 'fetch' in window) {
    fetch('/api/config', { headers: { accept: 'application/json' } })
      .then(r => (r.ok ? r.json() : null))
      .then(c => {
        const ids = (c?.servicios || []).map(s => s.id);
        // Si cambian un precio en el panel, las tarjetas lo muestran sin tocar el HTML
        (c?.servicios || []).forEach(s => {
          const p = $(`[data-precio="${s.id}"]`);
          if (p && s.precio != null) { p.textContent = '$' + Number(s.precio).toLocaleString('es-UY'); p.hidden = false; }
          const d = $(`[data-duracion="${s.id}"]`);
          if (d && s.duracion) d.textContent = duracion(s.duracion);
        });
        if (c?.abierto && ids.length) pasarAOnline(ids);
      })
      .catch(() => {});
  }

  /* ---------- Cabecera y barra de reserva ---------- */
  const cabecera = $('#cabecera');
  const barra = $('#barra-reserva');
  const portada = $('#inicio');
  const reservar = $('#reservar');
  if (cabecera) {
    const marcar = () => cabecera.classList.toggle('en-portada', esInicio && scrollY < 240);
    marcar();
    addEventListener('scroll', marcar, { passive: true });
  }
  if (barra && portada && reservar && 'IntersectionObserver' in window) {
    let pasoPortada = false, enReservar = false, enPie = false;
    const pintar = () => {
      const ver = pasoPortada && !enReservar && !enPie;
      barra.classList.toggle('visible', ver);
      barra.setAttribute('aria-hidden', String(!ver));
      barra.tabIndex = ver ? 0 : -1;
    };
    new IntersectionObserver(([e]) => { pasoPortada = !e.isIntersecting; pintar(); }, { threshold: .15 }).observe(portada);
    new IntersectionObserver(([e]) => { enReservar = e.isIntersecting; pintar(); }).observe(reservar);
    new IntersectionObserver(([e]) => { enPie = e.isIntersecting; pintar(); }).observe($('.pie'));
  }

  /* ---------- Video de portada ---------- */
  const video = $('#video-portada');
  const pausa = $('#pausa');
  let pausadoPorUsuario = false;
  function rotuloPausa() {
    if (!pausa) return;
    const p = pausa.getAttribute('aria-pressed') === 'true';
    const r = p ? { es: 'Reproducir video', pt: 'Reproduzir vídeo', en: 'Play video' }
                : { es: 'Pausar video', pt: 'Pausar vídeo', en: 'Pause video' };
    pausa.setAttribute('aria-label', r[lang]);
  }
  if (video) {
    const reducir = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ahorro = navigator.connection?.saveData;
    if (!reducir && !ahorro) {
      video.preload = 'auto';
      video.load();
      const intentar = () => video.play().then(() => { pausa.hidden = false; pausa.style.display = 'grid'; }).catch(() => {});
      intentar();
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(([e]) => {
          if (pausadoPorUsuario) return;
          e.isIntersecting ? intentar() : video.pause();
        }, { threshold: .1 }).observe(video);
      }
      pausa.addEventListener('click', () => {
        if (video.paused) { pausadoPorUsuario = false; video.play(); pausa.setAttribute('aria-pressed', 'false'); }
        else { pausadoPorUsuario = true; video.pause(); pausa.setAttribute('aria-pressed', 'true'); }
        rotuloPausa();
      });
    }
  }

  /* ---------- Galería ampliable ---------- */
  const visor = $('#visor');
  if (visor && typeof visor.showModal === 'function') {
    const fotos = $$('#galeria .g img');
    const img = $('#visor-img');
    let i = 0;
    const mostrar = n => { i = (n + fotos.length) % fotos.length; img.src = fotos[i].currentSrc || fotos[i].src; img.alt = fotos[i].alt; };
    fotos.forEach((f, n) => f.parentElement.addEventListener('click', () => { mostrar(n); visor.showModal(); }));
    $('#visor-cerrar').addEventListener('click', () => visor.close());
    $('#visor-ant').addEventListener('click', () => mostrar(i - 1));
    $('#visor-sig').addEventListener('click', () => mostrar(i + 1));
    visor.addEventListener('click', e => { if (e.target === visor) visor.close(); });
    visor.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft') mostrar(i - 1);
      if (e.key === 'ArrowRight') mostrar(i + 1);
    });
    let x0 = null;
    visor.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
    visor.addEventListener('touchend', e => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 50) mostrar(i + (dx < 0 ? 1 : -1));
      x0 = null;
    });
  } else {
    $$('#galeria .g').forEach(b => { b.tabIndex = -1; b.style.cursor = 'default'; });
  }

  /* ---------- Ubicación y opiniones (solo si hay datos) ---------- */
  if (esInicio) {
    if (NEGOCIO.direccion && (NEGOCIO.mapaEmbed || NEGOCIO.comoLlegar)) {
      $('#direccion').textContent = NEGOCIO.direccion;
      if (NEGOCIO.mapaEmbed) {
        const f = document.createElement('iframe');
        f.src = NEGOCIO.mapaEmbed; f.loading = 'lazy'; f.title = 'Mapa'; f.referrerPolicy = 'no-referrer-when-downgrade';
        $('#mapa').append(f);
      } else { $('#mapa').hidden = true; }
      const cl = $('#como-llegar');
      if (NEGOCIO.comoLlegar) cl.href = NEGOCIO.comoLlegar; else cl.hidden = true;
      $('#ubicacion').hidden = false;
    }
    if (NEGOCIO.resenas.length || NEGOCIO.opinionesGoogle) {
      const cont = $('#resenas');
      NEGOCIO.resenas.forEach(r => {
        const fig = document.createElement('figure');
        fig.className = 'resena';
        const est = document.createElement('div');
        est.className = 'estrellas'; est.textContent = '★'.repeat(r.estrellas || 5);
        est.setAttribute('aria-label', `${r.estrellas || 5} / 5`);
        const q = document.createElement('blockquote'); q.textContent = r.texto;
        const c = document.createElement('figcaption'); c.textContent = r.autora;
        fig.append(est, q, c); cont.append(fig);
      });
      const vg = $('#ver-google');
      if (NEGOCIO.opinionesGoogle) vg.href = NEGOCIO.opinionesGoogle; else vg.parentElement.hidden = true;
      $('#opiniones').hidden = false;
    }
  }

  /* ---------- Aparición suave ---------- */
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const els = $$('.nosotras-foto, .nosotras-texto, .encabezado, .tarjeta, .reservar-caja');
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('visto'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -8% 0px' });
    els.forEach(el => { el.classList.add('revelar'); io.observe(el); });
  }

  idioma(new URLSearchParams(location.search).get('lang') || leer('aj-idioma') || 'es');
})();

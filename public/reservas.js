/* A J Aesthetic Clinic · reservas online (reservar.html) y gestión del turno (turno.html) */
(() => {
  'use strict';

  const WHATSAPP = '59898041951';
  const TZ = 'America/Montevideo';
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const leer = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- Textos ---------- */
  const T = {
    es: {
      locale: 'es-UY', paso: (n, t) => `Paso ${n} de ${t}`, atras: 'Atrás', continuar: 'Continuar',
      p1: ['Elegí el', 'servicio'], p1b: 'Todos los turnos se confirman al instante.',
      p2: ['¿Con quién', 'te atendés?'], p2b: 'Elegí a una de las dos o la primera que tenga lugar.', cualquiera: 'Me da igual', cualquieraD: 'La primera con lugar en el horario que elijas',
      p3: ['Elegí', 'día y hora'], p3b: (s, d) => `${s} · ${d}. Solo te mostramos horarios donde el servicio entra completo.`,
      horaUy: 'Hora de Uruguay', manana: 'Mañana', tarde: 'Tarde', sinHoras: 'No quedan horarios este día. Probá con otro.', sinDias: 'No hay lugar en este mes. Probá el siguiente.',
      elegiDia: 'Elegí un día marcado en el calendario.', elegiHora: 'Elegí un horario',
      p4: ['Tus', 'datos'], p4b: 'Los usamos solo para tu turno.',
      nombre: 'Nombre y apellido', celular: 'Celular', celularAyuda: 'Por acá te escribimos si hace falta.', email: 'Email', opcional: '(opcional)', emailAyuda: 'Te mandamos la confirmación.', nota: 'Algo que debamos saber', notaPh: 'Ej.: es mi primera vez, quiero un diseño especial…',
      faltaNombre: 'Escribí tu nombre.', faltaCelular: 'Revisá el celular: por ejemplo 099 123 456.', faltaEmail: 'Revisá el email.',
      p5: ['Revisá y', 'confirmá'], p5b: 'Si está todo bien, confirmá la reserva.',
      servicio: 'Servicio', con: 'Con', cuando: 'Cuándo', duracion: 'Duración', precio: 'Precio', a: 'A nombre de',
      politica: 'Podés cancelar o cambiar el turno online hasta 2 horas antes.',
      confirmar: 'Confirmar reserva', confirmando: 'Confirmando…', verificando: 'Verificando disponibilidad…',
      listo: n => `¡Listo, ${n}!`, listoB: 'Tu turno quedó reservado.', codigo: 'Código',
      google: 'Agregar a Google Calendar', ics: 'Agregar al calendario (.ics)', gestionar: 'Ver, cambiar o cancelar', whatsapp: 'Escribinos por WhatsApp',
      guardarLink: 'Guardá esta página: desde acá podés cambiar o cancelar tu turno.', otra: 'Reservar otro turno',
      cerrado: ['Reservas online', 'muy pronto'], cerradoB: 'Mientras tanto, reservá tu turno por WhatsApp.',
      errorRed: 'No pudimos conectarnos. Revisá tu conexión y probá de nuevo.',
      ocupado: 'Ese horario se acaba de ocupar. Elegí otro, por favor.', min: 'min',
      // turno.html
      tu: ['Tu', 'turno'], estado: { confirmada: 'Confirmado', completada: 'Realizado', no_vino: 'No asistió', cancelada_clienta: 'Cancelado', cancelada_local: 'Cancelado por el local' },
      cancelar: 'Cancelar turno', reprogramar: 'Cambiar día u hora', seguroCancelar: '¿Seguro que querés cancelar este turno?', siCancelar: 'Sí, cancelar', no: 'No',
      cancelado: 'Tu turno fue cancelado.', reprogramado: 'Listo: cambiamos tu turno.', nuevoHorario: 'Elegí el nuevo horario', guardarCambio: 'Confirmar cambio',
      tardeGestion: 'Faltan menos de 2 horas: para cambios, escribinos por WhatsApp.', pasada: 'Este turno ya pasó.', noExiste: 'No encontramos este turno. Revisá el link o escribinos por WhatsApp.',
      reservarNuevo: 'Reservar un turno nuevo', estadoL: 'Estado'
    },
    pt: {
      locale: 'pt-BR', paso: (n, t) => `Passo ${n} de ${t}`, atras: 'Voltar', continuar: 'Continuar',
      p1: ['Escolha o', 'serviço'], p1b: 'Todos os horários são confirmados na hora.',
      p2: ['Com quem', 'você quer ser atendida?'], p2b: 'Escolha uma das duas ou a primeira que tiver horário.', cualquiera: 'Tanto faz', cualquieraD: 'A primeira com horário livre no momento que você escolher',
      p3: ['Escolha', 'dia e horário'], p3b: (s, d) => `${s} · ${d}. Mostramos só horários em que o serviço cabe inteiro.`,
      horaUy: 'Horário do Uruguai', manana: 'Manhã', tarde: 'Tarde', sinHoras: 'Não há mais horários neste dia. Tente outro.', sinDias: 'Não há horários neste mês. Tente o próximo.',
      elegiDia: 'Escolha um dia marcado no calendário.', elegiHora: 'Escolha um horário',
      p4: ['Seus', 'dados'], p4b: 'Usamos só para o seu agendamento.',
      nombre: 'Nome e sobrenome', celular: 'Celular', celularAyuda: 'Usamos para falar com você se precisar. Fora do Uruguai, inclua o +código do país.', email: 'E-mail', opcional: '(opcional)', emailAyuda: 'Enviamos a confirmação.', nota: 'Algo que devemos saber', notaPh: 'Ex.: é minha primeira vez, quero um design especial…',
      faltaNombre: 'Escreva seu nome.', faltaCelular: 'Confira o celular (fora do Uruguai, com +código do país).', faltaEmail: 'Confira o e-mail.',
      p5: ['Confira e', 'confirme'], p5b: 'Se estiver tudo certo, confirme o agendamento.',
      servicio: 'Serviço', con: 'Com', cuando: 'Quando', duracion: 'Duração', precio: 'Preço', a: 'Em nome de',
      politica: 'Você pode cancelar ou remarcar online até 2 horas antes.',
      confirmar: 'Confirmar agendamento', confirmando: 'Confirmando…', verificando: 'Verificando disponibilidade…',
      listo: n => `Pronto, ${n}!`, listoB: 'Seu horário está agendado.', codigo: 'Código',
      google: 'Adicionar ao Google Agenda', ics: 'Adicionar à agenda (.ics)', gestionar: 'Ver, alterar ou cancelar', whatsapp: 'Fale com a gente no WhatsApp',
      guardarLink: 'Guarde esta página: por aqui você pode alterar ou cancelar seu horário.', otra: 'Agendar outro horário',
      cerrado: ['Agendamento online', 'em breve'], cerradoB: 'Enquanto isso, agende pelo WhatsApp.',
      errorRed: 'Não conseguimos conectar. Verifique sua conexão e tente de novo.',
      ocupado: 'Esse horário acabou de ser ocupado. Escolha outro, por favor.', min: 'min',
      tu: ['Seu', 'horário'], estado: { confirmada: 'Confirmado', completada: 'Realizado', no_vino: 'Não compareceu', cancelada_clienta: 'Cancelado', cancelada_local: 'Cancelado pelo espaço' },
      cancelar: 'Cancelar horário', reprogramar: 'Alterar dia ou horário', seguroCancelar: 'Tem certeza de que quer cancelar este horário?', siCancelar: 'Sim, cancelar', no: 'Não',
      cancelado: 'Seu horário foi cancelado.', reprogramado: 'Pronto: alteramos seu horário.', nuevoHorario: 'Escolha o novo horário', guardarCambio: 'Confirmar alteração',
      tardeGestion: 'Faltam menos de 2 horas: para alterações, fale com a gente pelo WhatsApp.', pasada: 'Este horário já passou.', noExiste: 'Não encontramos este horário. Confira o link ou fale com a gente pelo WhatsApp.',
      reservarNuevo: 'Agendar um novo horário', estadoL: 'Status'
    },
    en: {
      locale: 'en-US', paso: (n, t) => `Step ${n} of ${t}`, atras: 'Back', continuar: 'Continue',
      p1: ['Choose a', 'service'], p1b: 'Every booking is confirmed instantly.',
      p2: ['Who would you', 'like to see?'], p2b: 'Pick one of them, or whoever is free first.', cualquiera: 'No preference', cualquieraD: 'Whoever is free at the time you choose',
      p3: ['Pick a', 'day and time'], p3b: (s, d) => `${s} · ${d}. We only show times when the whole service fits.`,
      horaUy: 'Uruguay time', manana: 'Morning', tarde: 'Afternoon', sinHoras: 'No times left on this day. Try another one.', sinDias: 'No availability this month. Try the next one.',
      elegiDia: 'Pick one of the highlighted days.', elegiHora: 'Pick a time',
      p4: ['Your', 'details'], p4b: 'We only use them for your appointment.',
      nombre: 'Full name', celular: 'Mobile', celularAyuda: 'We’ll message you here if needed. Outside Uruguay, include your +country code.', email: 'Email', opcional: '(optional)', emailAyuda: 'We’ll send you the confirmation.', nota: 'Anything we should know', notaPh: 'E.g. it’s my first time, I’d like a special design…',
      faltaNombre: 'Please enter your name.', faltaCelular: 'Check your mobile number (outside Uruguay, with +country code).', faltaEmail: 'Check your email.',
      p5: ['Review and', 'confirm'], p5b: 'If everything looks right, confirm your booking.',
      servicio: 'Service', con: 'With', cuando: 'When', duracion: 'Duration', precio: 'Price', a: 'Name',
      politica: 'You can cancel or reschedule online up to 2 hours before.',
      confirmar: 'Confirm booking', confirmando: 'Confirming…', verificando: 'Checking availability…',
      listo: n => `All set, ${n}!`, listoB: 'Your appointment is booked.', codigo: 'Code',
      google: 'Add to Google Calendar', ics: 'Add to calendar (.ics)', gestionar: 'View, change or cancel', whatsapp: 'Message us on WhatsApp',
      guardarLink: 'Save this page: you can change or cancel your appointment from here.', otra: 'Book another appointment',
      cerrado: ['Online booking', 'coming soon'], cerradoB: 'In the meantime, book on WhatsApp.',
      errorRed: 'We couldn’t connect. Check your connection and try again.',
      ocupado: 'That time was just taken. Please pick another one.', min: 'min',
      tu: ['Your', 'appointment'], estado: { confirmada: 'Confirmed', completada: 'Completed', no_vino: 'No-show', cancelada_clienta: 'Cancelled', cancelada_local: 'Cancelled by the studio' },
      cancelar: 'Cancel appointment', reprogramar: 'Change day or time', seguroCancelar: 'Are you sure you want to cancel this appointment?', siCancelar: 'Yes, cancel', no: 'No',
      cancelado: 'Your appointment was cancelled.', reprogramado: 'Done: your appointment was changed.', nuevoHorario: 'Pick the new time', guardarCambio: 'Confirm change',
      tardeGestion: 'It’s less than 2 hours away: for changes, message us on WhatsApp.', pasada: 'This appointment has already passed.', noExiste: 'We couldn’t find this appointment. Check the link or message us on WhatsApp.',
      reservarNuevo: 'Book a new appointment', estadoL: 'Status'
    }
  };

  // Nombre, descripción y foto de cada servicio (lo que no está acá usa el nombre cargado en el panel)
  const SERV = {
    softgel: { foto: 's-softgel', es: ['Soft gel', 'Si te gusta alargar tus uñas naturales.'], pt: ['Soft gel', 'Se você gosta de alongar suas unhas naturais.'], en: ['Soft gel', 'If you like to lengthen your natural nails.'] },
    kapping: { foto: 's-kapping', es: ['Kapping con BuilderGel', 'Para fortalecer, cuidar y mantener el largo de tus uñas.'], pt: ['Kapping com BuilderGel', 'Para fortalecer, cuidar e manter o comprimento das unhas.'], en: ['Kapping with BuilderGel', 'To strengthen, care for and keep the length of your nails.'] },
    semipermanente: { foto: 's-semipermanente', es: ['Semipermanente', 'Esmaltado duradero, para uñas resistentes.'], pt: ['Semipermanente', 'Esmaltação duradoura, para unhas resistentes.'], en: ['Semi-permanent', 'Long-lasting polish, for strong nails.'] },
    lifting: { foto: 's-lifting', es: ['Lifting de pestañas coreano', 'Olvidate del rímel, con la mirada siempre elevada.'], pt: ['Lifting de cílios coreano', 'Esqueça o rímel, com o olhar sempre elevado.'], en: ['Korean lash lift', 'Forget mascara, with lashes lifted all day.'] },
    cejas: { foto: null, es: ['Laminado y perfilado de cejas', ''], pt: ['Laminação e design de sobrancelhas', ''], en: ['Brow lamination and shaping', ''] }
  };

  let lang = 'es';
  const t = k => T[lang][k];
  const nombreServ = s => SERV[s.id]?.[lang]?.[0] || s.nombre;
  const descServ = s => SERV[s.id]?.[lang]?.[1] || '';

  const fmtDia = (fecha, largo = true) => new Intl.DateTimeFormat(t('locale'), { timeZone: 'UTC', weekday: largo ? 'long' : undefined, day: 'numeric', month: 'long' }).format(new Date(fecha + 'T12:00:00Z'));
  const fmtCuando = iso => new Intl.DateTimeFormat(t('locale'), { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
  const fmtMes = (y, m) => new Intl.DateTimeFormat(t('locale'), { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(new Date(Date.UTC(y, m, 15)));
  const fmtDur = m => m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' ' + t('min') : ''}` : `${m} ${t('min')}`;
  const fmtPrecio = p => p == null ? '' : new Intl.NumberFormat(t('locale'), { style: 'currency', currency: 'UYU', maximumFractionDigits: 0 }).format(p).replace('UYU', '$U');
  const waLink = txt => `https://wa.me/${WHATSAPP}${txt ? '?text=' + encodeURIComponent(txt) : ''}`;

  async function api(ruta, opciones = {}) {
    let r;
    try {
      r = await fetch(ruta, { ...opciones, headers: { 'content-type': 'application/json', ...(opciones.headers || {}) } });
    } catch {
      throw Object.assign(new Error(t('errorRed')), { codigo: 'red' });
    }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(d.error === 'ocupado' ? t('ocupado') : (d.mensaje || t('errorRed'))), { codigo: d.error, status: r.status });
    return d;
  }

  /* ---------- Idioma ---------- */
  const textos = $$('[data-pt]');
  textos.forEach(el => { el.dataset.es ??= el.textContent; });
  let alCambiarIdioma = () => {};
  function idioma(l) {
    lang = T[l] ? l : 'es';
    document.documentElement.lang = { es: 'es-UY', pt: 'pt-BR', en: 'en' }[lang];
    textos.forEach(el => { el.textContent = el.dataset[lang]; });
    $$('[data-lang]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
    document.title = `${document.body.dataset.pagina === 'turno' ? t('tu').join(' ') : { es: 'Reservá tu turno', pt: 'Agende seu horário', en: 'Book your appointment' }[lang]} · A J Aesthetic Clinic`;
    alCambiarIdioma();
  }
  $$('[data-lang]').forEach(b => b.addEventListener('click', () => { idioma(b.dataset.lang); guardar('aj-idioma', lang); }));

  /* ---------- Calendario (compartido) ---------- */
  function calendario(cont, { servicio, pro, token, alElegir, seleccion }) {
    const hoy = cfg.hoy;
    const ultimo = sumar(hoy, cfg.diasAdelante);
    let [y, m] = (seleccion?.fecha || hoy).split('-').map(Number); m -= 1;
    let dias = new Set();
    let fecha = seleccion?.fecha || null;
    let hora = seleccion || null;

    cont.innerHTML = `<div class="calendario"><div class="cal-cab"><button type="button" class="ant" aria-label="‹">‹</button><strong aria-live="polite"></strong><button type="button" class="sig" aria-label="›">›</button></div><div class="cal-grilla" role="grid"></div></div><div class="horarios-dia" aria-live="polite"></div>`;
    const grilla = $('.cal-grilla', cont);
    const zona = $('.horarios-dia', cont);

    async function pintarMes(cargar = true) {
      const primero = `${y}-${String(m + 1).padStart(2, '0')}-01`;
      const finMes = new Date(Date.UTC(y, m + 1, 0, 12)).toISOString().slice(0, 10);
      $('.cal-cab strong', cont).textContent = fmtMes(y, m);
      $('.ant', cont).disabled = primero <= hoy.slice(0, 8) + '01';
      $('.sig', cont).disabled = finMes >= ultimo;
      if (cargar) {
        grilla.innerHTML = '';
        zona.innerHTML = `<p class="cargando">${esc(t('verificando'))}</p>`;
        try {
          const q = new URLSearchParams({ servicio, pro, desde: primero < hoy ? hoy : primero, hasta: finMes });
          if (token) q.set('t', token);
          dias = new Set((await api('/api/dias?' + q)).dias);
        } catch (e) { zona.innerHTML = `<p class="aviso-caja error">${esc(e.message)}</p>`; return; }
      }
      const nombres = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(t('locale'), { weekday: 'narrow', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, 1 + i))));
      let html = nombres.map(n => `<span class="dn" aria-hidden="true">${esc(n)}</span>`).join('');
      const desfase = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7;
      html += '<span></span>'.repeat(desfase);
      for (let f = primero; f <= finMes; f = sumar(f, 1)) {
        const libre = dias.has(f);
        const cls = [libre && 'libre', f === fecha && 'elegido', f === hoy && 'hoy'].filter(Boolean).join(' ');
        html += `<button type="button" class="${cls}" data-f="${f}" ${libre ? '' : 'disabled'} aria-label="${esc(fmtDia(f))}">${Number(f.slice(8))}</button>`;
      }
      grilla.innerHTML = html;
      if (!fecha || !fecha.startsWith(primero.slice(0, 7))) {
        const primeroLibre = [...dias].sort()[0];
        if (primeroLibre) elegirDia(primeroLibre);
        else zona.innerHTML = `<p class="vacio">${esc(t('sinDias'))}</p>`;
      } else elegirDia(fecha, true);
    }

    async function elegirDia(f, mantenerHora = false) {
      fecha = f;
      if (!mantenerHora) { hora = null; alElegir(null); }
      $$('button[data-f]', grilla).forEach(b => b.classList.toggle('elegido', b.dataset.f === f));
      zona.innerHTML = `<div class="dia-elegido"><h2>${esc(fmtDia(f))}</h2><small>${esc(t('horaUy'))}</small></div><p class="cargando">${esc(t('verificando'))}</p>`;
      try {
        const q = new URLSearchParams({ servicio, pro, fecha: f });
        if (token) q.set('t', token);
        const { horarios } = await api('/api/horarios?' + q);
        if (fecha !== f) return;
        if (!horarios.length) { $('.cargando', zona).outerHTML = `<p class="vacio">${esc(t('sinHoras'))}</p>`; return; }
        const grupos = [[t('manana'), horarios.filter(h => h.hora < '13:00')], [t('tarde'), horarios.filter(h => h.hora >= '13:00')]].filter(g => g[1].length);
        $('.cargando', zona).outerHTML = grupos.map(([n, hs]) => `<div class="franja"><p>${esc(n)}</p><div class="horas">${hs.map(h =>
          `<button type="button" data-inicio="${h.inicio}" data-hora="${h.hora}" aria-pressed="${hora?.inicio === h.inicio}">${h.hora}</button>`).join('')}</div></div>`).join('');
      } catch (e) { zona.innerHTML += `<p class="aviso-caja error">${esc(e.message)}</p>`; }
    }

    grilla.addEventListener('click', e => { const b = e.target.closest('button.libre'); if (b) elegirDia(b.dataset.f); });
    zona.addEventListener('click', e => {
      const b = e.target.closest('.horas button'); if (!b) return;
      $$('.horas button', zona).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      hora = { fecha, inicio: b.dataset.inicio, hora: b.dataset.hora };
      alElegir(hora);
    });
    $('.ant', cont).addEventListener('click', () => { m -= 1; if (m < 0) { m = 11; y -= 1; } fecha = null; pintarMes(); });
    $('.sig', cont).addEventListener('click', () => { m += 1; if (m > 11) { m = 0; y += 1; } fecha = null; pintarMes(); });
    pintarMes();
  }

  function sumar(fecha, n) {
    const [y, m, d] = fecha.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d + n, 12)).toISOString().slice(0, 10);
  }

  function resumenHtml(r, extra = []) {
    const filas = [
      [t('servicio'), r.servicioNombre],
      [t('con'), r.profesional],
      [t('cuando'), fmtCuando(r.inicio), 'grande'],
      [t('duracion'), fmtDur(r.duracion)],
      ...(r.precio != null ? [[t('precio'), fmtPrecio(r.precio)]] : []),
      ...extra
    ];
    return `<div class="resumen"><dl>${filas.map(([k, v, c]) => `<dt>${esc(k)}</dt><dd class="${c || ''}">${esc(v)}</dd>`).join('')}</dl></div>`;
  }

  /* ---------- Asistente de reserva ---------- */
  let cfg = null;
  const raiz = $('#app');

  async function iniciarReserva() {
    const estado = { paso: 1, servicio: null, pro: null, hora: null, datos: { nombre: '', celular: '', email: '', nota: '' }, reserva: null, error: '' };
    const params = new URLSearchParams(location.search);
    const pasos = () => (estado.servicio && estado.servicio.profesionales.length === 1) ? [1, 3, 4, 5] : [1, 2, 3, 4, 5];
    const proNombre = id => id === 'cualquiera' ? t('cualquiera') : (cfg.profesionales.find(p => p.id === id)?.nombre || id);

    function marco(contenido) {
      const lista = pasos();
      const i = lista.indexOf(estado.paso);
      raiz.innerHTML = `
        <div class="barra-pasos"><button type="button" class="atras" ${i > 0 ? '' : 'hidden'}>← <span>${esc(t('atras'))}</span></button><span class="cuenta">${esc(t('paso')(i + 1, lista.length))}</span></div>
        <ol class="progreso" style="grid-template-columns:repeat(${lista.length},1fr)" aria-hidden="true">${lista.map((_, j) => `<li class="${j < i ? 'hecho' : j === i ? 'actual' : ''}"></li>`).join('')}</ol>
        <section class="paso">${contenido}</section>`;
      $('.atras', raiz).addEventListener('click', () => { estado.error = ''; estado.paso = lista[i - 1]; pintar(); });
      const h = $('h1', raiz); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
      scrollTo({ top: 0, behavior: 'instant' });
    }

    const titulo = par => `<h1>${esc(par[0])} <em>${esc(par[1])}</em></h1>`;
    const errorHtml = () => estado.error ? `<p class="aviso-caja error" role="alert">${esc(estado.error)}</p>` : '';

    function pintar() {
      if (estado.reserva) return pintarExito();
      ({ 1: paso1, 2: paso2, 3: paso3, 4: paso4, 5: paso5 })[estado.paso]();
    }

    function paso1() {
      marco(`${titulo(t('p1'))}<p class="bajada">${esc(t('p1b'))}</p>
        <ul class="opciones">${cfg.servicios.map(s => {
          const foto = SERV[s.id]?.foto;
          const meta = `<span class="meta"><b>${esc(fmtDur(s.duracion))}</b>${s.precio != null ? esc(fmtPrecio(s.precio)) : ''}</span>`;
          return `<li><button type="button" class="opcion ${foto ? '' : 'sin-foto'}" data-id="${esc(s.id)}" aria-pressed="${estado.servicio?.id === s.id}">
            ${foto ? `<span class="mini"><img src="/img/${foto}.webp" alt="" width="72" height="86"></span>` : ''}
            <span><span class="t">${esc(nombreServ(s))}</span>${descServ(s) ? `<span class="d">${esc(descServ(s))}</span>` : ''}</span>${meta}</button></li>`;
        }).join('')}</ul>`);
      $$('.opcion', raiz).forEach(b => b.addEventListener('click', () => {
        const s = cfg.servicios.find(x => x.id === b.dataset.id);
        if (estado.servicio?.id !== s.id) { estado.hora = null; }
        estado.servicio = s;
        if (s.profesionales.length === 1) { estado.pro = s.profesionales[0]; estado.paso = 3; }
        else { if (estado.pro && estado.pro !== 'cualquiera' && !s.profesionales.includes(estado.pro)) estado.pro = null; estado.paso = 2; }
        pintar();
      }));
    }

    // Fotos de cada profesional (si no hay, se muestra la inicial)
    const FOTOS_PRO = { andrea: '/img/pro-andrea.webp', julieta: '/img/pro-julieta.webp' };

    function paso2() {
      const pros = estado.servicio.profesionales.map(id => cfg.profesionales.find(p => p.id === id)).filter(Boolean);
      const op = (id, n, d, inicial) => `<li><button type="button" class="opcion" data-id="${id}" aria-pressed="${estado.pro === id}">
        <span class="mini" aria-hidden="true">${FOTOS_PRO[id] ? `<img src="${FOTOS_PRO[id]}" alt="" width="240" height="288">` : esc(inicial)}</span><span><span class="t">${esc(n)}</span>${d ? `<span class="d">${esc(d)}</span>` : ''}</span><span class="meta">→</span></button></li>`;
      marco(`${titulo(t('p2'))}<p class="bajada">${esc(t('p2b'))}</p>
        <ul class="opciones">${pros.map(p => op(p.id, p.nombre, '', p.nombre[0])).join('')}${op('cualquiera', t('cualquiera'), t('cualquieraD'), '✦')}</ul>`);
      $$('.opcion', raiz).forEach(b => b.addEventListener('click', () => {
        if (estado.pro !== b.dataset.id) estado.hora = null;
        estado.pro = b.dataset.id; estado.paso = 3; pintar();
      }));
    }

    function paso3() {
      marco(`${titulo(t('p3'))}<p class="bajada">${esc(t('p3b')(nombreServ(estado.servicio), fmtDur(estado.servicio.duracion)))}</p>${errorHtml()}
        <div id="cal"></div>
        <div class="pie-paso"><button type="button" class="boton" id="seguir" ${estado.hora ? '' : 'disabled'}>${esc(estado.hora ? t('continuar') : t('elegiHora'))}</button></div>`);
      const seguir = $('#seguir', raiz);
      calendario($('#cal', raiz), {
        servicio: estado.servicio.id, pro: estado.pro, seleccion: estado.hora,
        alElegir: h => { estado.hora = h; seguir.disabled = !h; seguir.textContent = h ? t('continuar') : t('elegiHora'); }
      });
      seguir.addEventListener('click', () => { estado.error = ''; estado.paso = 4; pintar(); });
    }

    function paso4() {
      const d = estado.datos;
      marco(`${titulo(t('p4'))}<p class="bajada">${esc(t('p4b'))}</p>
        <form id="datos" novalidate>
          <div class="campos dos">
            <div class="campo ancho"><label for="f-nombre">${esc(t('nombre'))}</label><input id="f-nombre" name="nombre" autocomplete="name" required maxlength="80" value="${esc(d.nombre)}"></div>
            <div class="campo"><label for="f-celular">${esc(t('celular'))}</label><input id="f-celular" name="celular" type="tel" inputmode="tel" autocomplete="tel" required maxlength="20" placeholder="099 123 456" value="${esc(d.celular)}"><p class="ayuda">${esc(t('celularAyuda'))}</p></div>
            <div class="campo"><label for="f-email">${esc(t('email'))} <small>${esc(t('opcional'))}</small></label><input id="f-email" name="email" type="email" autocomplete="email" maxlength="120" value="${esc(d.email)}"><p class="ayuda">${esc(t('emailAyuda'))}</p></div>
            <div class="campo ancho"><label for="f-nota">${esc(t('nota'))} <small>${esc(t('opcional'))}</small></label><textarea id="f-nota" name="nota" maxlength="300" placeholder="${esc(t('notaPh'))}">${esc(d.nota)}</textarea></div>
            <div class="trampa" aria-hidden="true"><label>Web <input name="web" tabindex="-1" autocomplete="off"></label></div>
          </div>
          <div class="pie-paso"><button type="submit" class="boton">${esc(t('continuar'))}</button></div>
        </form>`);
      $('#datos', raiz).addEventListener('submit', e => {
        e.preventDefault();
        const f = e.target;
        $$('.campo', f).forEach(c => { c.classList.remove('mal'); $('.err', c)?.remove(); });
        const marcar = (nombre, msg) => { const c = f[nombre].closest('.campo'); c.classList.add('mal'); c.insertAdjacentHTML('beforeend', `<p class="err">${esc(msg)}</p>`); return f[nombre]; };
        const errores = [];
        const nombre = f.nombre.value.trim(), celular = f.celular.value.trim(), email = f.email.value.trim();
        if (nombre.length < 2) errores.push(marcar('nombre', t('faltaNombre')));
        const dig = celular.replace(/\D/g, '');
        if (!(/^(598)?0?9\d{7}$/.test(dig) || (celular.startsWith('+') && dig.length >= 8 && dig.length <= 15))) errores.push(marcar('celular', t('faltaCelular')));
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errores.push(marcar('email', t('faltaEmail')));
        if (errores.length) { errores[0].focus(); return; }
        estado.datos = { nombre, celular, email, nota: f.nota.value.trim(), web: f.web.value };
        estado.paso = 5; pintar();
      });
    }

    function paso5() {
      const s = estado.servicio;
      const r = { servicioNombre: nombreServ(s), profesional: proNombre(estado.pro), inicio: estado.hora.inicio, duracion: s.duracion, precio: s.precio };
      marco(`${titulo(t('p5'))}<p class="bajada">${esc(t('p5b'))}</p>${errorHtml()}
        ${resumenHtml(r, [[t('a'), estado.datos.nombre], [t('celular'), estado.datos.celular]])}
        <p class="politica">${esc(t('politica'))}</p>
        <div class="pie-paso"><button type="button" class="boton" id="confirmar">${esc(t('confirmar'))}</button></div>`);
      const b = $('#confirmar', raiz);
      b.addEventListener('click', async () => {
        b.disabled = true; b.textContent = t('confirmando');
        try {
          const { reserva } = await api('/api/reservas', {
            method: 'POST',
            body: JSON.stringify({ servicio: s.id, pro: estado.pro, inicio: estado.hora.inicio, ...estado.datos, idioma: lang })
          });
          estado.reserva = reserva;
          guardar('aj-ultimo-turno', reserva.token);
          history.replaceState(null, '', '/reservar.html');
          pintar();
        } catch (e) {
          estado.error = e.message;
          if (e.codigo === 'ocupado') { estado.hora = null; estado.paso = 3; }
          pintar();
        }
      });
    }

    function pintarExito() {
      const r = estado.reserva;
      const s = cfg.servicios.find(x => x.id === r.servicio_id) || { id: r.servicio_id, nombre: r.servicio };
      raiz.innerHTML = `<section class="paso exito">
        <div class="sello" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7"/></svg></div>
        <h1>${esc(t('listo')(r.nombre.split(' ')[0]))}</h1>
        <p class="bajada">${esc(t('listoB'))}</p>
        <span class="codigo">${esc(t('codigo'))} ${esc(r.codigo)}</span>
        ${resumenHtml({ servicioNombre: nombreServ(s), profesional: r.profesional, inicio: r.inicio, duracion: r.duracion, precio: s.precio })}
        <div class="acciones-exito">
          <a class="boton principal" href="/turno.html?t=${encodeURIComponent(r.token)}">${esc(t('gestionar'))}</a>
          <a class="boton boton-borde" href="${googleUrl(r, nombreServ(s))}" target="_blank" rel="noopener">${esc(t('google'))}</a>
          <a class="boton boton-borde" href="/api/turno/${encodeURIComponent(r.token)}/ics">${esc(t('ics'))}</a>
        </div>
        <p class="guardar-link">${esc(t('guardarLink'))}</p>
        <p><a class="enlace" href="/reservar.html">${esc(t('otra'))}</a></p>
      </section>`;
      const h = $('h1', raiz); h.tabIndex = -1; h.focus({ preventScroll: true });
      scrollTo({ top: 0, behavior: 'instant' });
    }

    function pintarCerrado() {
      raiz.innerHTML = `<section class="paso exito">
        <div class="sello" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 7v5l3 2"/><circle cx="12" cy="12" r="8"/></svg></div>
        ${titulo(t('cerrado'))}<p class="bajada">${esc(t('cerradoB'))}</p>
        <div class="acciones-exito"><a class="boton principal" href="${waLink({ es: '¡Hola! Quiero reservar un turno.', pt: 'Olá! Quero agendar um horário.', en: "Hi! I'd like to book an appointment." }[lang])}" target="_blank" rel="noopener">${esc(t('whatsapp'))}</a></div>
      </section>`;
    }

    alCambiarIdioma = () => { if (cfg) (cfg.abierto ? pintar : pintarCerrado)(); };

    raiz.innerHTML = `<div class="esqueleto" role="status"><span class="solo-lector">${esc(t('verificando'))}</span>${'<i></i>'.repeat(4)}</div>`;
    try { cfg = await api('/api/config'); }
    catch (e) { raiz.innerHTML = `<p class="aviso-caja error">${esc(e.message)}</p>`; return; }
    if (!cfg.abierto) return pintarCerrado();
    const pre = cfg.servicios.find(s => s.id === params.get('servicio'));
    if (pre) {
      estado.servicio = pre;
      if (pre.profesionales.length === 1) { estado.pro = pre.profesionales[0]; estado.paso = 3; } else estado.paso = 2;
    }
    pintar();
  }

  function googleUrl(r, servicioNombre) {
    const f = iso => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const p = new URLSearchParams({
      action: 'TEMPLATE', text: `${servicioNombre} · A J Aesthetic Clinic`, dates: `${f(r.inicio)}/${f(r.fin)}`,
      details: `${t('codigo')}: ${r.codigo}\n${t('con')} ${r.profesional}\n${location.origin}/turno.html?t=${r.token}`, ctz: TZ
    });
    return 'https://calendar.google.com/calendar/render?' + p;
  }

  /* ---------- Gestión del turno ---------- */
  async function iniciarTurno() {
    const token = new URLSearchParams(location.search).get('t') || '';
    let r = null, modo = 'ver', aviso = '', error = '', nueva = null;

    async function cargar() {
      raiz.innerHTML = `<p class="cargando">${esc(t('verificando'))}</p>`;
      try {
        [cfg, { reserva: r }] = await Promise.all([api('/api/config'), api('/api/turno/' + encodeURIComponent(token))]);
        pintar();
      } catch (e) {
        raiz.innerHTML = `<section class="paso">${'<h1>' + esc(t('tu')[0]) + ' <em>' + esc(t('tu')[1]) + '</em></h1>'}<p class="aviso-caja error">${esc(e.status === 404 ? t('noExiste') : e.message)}</p>
          <p><a class="boton" href="${waLink()}" target="_blank" rel="noopener">${esc(t('whatsapp'))}</a></p></section>`;
      }
    }

    function pintar() {
      const s = cfg.servicios.find(x => x.id === r.servicio_id) || { id: r.servicio_id, nombre: r.servicio };
      const cancelada = r.estado.startsWith('cancelada');
      const datos = { servicioNombre: nombreServ(s), profesional: r.profesional, inicio: r.inicio, duracion: r.duracion, precio: s.precio };
      const extra = [[t('codigo'), r.codigo], [t('estadoL'), t('estado')[r.estado] || r.estado]];
      let cuerpo = '';
      if (modo === 'reprogramar') {
        cuerpo = `<h2 style="font-size:1.7rem;margin:2rem 0 1rem">${esc(t('nuevoHorario'))}</h2>${error ? `<p class="aviso-caja error" role="alert">${esc(error)}</p>` : ''}
          <div id="cal"></div><div class="pie-paso"><button type="button" class="boton boton-borde" id="volver">${esc(t('no'))}</button><button type="button" class="boton" id="guardar" disabled>${esc(t('elegiHora'))}</button></div>`;
      } else if (modo === 'cancelar') {
        cuerpo = `<p class="aviso-caja" role="alert">${esc(t('seguroCancelar'))}</p><div class="pie-paso"><button type="button" class="boton boton-borde" id="volver">${esc(t('no'))}</button><button type="button" class="boton" id="si">${esc(t('siCancelar'))}</button></div>`;
      } else if (r.gestion === 'ok') {
        cuerpo = `<p class="politica">${esc(t('politica'))}</p>
          <div class="acciones-exito">
            <a class="boton boton-borde" href="${googleUrl(r, nombreServ(s))}" target="_blank" rel="noopener">${esc(t('google'))}</a>
            <a class="boton boton-borde" href="/api/turno/${encodeURIComponent(token)}/ics">${esc(t('ics'))}</a>
            <button type="button" class="boton" id="reprog">${esc(t('reprogramar'))}</button>
            <button type="button" class="boton boton-borde" id="cancelar">${esc(t('cancelar'))}</button>
          </div>`;
      } else {
        const msg = r.gestion === 'tarde' ? t('tardeGestion') : r.gestion === 'pasada' ? t('pasada') : '';
        cuerpo = `${msg ? `<p class="aviso-caja">${esc(msg)}</p>` : ''}<div class="acciones-exito">
          ${cancelada || r.gestion === 'pasada' ? `<a class="boton principal" href="/reservar.html">${esc(t('reservarNuevo'))}</a>` : ''}
          <a class="boton boton-borde ${cancelada || r.gestion === 'pasada' ? '' : 'principal'}" href="${waLink(`${t('codigo')} ${r.codigo}`)}" target="_blank" rel="noopener">${esc(t('whatsapp'))}</a></div>`;
      }
      raiz.innerHTML = `<section class="paso">
        <h1>${esc(t('tu')[0])} <em>${esc(t('tu')[1])}</em></h1>
        ${aviso ? `<p class="aviso-caja" role="status">${esc(aviso)}</p>` : ''}
        <div class="${cancelada ? 'tachado' : ''}">${resumenHtml(datos, extra)}</div>${cuerpo}</section>`;

      $('#reprog', raiz)?.addEventListener('click', () => { modo = 'reprogramar'; aviso = ''; error = ''; pintar(); });
      $('#cancelar', raiz)?.addEventListener('click', () => { modo = 'cancelar'; aviso = ''; pintar(); });
      $('#volver', raiz)?.addEventListener('click', () => { modo = 'ver'; error = ''; pintar(); });
      $('#si', raiz)?.addEventListener('click', async e => {
        e.target.disabled = true;
        try { ({ reserva: r } = await api(`/api/turno/${encodeURIComponent(token)}/cancelar`, { method: 'POST', body: '{}' })); aviso = t('cancelado'); }
        catch (err) { aviso = err.message; }
        modo = 'ver'; pintar();
      });
      if (modo === 'reprogramar') {
        const g = $('#guardar', raiz);
        calendario($('#cal', raiz), {
          servicio: r.servicio_id, pro: r.profesional_id, token,
          alElegir: h => { nueva = h; g.disabled = !h; g.textContent = h ? t('guardarCambio') : t('elegiHora'); }
        });
        g.addEventListener('click', async () => {
          g.disabled = true; g.textContent = t('confirmando');
          try {
            ({ reserva: r } = await api(`/api/turno/${encodeURIComponent(token)}/reprogramar`, { method: 'POST', body: JSON.stringify({ inicio: nueva.inicio }) }));
            aviso = t('reprogramado'); modo = 'ver'; error = '';
          } catch (err) { error = err.message; }
          pintar();
        });
      }
      scrollTo({ top: 0, behavior: 'instant' });
    }

    alCambiarIdioma = () => { if (r) pintar(); };
    await cargar();
  }

  idioma(new URLSearchParams(location.search).get('lang') || leer('aj-idioma') || 'es');
  if (document.body.dataset.pagina === 'turno') iniciarTurno(); else iniciarReserva();
})();

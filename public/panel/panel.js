/* A J Aesthetic Clinic · panel de turnos */
(() => {
  'use strict';
  const TZ = 'America/Montevideo';
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const ESTADO = { confirmada: ['Confirmado', ''], completada: ['Realizado', 'ok'], no_vino: ['No vino', 'mal'], cancelada_clienta: ['Canceló la clienta', 'mal'], cancelada_local: ['Cancelado por ustedes', 'mal'] };

  async function api(ruta, opciones = {}) {
    const r = await fetch(ruta, { ...opciones, headers: { 'content-type': 'application/json' }, credentials: 'same-origin' });
    const d = await r.json().catch(() => ({}));
    if (r.status === 401 && !ruta.endsWith('/entrar')) { mostrarIngreso(); throw new Error(d.mensaje || 'Iniciá sesión.'); }
    if (!r.ok) throw new Error(d.mensaje || 'Algo falló. Probá de nuevo.');
    return d;
  }

  const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
  const sumar = (f, n) => { const [y, m, d] = f.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n, 12)).toISOString().slice(0, 10); };
  const hora = iso => new Intl.DateTimeFormat('es-UY', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
  const fechaLarga = f => new Intl.DateTimeFormat('es-UY', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(f + 'T12:00:00Z'));
  const cuando = iso => new Intl.DateTimeFormat('es-UY', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
  const fechaDe = iso => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(iso));
  const aHhmm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const aMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const celLindo = c => { if (!c || c === '-') return ''; let d = c.replace(/^598/, ''); return d.length === 8 ? '0' + d.replace(/(\d{2})(\d{3})(\d{3})/, '$1 $2 $3') : '+' + c; };

  let ajustes = null, dia = hoy(), filtro = 'todas', datos = null, temporizador = null;

  /* ---------- sesión ---------- */
  function mostrarIngreso() {
    $('#app').hidden = true; $('#salir').hidden = true; $('#quien').textContent = '';
    $('#ingreso').hidden = false;
    clearInterval(temporizador);
  }
  async function mostrarApp(yo) {
    $('#ingreso').hidden = true; $('#app').hidden = false; $('#salir').hidden = false;
    $('#quien').textContent = yo.nombre;
    ajustes = await api('/api/panel/ajustes');
    armarFiltros();
    await cargarAgenda();
    clearInterval(temporizador);
    temporizador = setInterval(() => { if (!document.hidden) cargarAgenda(true); }, 60000);
  }
  $('#form-ingreso').addEventListener('submit', async e => {
    e.preventDefault();
    const err = $('#ingreso-error'); err.hidden = true;
    const b = $('button', e.target); b.disabled = true;
    try {
      const yo = await api('/api/panel/entrar', { method: 'POST', body: JSON.stringify({ usuario: e.target.usuario.value, clave: e.target.clave.value }) });
      e.target.clave.value = '';
      await mostrarApp(yo);
    } catch (x) { err.textContent = x.message; err.hidden = false; }
    b.disabled = false;
  });
  $('#salir').addEventListener('click', async () => { await api('/api/panel/salir', { method: 'POST', body: '{}' }).catch(() => {}); mostrarIngreso(); });

  /* ---------- pestañas ---------- */
  $$('[data-tab]').forEach(b => b.addEventListener('click', () => {
    $$('[data-tab]').forEach(x => x.setAttribute('aria-selected', String(x === b)));
    $$('[data-panel]').forEach(p => { p.hidden = p.dataset.panel !== b.dataset.tab; });
    ({ agenda: cargarAgenda, cargar: armarCargar, horarios: armarHorarios, servicios: armarServicios, bloqueos: armarBloqueos })[b.dataset.tab]();
  }));

  const pros = () => ajustes.profesionales;
  const proNombre = id => pros().find(p => p.id === id)?.nombre || id;

  function botonesPro(cont, actual, alElegir, conTodas = true) {
    const lista = [...(conTodas ? [{ id: 'todas', nombre: 'Todas' }] : []), ...pros()];
    cont.innerHTML = lista.map(p => `<button type="button" data-id="${p.id}" aria-pressed="${p.id === actual}">${esc(p.nombre)}</button>`).join('');
    $$('button', cont).forEach(b => b.addEventListener('click', () => {
      $$('button', cont).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      alElegir(b.dataset.id);
    }));
  }
  function armarFiltros() { botonesPro($('#filtro'), filtro, id => { filtro = id; pintarAgenda(); }); }

  /* ---------- agenda ---------- */
  $('#dia-ant').addEventListener('click', () => { dia = sumar(dia, -1); cargarAgenda(); });
  $('#dia-sig').addEventListener('click', () => { dia = sumar(dia, 1); cargarAgenda(); });
  $('#dia-hoy').addEventListener('click', () => { dia = hoy(); cargarAgenda(); });
  $('#dia-fecha').addEventListener('change', e => { if (e.target.value) { dia = e.target.value; cargarAgenda(); } });

  async function cargarAgenda(silencioso = false) {
    if (!silencioso) $('#agenda').innerHTML = '<p class="cargando">Cargando…</p>';
    try {
      const [ag, nv] = await Promise.all([api(`/api/panel/agenda?desde=${dia}&hasta=${dia}`), api('/api/panel/nuevas')]);
      datos = ag;
      pintarNuevas(nv.nuevas);
      pintarAgenda();
    } catch (e) { if (!silencioso) $('#agenda').innerHTML = `<p class="aviso-caja error">${esc(e.message)}</p>`; }
  }

  function pintarNuevas(lista) {
    const g = $('#globo');
    g.hidden = !lista.length; g.textContent = lista.length;
    document.title = (lista.length ? `(${lista.length}) ` : '') + 'Panel · A J Aesthetic Clinic';
    const tipo = r => r.estado === 'cancelada_clienta' ? 'Canceló' : r.estado === 'confirmada' ? 'Nuevo o cambiado' : ESTADO[r.estado]?.[0];
    $('#nuevas').innerHTML = lista.length ? `<div class="caja-nuevas"><h3>Novedades (${lista.length})</h3><ul>${lista.map(r =>
      `<li><b>${esc(tipo(r))}:</b> ${esc(r.nombre)} · ${esc(r.servicio_nombre)} con ${esc(proNombre(r.profesional_id))} · <button type="button" data-ir="${fechaDe(r.inicio)}">${esc(cuando(r.inicio))}</button></li>`).join('')}</ul>
      <button type="button" class="boton boton-chico boton-borde" id="todas-vistas">Marcar todas como vistas</button></div>` : '';
    $$('[data-ir]', $('#nuevas')).forEach(b => b.addEventListener('click', () => { dia = b.dataset.ir; cargarAgenda(); }));
    $('#todas-vistas')?.addEventListener('click', async () => {
      await Promise.all(lista.map(r => api(`/api/panel/reservas/${r.id}`, { method: 'POST', body: JSON.stringify({ vista: true }) })));
      cargarAgenda(true);
    });
  }

  function pintarAgenda() {
    $('#dia-titulo').textContent = dia === hoy() ? `Hoy, ${fechaLarga(dia)}` : fechaLarga(dia);
    $('#dia-fecha').value = dia;
    const rs = datos.reservas.filter(r => filtro === 'todas' || r.profesional_id === filtro);
    const bs = datos.bloqueos.filter(b => filtro === 'todas' || b.profesional_id === filtro);
    const activos = rs.filter(r => !r.estado.startsWith('cancelada'));
    const items = [...rs.map(r => ({ t: r.inicio, r })), ...bs.map(b => ({ t: b.inicio, b }))].sort((a, b) => a.t.localeCompare(b.t));
    if (!items.length) { $('#agenda').innerHTML = '<p class="vacio">No hay turnos este día.</p>'; return; }
    $('#agenda').innerHTML = `<p class="resumen-dia">${activos.length} ${activos.length === 1 ? 'turno' : 'turnos'}</p><ul class="turnos">${items.map(i => i.b ? bloqueoHtml(i.b) : turnoHtml(i.r)).join('')}</ul>`;
    $$('[data-accion]', $('#agenda')).forEach(b => b.addEventListener('click', () => accion(b.dataset.id, b.dataset.accion)));
  }

  function bloqueoHtml(b) {
    const todoElDia = fechaDe(b.inicio) !== fechaDe(b.fin) || (hora(b.inicio) === '00:00' && hora(b.fin) === '00:00');
    return `<li class="bloqueo-item">${esc(proNombre(b.profesional_id))} no atiende ${todoElDia ? 'este día' : `de ${hora(b.inicio)} a ${hora(b.fin)}`}${b.motivo ? ` · ${esc(b.motivo)}` : ''}</li>`;
  }

  function turnoHtml(r) {
    const [et, cls] = ESTADO[r.estado] || [r.estado, ''];
    const cancelada = r.estado.startsWith('cancelada');
    const cel = r.celular && r.celular !== '-' ? r.celular : '';
    const msg = encodeURIComponent(`¡Hola ${r.nombre.split(' ')[0]}! Te escribimos de A J Aesthetic Clinic por tu turno de ${r.servicio_nombre} el ${cuando(r.inicio)}.`);
    const pasado = new Date(r.inicio) < new Date();
    return `<li class="turno ${r.vista ? '' : 'nueva'} ${cancelada ? 'cancelada' : ''}">
      <div class="hora">${hora(r.inicio)}<small>hasta ${hora(r.fin)}</small></div>
      <div>
        <div class="cliente">${esc(r.nombre)}${r.vista ? '' : '<span class="etq nueva">Nuevo</span>'}<span class="etq ${cls}">${esc(et)}</span></div>
        <div class="det">${esc(r.servicio_nombre)} · con ${esc(proNombre(r.profesional_id))}${cel ? ` · <a href="https://wa.me/${cel}?text=${msg}" target="_blank" rel="noopener">${esc(celLindo(cel))}</a>` : ''}${r.email ? ` · ${esc(r.email)}` : ''}</div>
        <div class="det">Código ${esc(r.codigo)} · ${r.origen === 'panel' ? 'cargado en el panel' : 'reservado en la web'}${r.motivo ? ` · ${esc(r.motivo)}` : ''}</div>
        ${r.nota ? `<div class="nota">${esc(r.nota)}</div>` : ''}
      </div>
      <div class="acc">
        ${r.vista ? '' : `<button type="button" data-accion="vista" data-id="${r.id}">Marcar como visto</button>`}
        ${r.estado === 'confirmada' && pasado ? `<button type="button" data-accion="completada" data-id="${r.id}">Realizado</button><button type="button" data-accion="no_vino" data-id="${r.id}">No vino</button>` : ''}
        ${r.estado === 'confirmada' ? `<button type="button" data-accion="cancelada_local" data-id="${r.id}">Cancelar</button>` : ''}
        ${['completada', 'no_vino'].includes(r.estado) ? `<button type="button" data-accion="confirmada" data-id="${r.id}">Deshacer</button>` : ''}
      </div></li>`;
  }

  async function accion(id, a) {
    let cuerpo;
    if (a === 'vista') cuerpo = { vista: true };
    else if (a === 'cancelada_local') {
      const motivo = prompt('¿Cancelar este turno? Si querés, escribí el motivo (le llega a la clienta si dejó email).');
      if (motivo === null) return;
      cuerpo = { estado: a, motivo };
    } else cuerpo = { estado: a };
    try { await api(`/api/panel/reservas/${id}`, { method: 'POST', body: JSON.stringify(cuerpo) }); await cargarAgenda(true); }
    catch (e) { alert(e.message); }
  }

  /* ---------- cargar turno ---------- */
  function armarCargar() {
    const f = $('#form-cargar');
    f.servicio.innerHTML = ajustes.servicios.map(s => `<option value="${s.id}" data-dur="${s.duracion || ''}">${esc(s.nombre)}</option>`).join('');
    f.pro.innerHTML = pros().map(p => `<option value="${p.id}">${esc(p.nombre)}</option>`).join('');
    if (!f.fecha.value) f.fecha.value = dia;
    const dur = () => { f.duracion.value = f.servicio.selectedOptions[0]?.dataset.dur || ''; };
    f.servicio.onchange = dur; if (!f.duracion.value) dur();
  }
  $('#form-cargar').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, msg = $('#cargar-msg');
    const cuerpo = Object.fromEntries(new FormData(f));
    try {
      await api('/api/panel/reservas', { method: 'POST', body: JSON.stringify(cuerpo) });
      msg.className = 'aviso-caja ancho'; msg.textContent = `Listo: turno de ${cuerpo.nombre} guardado.`; msg.hidden = false;
      f.nombre.value = ''; f.celular.value = ''; f.nota.value = ''; f.hora.value = '';
      dia = cuerpo.fecha;
    } catch (x) { msg.className = 'aviso-caja error ancho'; msg.textContent = x.message; msg.hidden = false; }
  });

  /* ---------- horarios ---------- */
  let proHorarios = null;
  function armarHorarios() {
    proHorarios ??= pros()[0]?.id;
    botonesPro($('#filtro-horarios'), proHorarios, id => { proHorarios = id; pintarHorarios(); }, false);
    pintarHorarios();
  }
  function pintarHorarios() {
    const mias = ajustes.horarios.filter(h => h.profesional_id === proHorarios);
    const orden = [1, 2, 3, 4, 5, 6, 0];
    const fila = (d, f, i) => `<div class="franja-fila"><input type="time" step="300" value="${aHhmm(f.desde)}" aria-label="${DIAS[d]} desde, franja ${i + 1}"> a <input type="time" step="300" value="${aHhmm(f.hasta)}" aria-label="${DIAS[d]} hasta, franja ${i + 1}"><button type="button" class="quitar">Quitar</button></div>`;
    $('#form-horarios').innerHTML = `<div class="semana">${orden.map(d => {
      const fr = mias.filter(h => h.dia === d);
      return `<div class="dia-fila ${fr.length ? '' : 'cerrado'}" data-dia="${d}">
        <label class="nombre-dia"><input type="checkbox" ${fr.length ? 'checked' : ''}> ${DIAS[d]}</label>
        <div><div class="franjas">${fr.map((f, i) => fila(d, f, i)).join('')}</div>${fr.length ? '' : '<p class="cerrado-txt">No atiende</p>'}
        <button type="button" class="mas" ${fr.length ? '' : 'hidden'}>+ Agregar franja</button></div></div>`;
    }).join('')}</div>
    <p class="aviso-caja" id="horarios-msg" role="status" hidden></p>
    <button class="boton" type="submit">Guardar horarios de ${esc(proNombre(proHorarios))}</button>`;
    $$('.dia-fila', $('#form-horarios')).forEach(div => {
      const d = Number(div.dataset.dia);
      const caja = $('.franjas', div), mas = $('.mas', div), txt = $('.cerrado-txt', div);
      const agregar = (desde = 600, hasta = 1140) => { caja.insertAdjacentHTML('beforeend', fila(d, { desde, hasta }, caja.children.length)); };
      $('input[type=checkbox]', div).addEventListener('change', e => {
        div.classList.toggle('cerrado', !e.target.checked);
        mas.hidden = !e.target.checked;
        if (txt) txt.hidden = e.target.checked;
        if (e.target.checked && !caja.children.length) agregar();
      });
      mas.addEventListener('click', () => {
        const ult = $$('.franja-fila', caja).pop();
        const desde = ult ? Math.min(aMin($$('input', ult)[1].value) + 60, 1380) : 600;
        agregar(desde, Math.min(desde + 240, 1440));
      });
      caja.addEventListener('click', e => { if (e.target.classList.contains('quitar')) e.target.closest('.franja-fila').remove(); });
    });
  }
  $('#form-horarios').addEventListener('submit', async e => {
    e.preventDefault();
    const msg = $('#horarios-msg');
    const franjas = [];
    let invalida = false;
    $$('.dia-fila', e.target).forEach(div => {
      if (!$('input[type=checkbox]', div).checked) return;
      $$('.franja-fila', div).forEach(f => {
        const [a, b] = $$('input', f).map(i => i.value);
        if (!a || !b || aMin(b) <= aMin(a)) { invalida = true; return; }
        franjas.push({ dia: Number(div.dataset.dia), desde: aMin(a), hasta: aMin(b) });
      });
    });
    if (invalida) { msg.className = 'aviso-caja error'; msg.textContent = 'Revisá las franjas: la hora de fin tiene que ser después de la de inicio.'; msg.hidden = false; return; }
    try {
      await api('/api/panel/horarios', { method: 'PUT', body: JSON.stringify({ profesional_id: proHorarios, franjas }) });
      ajustes = await api('/api/panel/ajustes');
      pintarHorarios();
      const m = $('#horarios-msg'); m.className = 'aviso-caja'; m.textContent = 'Horarios guardados. La web ya ofrece turnos con estos horarios.'; m.hidden = false;
    } catch (x) { msg.className = 'aviso-caja error'; msg.textContent = x.message; msg.hidden = false; }
  });

  /* ---------- servicios ---------- */
  function armarServicios() {
    $('#servicios').innerHTML = ajustes.servicios.map(s => {
      const quienes = ajustes.servicioProfesional.filter(x => x.servicio_id === s.id).map(x => x.profesional_id);
      const visible = s.activo && s.duracion && quienes.length;
      return `<form class="serv" data-id="${s.id}"><div class="campos">
        <div class="campo"><label>Nombre</label><input name="nombre" value="${esc(s.nombre)}" required maxlength="80"></div>
        <div class="campo"><label>Duración (minutos)</label><input name="duracion" type="number" min="5" max="600" step="5" value="${s.duracion ?? ''}" placeholder="Sin definir"></div>
        <div class="campo"><label>Precio en $U <small>(opcional)</small></label><input name="precio" type="number" min="0" step="10" value="${s.precio ?? ''}"></div>
        <div class="fila-check"><label><input type="checkbox" name="activo" ${s.activo ? 'checked' : ''}> Activo</label>${pros().map(p => `<label><input type="checkbox" name="pro" value="${p.id}" ${quienes.includes(p.id) ? 'checked' : ''}> Lo hace ${esc(p.nombre)}</label>`).join('')}</div>
        <div class="pie-serv"><button class="boton boton-chico" type="submit">Guardar</button><span class="estado-serv">${visible ? 'Se ve en la web' : 'No se ve en la web' + (!s.duracion ? ' (falta la duración)' : !quienes.length ? ' (falta quién lo hace)' : '')}</span></div>
      </div></form>`;
    }).join('');
    $$('.serv', $('#servicios')).forEach(f => f.addEventListener('submit', async e => {
      e.preventDefault();
      const est = $('.estado-serv', f);
      try {
        await api(`/api/panel/servicios/${f.dataset.id}`, { method: 'PUT', body: JSON.stringify({
          nombre: f.nombre.value, duracion: f.duracion.value === '' ? null : Number(f.duracion.value),
          precio: f.precio.value === '' ? null : Number(f.precio.value), activo: f.activo.checked,
          profesionales: $$('input[name=pro]:checked', f).map(i => i.value)
        }) });
        ajustes = await api('/api/panel/ajustes');
        armarServicios();
      } catch (x) { est.textContent = x.message; est.style.color = '#9a3f2b'; }
    }));
  }

  /* ---------- bloqueos ---------- */
  function armarBloqueos() {
    const f = $('#form-bloqueo');
    f.profesional_id.innerHTML = `<option value="todas">Las dos</option>` + pros().map(p => `<option value="${p.id}">${esc(p.nombre)}</option>`).join('');
    if (!f.desde.value) { f.desde.value = hoy(); f.hasta.value = hoy(); }
    pintarBloqueos();
  }
  function pintarBloqueos() {
    const lista = ajustes.bloqueos;
    $('#bloqueos').innerHTML = lista.length ? `<ul class="lista-bloqueos">${lista.map(b => `<li><span><b>${esc(proNombre(b.profesional_id))}</b> · ${esc(cuando(b.inicio))} → ${esc(cuando(b.fin))}${b.motivo ? ` · ${esc(b.motivo)}` : ''}</span><button type="button" data-borrar="${b.id}">Quitar</button></li>`).join('')}</ul>` : '<p class="vacio">No hay días libres cargados.</p>';
    $$('[data-borrar]', $('#bloqueos')).forEach(b => b.addEventListener('click', async () => {
      await api(`/api/panel/bloqueos/${b.dataset.borrar}`, { method: 'DELETE' });
      ajustes = await api('/api/panel/ajustes'); pintarBloqueos();
    }));
  }
  $('#form-bloqueo').addEventListener('submit', async e => {
    e.preventDefault();
    const msg = $('#bloqueo-msg');
    try {
      const r = await api('/api/panel/bloqueos', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target))) });
      ajustes = await api('/api/panel/ajustes'); pintarBloqueos();
      msg.className = 'aviso-caja ancho';
      msg.innerHTML = r.enConflicto.length
        ? `Bloqueado. Ojo: ya había ${r.enConflicto.length} ${r.enConflicto.length === 1 ? 'turno' : 'turnos'} en ese rango y siguen en pie: ${r.enConflicto.map(x => `${esc(x.nombre)} (${esc(cuando(x.inicio))})`).join(', ')}. Avisales o cancelalos desde la agenda.`
        : 'Bloqueado. En ese rango la web no ofrece turnos.';
      msg.hidden = false;
    } catch (x) { msg.className = 'aviso-caja error ancho'; msg.textContent = x.message; msg.hidden = false; }
  });

  /* ---------- inicio ---------- */
  api('/api/panel/yo').then(mostrarApp).catch(() => mostrarIngreso());
})();

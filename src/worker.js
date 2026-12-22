/**
 * A J Aesthetic Clinic · servidor de reservas (Cloudflare Worker + D1)
 *
 * El sitio es estático (carpeta public/). Este Worker solo atiende /api/*.
 * Basado en el prototipo DUAL, con base de datos real: la disponibilidad se
 * calcula acá y la reserva se guarda con un control atómico contra superposiciones.
 */
import {
  OCUPAN, PASO_MIN, DIAS_ADELANTE, uyAFecha, fechaUy, minutosUy, hoyUy, sumarDias, hhmm, aMin, esFecha,
  tramosLibres, iniciosPosibles, entra, gestionable, normalizarCelular
} from './dominio.js';
import { avisar } from './avisos.js';
import ESQUEMA from '../migrations/0001_inicial.sql';

/* La primera vez que el Worker corre contra una base vacía crea las tablas y los datos iniciales.
   Así el deploy desde GitHub (que crea la base sola) no necesita un paso aparte de migraciones.
   La migración es idempotente (IF NOT EXISTS / INSERT OR IGNORE). */
let esquemaListo = null;
function asegurarEsquema(env) {
  esquemaListo ??= (async () => {
    const hay = await env.DB.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'reservas'").first();
    if (hay) return;
    const sentencias = ESQUEMA.split('\n').filter(l => !l.trim().startsWith('--')).join('\n')
      .split(/;\s*(?:\n|$)/).map(x => x.trim()).filter(Boolean);
    await env.DB.batch(sentencias.map(x => env.DB.prepare(x)));
  })().catch(e => { esquemaListo = null; throw e; });
  return esquemaListo;
}

const ITER = 100000;
const SESION_DIAS = 30;
const COOKIE = 'aj_sesion';
const OCUPAN_SQL = OCUPAN.map(e => `'${e}'`).join(',');

/* ---------- utilidades ---------- */

const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra }
});
const error = (status, codigo, mensaje) => json({ error: codigo, mensaje }, status);
const ahoraIso = () => new Date().toISOString();

function aleatorio(n, chars) {
  const a = crypto.getRandomValues(new Uint8Array(n));
  return Array.from(a, b => chars[b % chars.length]).join('');
}
const nuevoToken = () => aleatorio(32, 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789');
const nuevoCodigo = () => 'AJ-' + aleatorio(4, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789');
const nuevoId = p => p + aleatorio(12, 'abcdefghijklmnopqrstuvwxyz0123456789');

const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const sha256 = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));

async function pbkdf2(clave, salHex, iter = ITER) {
  const sal = new Uint8Array(salHex.match(/.{2}/g).map(h => parseInt(h, 16)));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(clave), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: iter }, key, 256));
}
function igualSeguro(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

const texto = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
const ip = req => req.headers.get('cf-connecting-ip') || 'local';

async function leerJson(req) {
  if (!(req.headers.get('content-type') || '').includes('application/json')) throw new Respuesta(415, 'formato', 'Se esperaba JSON.');
  try { return await req.json(); } catch { throw new Respuesta(400, 'formato', 'JSON inválido.'); }
}
class Respuesta extends Error {
  constructor(status, codigo, mensaje) { super(mensaje); this.status = status; this.codigo = codigo; }
}

/** Límite de intentos por clave en una ventana de tiempo */
async function limitar(env, clave, max, ventanaMin) {
  const desde = new Date(Date.now() - ventanaMin * 60000).toISOString();
  const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM intentos WHERE clave = ? AND ts > ?').bind(clave, desde).first();
  if (n >= max) throw new Respuesta(429, 'demasiados', 'Demasiados intentos. Probá de nuevo más tarde.');
}
async function registrarIntento(env, clave) {
  const viejo = new Date(Date.now() - 86400000).toISOString();
  await env.DB.batch([
    env.DB.prepare('INSERT INTO intentos (clave, ts) VALUES (?, ?)').bind(clave, ahoraIso()),
    env.DB.prepare('DELETE FROM intentos WHERE ts < ?').bind(viejo)
  ]);
}

/* ---------- datos ---------- */

async function serviciosActivos(env) {
  const { results: servicios } = await env.DB.prepare(
    'SELECT id, nombre, duracion, precio FROM servicios WHERE activo = 1 AND duracion > 0 ORDER BY orden, nombre').all();
  const { results: rel } = await env.DB.prepare(
    `SELECT sp.servicio_id, sp.profesional_id FROM servicio_profesional sp
     JOIN profesionales p ON p.id = sp.profesional_id WHERE p.activa = 1 ORDER BY p.orden`).all();
  return servicios.map(s => ({ ...s, profesionales: rel.filter(r => r.servicio_id === s.id).map(r => r.profesional_id) }))
    .filter(s => s.profesionales.length);
}

async function servicio(env, id) {
  const s = (await serviciosActivos(env)).find(x => x.id === id);
  if (!s) throw new Respuesta(404, 'servicio', 'Ese servicio no está disponible para reservar.');
  return s;
}

/** Profesionales a consultar según lo que eligió la clienta */
function profesionalesPara(s, pro) {
  if (!pro || pro === 'cualquiera') return s.profesionales;
  if (!s.profesionales.includes(pro)) throw new Respuesta(400, 'profesional', 'Esa profesional no hace este servicio.');
  return [pro];
}

/** Carga horarios, bloqueos y reservas de las profesionales para un rango de fechas */
async function cargarAgenda(env, pros, desdeFecha, hastaFecha) {
  const ini = uyAFecha(desdeFecha).toISOString();
  const fin = uyAFecha(sumarDias(hastaFecha, 1)).toISOString();
  const marcas = pros.map(() => '?').join(',');
  const [h, b, r] = await env.DB.batch([
    env.DB.prepare(`SELECT profesional_id, dia, desde, hasta FROM horarios WHERE profesional_id IN (${marcas})`).bind(...pros),
    env.DB.prepare(`SELECT profesional_id, inicio, fin FROM bloqueos WHERE profesional_id IN (${marcas}) AND inicio < ? AND fin > ?`).bind(...pros, fin, ini),
    env.DB.prepare(`SELECT id, profesional_id, inicio, fin, estado FROM reservas WHERE profesional_id IN (${marcas}) AND estado IN (${OCUPAN_SQL}) AND inicio < ? AND fin > ?`).bind(...pros, fin, ini)
  ]);
  const agenda = {};
  for (const p of pros) {
    agenda[p] = {
      horarios: h.results.filter(x => x.profesional_id === p),
      bloqueos: b.results.filter(x => x.profesional_id === p),
      reservas: r.results.filter(x => x.profesional_id === p)
    };
  }
  return agenda;
}

/** Horarios del día: [{ min, pros: [...] }] */
function horariosDelDia(agenda, pros, fecha, duracion, ahora, excluir) {
  const mapa = new Map();
  for (const p of pros) {
    const libres = tramosLibres({ fecha, ...agenda[p], ahora, excluir });
    for (const m of iniciosPosibles(libres, duracion)) {
      if (!mapa.has(m)) mapa.set(m, []);
      mapa.get(m).push(p);
    }
  }
  return [...mapa.entries()].sort((a, b) => a[0] - b[0]).map(([min, ps]) => ({ min, pros: ps }));
}

function limitesFecha(fecha) {
  const hoy = hoyUy();
  if (!esFecha(fecha)) throw new Respuesta(400, 'fecha', 'Fecha inválida.');
  if (fecha < hoy || fecha > sumarDias(hoy, DIAS_ADELANTE)) throw new Respuesta(400, 'fecha', 'Fecha fuera de rango.');
}

/** Inserta la reserva solo si el horario sigue libre (control atómico en una sola sentencia) */
async function insertarSiLibre(env, r) {
  const res = await env.DB.prepare(
    `INSERT INTO reservas (id, codigo, token, profesional_id, servicio_id, servicio_nombre, duracion, inicio, fin,
       nombre, celular, email, nota, idioma, origen, estado, vista, creada, actualizada)
     SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?, 'confirmada', ?, ?, ?
     WHERE NOT EXISTS (SELECT 1 FROM reservas WHERE profesional_id = ? AND estado IN (${OCUPAN_SQL}) AND inicio < ? AND fin > ?)
       AND NOT EXISTS (SELECT 1 FROM bloqueos WHERE profesional_id = ? AND inicio < ? AND fin > ?)`
  ).bind(
    r.id, r.codigo, r.token, r.profesional_id, r.servicio_id, r.servicio_nombre, r.duracion, r.inicio, r.fin,
    r.nombre, r.celular, r.email, r.nota, r.idioma, r.origen, r.vista, r.creada, r.creada,
    r.profesional_id, r.fin, r.inicio,
    r.profesional_id, r.fin, r.inicio
  ).run();
  return res.meta.changes === 1;
}

const publica = (r, pros) => ({
  codigo: r.codigo, token: r.token, servicio_id: r.servicio_id, servicio: r.servicio_nombre, duracion: r.duracion,
  inicio: r.inicio, fin: r.fin, profesional_id: r.profesional_id,
  profesional: pros.find(p => p.id === r.profesional_id)?.nombre || r.profesional_id,
  nombre: r.nombre, estado: r.estado, idioma: r.idioma, secuencia: r.secuencia ?? 0,
  gestion: gestionable(r)
});

async function profesionales(env) {
  return (await env.DB.prepare('SELECT id, nombre, activa FROM profesionales ORDER BY orden').all()).results;
}

/* ---------- .ics ---------- */

const fechaIcs = iso => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const escIcs = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
function plegar(l) {
  if (l.length <= 74) return l;
  const out = [l.slice(0, 74)];
  for (let i = 74; i < l.length; i += 73) out.push(' ' + l.slice(i, i + 73));
  return out.join('\r\n');
}
function ics(r, origen, profesional) {
  const cancelada = r.estado.startsWith('cancelada');
  const titulo = `${r.servicio_nombre} · A J Aesthetic Clinic`;
  const lineas = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//A J Aesthetic Clinic//Reservas//ES', 'CALSCALE:GREGORIAN',
    `METHOD:${cancelada ? 'CANCEL' : 'PUBLISH'}`, 'BEGIN:VEVENT',
    `UID:${r.id}@aj-aesthetic-clinic`, `SEQUENCE:${r.secuencia}`, `DTSTAMP:${fechaIcs(ahoraIso())}`,
    `DTSTART:${fechaIcs(r.inicio)}`, `DTEND:${fechaIcs(r.fin)}`,
    `SUMMARY:${escIcs((cancelada ? 'Cancelado: ' : '') + titulo)}`,
    `DESCRIPTION:${escIcs(`Código: ${r.codigo}\nCon ${profesional}\nGestionar el turno: ${origen}/turno.html?t=${r.token}`)}`,
    `URL:${origen}/turno.html?t=${r.token}`,
    `STATUS:${cancelada ? 'CANCELLED' : 'CONFIRMED'}`
  ];
  if (!cancelada) lineas.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Turno en A J Aesthetic Clinic', 'TRIGGER:-PT2H', 'END:VALARM');
  lineas.push('END:VEVENT', 'END:VCALENDAR');
  return lineas.map(plegar).join('\r\n') + '\r\n';
}

/* ---------- API pública ---------- */

async function apiConfig(env) {
  const [servicios, pros] = await Promise.all([serviciosActivos(env), profesionales(env)]);
  const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM horarios').first();
  return json({
    servicios,
    profesionales: pros.filter(p => p.activa).map(({ id, nombre }) => ({ id, nombre })),
    abierto: servicios.length > 0 && n > 0,
    paso: PASO_MIN, diasAdelante: DIAS_ADELANTE, hoy: hoyUy()
  });
}

async function apiDias(env, q) {
  const s = await servicio(env, q.get('servicio'));
  const pros = profesionalesPara(s, q.get('pro'));
  const hoy = hoyUy();
  const ultimo = sumarDias(hoy, DIAS_ADELANTE);
  let desde = q.get('desde') || hoy;
  let hasta = q.get('hasta') || sumarDias(desde, 41);
  if (!esFecha(desde) || !esFecha(hasta)) throw new Respuesta(400, 'fecha', 'Fecha inválida.');
  if (desde < hoy) desde = hoy;
  if (hasta > ultimo) hasta = ultimo;
  if (hasta < desde) return json({ dias: [] });
  const excluir = await idExcluido(env, q.get('t'));
  const agenda = await cargarAgenda(env, pros, desde, hasta);
  const ahora = new Date();
  const dias = [];
  for (let f = desde; f <= hasta; f = sumarDias(f, 1)) {
    if (horariosDelDia(agenda, pros, f, s.duracion, ahora, excluir).length) dias.push(f);
  }
  return json({ dias });
}

async function idExcluido(env, token) {
  if (!token) return undefined;
  const r = await env.DB.prepare('SELECT id FROM reservas WHERE token = ?').bind(token).first();
  return r?.id;
}

async function apiHorarios(env, q) {
  const s = await servicio(env, q.get('servicio'));
  const pros = profesionalesPara(s, q.get('pro'));
  const fecha = q.get('fecha');
  limitesFecha(fecha);
  const excluir = await idExcluido(env, q.get('t'));
  const agenda = await cargarAgenda(env, pros, fecha, fecha);
  const lista = horariosDelDia(agenda, pros, fecha, s.duracion, new Date(), excluir);
  return json({
    fecha,
    horarios: lista.map(h => ({ hora: hhmm(h.min), inicio: uyAFecha(fecha, h.min).toISOString(), pros: h.pros }))
  });
}

/** Valida inicio y elige profesional; devuelve los candidatos en orden */
async function candidatos(env, s, pro, inicioIso, excluir) {
  const inicio = new Date(inicioIso);
  if (Number.isNaN(inicio.getTime())) throw new Respuesta(400, 'inicio', 'Horario inválido.');
  const fecha = fechaUy(inicio);
  limitesFecha(fecha);
  const min = minutosUy(inicio);
  const pros = profesionalesPara(s, pro);
  const agenda = await cargarAgenda(env, pros, fecha, fecha);
  const ahora = new Date();
  const libres = pros.filter(p => entra(tramosLibres({ fecha, ...agenda[p], ahora, excluir }), min, s.duracion));
  // Con "cualquiera", primero la que tiene menos turnos ese día
  libres.sort((a, b) => agenda[a].reservas.length - agenda[b].reservas.length);
  return { libres, inicio: inicio.toISOString(), fin: new Date(inicio.getTime() + s.duracion * 60000).toISOString() };
}

async function apiReservar(req, env, ctx, origen) {
  const d = await leerJson(req);
  if (d.web) return error(400, 'formato', 'Solicitud inválida.'); // campo trampa para robots
  const clave = 'reserva:' + ip(req);
  await limitar(env, clave, 8, 60);

  const s = await servicio(env, texto(d.servicio, 40));
  const nombre = texto(d.nombre, 80);
  const celular = normalizarCelular(d.celular);
  const email = texto(d.email, 120).toLowerCase();
  const nota = texto(d.nota, 300);
  const idioma = ['es', 'pt', 'en'].includes(d.idioma) ? d.idioma : 'es';
  if (nombre.length < 2) throw new Respuesta(400, 'nombre', 'Falta el nombre.');
  if (!celular) throw new Respuesta(400, 'celular', 'El celular no es válido.');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Respuesta(400, 'email', 'El email no es válido.');

  const { n } = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM reservas WHERE celular = ? AND estado = 'confirmada' AND inicio > ?`).bind(celular, ahoraIso()).first();
  if (n >= 3) throw new Respuesta(409, 'limite', 'Ya tenés 3 turnos reservados. Para más, escribinos por WhatsApp.');

  const { libres, inicio, fin } = await candidatos(env, s, texto(d.pro, 40), d.inicio);
  await registrarIntento(env, clave);
  const base = {
    servicio_id: s.id, servicio_nombre: s.nombre, duracion: s.duracion, inicio, fin,
    nombre, celular, email: email || null, nota: nota || null, idioma, origen: 'web', vista: 0, creada: ahoraIso()
  };
  for (const p of libres) {
    const r = { ...base, id: nuevoId('r'), codigo: nuevoCodigo(), token: nuevoToken(), profesional_id: p };
    if (await insertarSiLibre(env, r)) {
      const pros = await profesionales(env);
      const pub = publica({ ...r, estado: 'confirmada', secuencia: 0 }, pros);
      ctx.waitUntil(avisar(env, 'nueva', pub, { origen, celular, email, nota }));
      return json({ reserva: pub }, 201);
    }
  }
  throw new Respuesta(409, 'ocupado', 'Ese horario se acaba de ocupar. Elegí otro, por favor.');
}

async function reservaPorToken(env, token) {
  if (!/^[A-Za-z0-9]{32}$/.test(token || '')) throw new Respuesta(404, 'turno', 'No encontramos ese turno.');
  const r = await env.DB.prepare('SELECT * FROM reservas WHERE token = ?').bind(token).first();
  if (!r) throw new Respuesta(404, 'turno', 'No encontramos ese turno.');
  return r;
}

async function apiTurno(env, token) {
  const r = await reservaPorToken(env, token);
  return json({ reserva: publica(r, await profesionales(env)) });
}

async function apiCancelar(req, env, ctx, token, origen) {
  await leerJson(req);
  const r = await reservaPorToken(env, token);
  const g = gestionable(r);
  if (g !== 'ok') throw new Respuesta(409, g, 'Este turno ya no se puede cancelar online.');
  await env.DB.prepare(
    `UPDATE reservas SET estado = 'cancelada_clienta', secuencia = secuencia + 1, vista = 0, actualizada = ? WHERE id = ? AND estado = 'confirmada'`
  ).bind(ahoraIso(), r.id).run();
  const nueva = await reservaPorToken(env, token);
  const pub = publica(nueva, await profesionales(env));
  ctx.waitUntil(avisar(env, 'cancelada', pub, { origen, celular: r.celular, email: r.email }));
  return json({ reserva: pub });
}

async function apiReprogramar(req, env, ctx, token, origen) {
  const d = await leerJson(req);
  const r = await reservaPorToken(env, token);
  const g = gestionable(r);
  if (g !== 'ok') throw new Respuesta(409, g, 'Este turno ya no se puede reprogramar online.');
  const s = await servicio(env, r.servicio_id);
  const { libres, inicio, fin } = await candidatos(env, { ...s, duracion: r.duracion }, r.profesional_id, d.inicio, r.id);
  if (!libres.length) throw new Respuesta(409, 'ocupado', 'Ese horario se acaba de ocupar. Elegí otro, por favor.');
  const res = await env.DB.prepare(
    `UPDATE reservas SET inicio = ?, fin = ?, secuencia = secuencia + 1, vista = 0, actualizada = ?
     WHERE id = ? AND estado = 'confirmada'
       AND NOT EXISTS (SELECT 1 FROM reservas o WHERE o.profesional_id = ? AND o.id <> ? AND o.estado IN (${OCUPAN_SQL}) AND o.inicio < ? AND o.fin > ?)
       AND NOT EXISTS (SELECT 1 FROM bloqueos b WHERE b.profesional_id = ? AND b.inicio < ? AND b.fin > ?)`
  ).bind(inicio, fin, ahoraIso(), r.id, r.profesional_id, r.id, fin, inicio, r.profesional_id, fin, inicio).run();
  if (res.meta.changes !== 1) throw new Respuesta(409, 'ocupado', 'Ese horario se acaba de ocupar. Elegí otro, por favor.');
  const nueva = await reservaPorToken(env, token);
  const pub = publica(nueva, await profesionales(env));
  ctx.waitUntil(avisar(env, 'reprogramada', pub, { origen, celular: r.celular, email: r.email, antes: r.inicio }));
  return json({ reserva: pub });
}

async function apiIcs(env, token, origen) {
  const r = await reservaPorToken(env, token);
  const pros = await profesionales(env);
  return new Response(ics(r, origen, pros.find(p => p.id === r.profesional_id)?.nombre || ''), {
    headers: {
      'content-type': 'text/calendar; charset=utf-8',
      'content-disposition': `attachment; filename="turno-${r.codigo}.ics"`,
      'cache-control': 'no-store'
    }
  });
}

/* ---------- panel ---------- */

function leerCookie(req, nombre) {
  const c = req.headers.get('cookie') || '';
  const m = c.match(new RegExp('(?:^|;\\s*)' + nombre + '=([^;]+)'));
  return m ? m[1] : null;
}

async function sesion(req, env) {
  const t = leerCookie(req, COOKIE);
  if (!t) throw new Respuesta(401, 'sesion', 'Iniciá sesión.');
  const s = await env.DB.prepare(
    'SELECT u.usuario, u.nombre, s.expira FROM sesiones s JOIN usuarios u ON u.usuario = s.usuario WHERE s.token_hash = ?'
  ).bind(await sha256(t)).first();
  if (!s || s.expira < ahoraIso()) throw new Respuesta(401, 'sesion', 'La sesión venció. Iniciá sesión de nuevo.');
  return s;
}

const cookieSesion = (valor, maxAge, segura) =>
  `${COOKIE}=${valor}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${segura ? '; Secure' : ''}`;

async function apiEntrar(req, env, segura) {
  const d = await leerJson(req);
  const clave = 'login:' + ip(req);
  await limitar(env, clave, 8, 15);
  const usuario = texto(d.usuario, 40).toLowerCase();
  const u = await env.DB.prepare('SELECT * FROM usuarios WHERE usuario = ?').bind(usuario).first();
  const ok = u && igualSeguro(await pbkdf2(String(d.clave || ''), u.sal, u.iter), u.hash);
  if (!ok) {
    await registrarIntento(env, clave);
    throw new Respuesta(401, 'credenciales', 'Usuario o contraseña incorrectos.');
  }
  const token = nuevoToken() + nuevoToken();
  const expira = new Date(Date.now() + SESION_DIAS * 86400000).toISOString();
  await env.DB.batch([
    env.DB.prepare('INSERT INTO sesiones (token_hash, usuario, expira) VALUES (?, ?, ?)').bind(await sha256(token), u.usuario, expira),
    env.DB.prepare('DELETE FROM sesiones WHERE expira < ?').bind(ahoraIso())
  ]);
  return json({ usuario: u.usuario, nombre: u.nombre }, 200, { 'set-cookie': cookieSesion(token, SESION_DIAS * 86400, segura) });
}

async function apiSalir(req, env, segura) {
  const t = leerCookie(req, COOKIE);
  if (t) await env.DB.prepare('DELETE FROM sesiones WHERE token_hash = ?').bind(await sha256(t)).run();
  return json({ ok: true }, 200, { 'set-cookie': cookieSesion('', 0, segura) });
}

async function apiAgenda(env, q) {
  const desde = q.get('desde'), hasta = q.get('hasta');
  if (!esFecha(desde) || !esFecha(hasta) || hasta < desde) throw new Respuesta(400, 'fecha', 'Rango inválido.');
  const ini = uyAFecha(desde).toISOString(), fin = uyAFecha(sumarDias(hasta, 1)).toISOString();
  const [r, b, nuevas] = await env.DB.batch([
    env.DB.prepare('SELECT * FROM reservas WHERE inicio < ? AND fin > ? ORDER BY inicio').bind(fin, ini),
    env.DB.prepare('SELECT * FROM bloqueos WHERE inicio < ? AND fin > ? ORDER BY inicio').bind(fin, ini),
    env.DB.prepare('SELECT COUNT(*) AS n FROM reservas WHERE vista = 0')
  ]);
  return json({ reservas: r.results.map(({ token, ...x }) => x), bloqueos: b.results, nuevas: nuevas.results[0].n });
}

async function apiNuevas(env) {
  const { results } = await env.DB.prepare(
    'SELECT id, codigo, nombre, servicio_nombre, profesional_id, inicio, estado, actualizada FROM reservas WHERE vista = 0 ORDER BY actualizada DESC LIMIT 50').all();
  return json({ nuevas: results });
}

const ESTADOS = ['confirmada', 'completada', 'no_vino', 'cancelada_local'];

async function apiEstado(req, env, ctx, id, origen) {
  const d = await leerJson(req);
  const r = await env.DB.prepare('SELECT * FROM reservas WHERE id = ?').bind(id).first();
  if (!r) throw new Respuesta(404, 'turno', 'No existe.');
  if (d.vista) {
    await env.DB.prepare('UPDATE reservas SET vista = 1 WHERE id = ?').bind(id).run();
    return json({ ok: true });
  }
  if (!ESTADOS.includes(d.estado)) throw new Respuesta(400, 'estado', 'Estado inválido.');
  if (d.estado === 'confirmada' && r.estado.startsWith('cancelada')) throw new Respuesta(409, 'estado', 'Un turno cancelado no se reactiva: cargalo de nuevo.');
  const sube = d.estado === 'cancelada_local' ? 1 : 0;
  await env.DB.prepare('UPDATE reservas SET estado = ?, motivo = ?, vista = 1, secuencia = secuencia + ?, actualizada = ? WHERE id = ?')
    .bind(d.estado, texto(d.motivo, 200) || null, sube, ahoraIso(), id).run();
  if (d.estado === 'cancelada_local' && r.estado === 'confirmada') {
    const nueva = await env.DB.prepare('SELECT * FROM reservas WHERE id = ?').bind(id).first();
    ctx.waitUntil(avisar(env, 'cancelada_local', publica(nueva, await profesionales(env)), { origen, celular: r.celular, email: r.email, aClienta: true }));
  }
  return json({ ok: true });
}

/** Turno cargado a mano (los que entran por WhatsApp o en persona). Respeta superposiciones, no el horario. */
async function apiCargar(req, env) {
  const d = await leerJson(req);
  const s = (await env.DB.prepare('SELECT * FROM servicios WHERE id = ?').bind(texto(d.servicio, 40)).first());
  if (!s) throw new Respuesta(400, 'servicio', 'Elegí un servicio.');
  const pro = await env.DB.prepare('SELECT id FROM profesionales WHERE id = ?').bind(texto(d.pro, 40)).first();
  if (!pro) throw new Respuesta(400, 'profesional', 'Elegí una profesional.');
  if (!esFecha(d.fecha) || !/^\d{2}:\d{2}$/.test(d.hora || '')) throw new Respuesta(400, 'fecha', 'Fecha u hora inválida.');
  const duracion = Number(d.duracion) || s.duracion;
  if (!(duracion > 0 && duracion <= 600)) throw new Respuesta(400, 'duracion', 'Indicá la duración en minutos.');
  const nombre = texto(d.nombre, 80);
  if (nombre.length < 2) throw new Respuesta(400, 'nombre', 'Falta el nombre.');
  const celular = d.celular ? normalizarCelular(d.celular) : '';
  if (d.celular && !celular) throw new Respuesta(400, 'celular', 'El celular no es válido.');
  const inicio = uyAFecha(d.fecha, aMin(d.hora));
  const r = {
    id: nuevoId('r'), codigo: nuevoCodigo(), token: nuevoToken(), profesional_id: pro.id, servicio_id: s.id,
    servicio_nombre: s.nombre, duracion, inicio: inicio.toISOString(), fin: new Date(inicio.getTime() + duracion * 60000).toISOString(),
    nombre, celular: celular || '-', email: null, nota: texto(d.nota, 300) || null, idioma: 'es', origen: 'panel', vista: 1, creada: ahoraIso()
  };
  if (!(await insertarSiLibre(env, r))) throw new Respuesta(409, 'ocupado', 'Se superpone con otro turno o con un bloqueo.');
  return json({ reserva: r }, 201);
}

async function apiAjustes(env) {
  const [p, s, sp, h, b] = await env.DB.batch([
    env.DB.prepare('SELECT * FROM profesionales ORDER BY orden'),
    env.DB.prepare('SELECT * FROM servicios ORDER BY orden, nombre'),
    env.DB.prepare('SELECT * FROM servicio_profesional'),
    env.DB.prepare('SELECT profesional_id, dia, desde, hasta FROM horarios ORDER BY profesional_id, dia, desde'),
    env.DB.prepare('SELECT * FROM bloqueos WHERE fin > ? ORDER BY inicio').bind(ahoraIso())
  ]);
  return json({ profesionales: p.results, servicios: s.results, servicioProfesional: sp.results, horarios: h.results, bloqueos: b.results });
}

async function apiGuardarHorarios(req, env) {
  const d = await leerJson(req);
  const pro = await env.DB.prepare('SELECT id FROM profesionales WHERE id = ?').bind(texto(d.profesional_id, 40)).first();
  if (!pro) throw new Respuesta(400, 'profesional', 'Profesional inválida.');
  const franjas = Array.isArray(d.franjas) ? d.franjas : [];
  for (const f of franjas) {
    if (!(Number.isInteger(f.dia) && f.dia >= 0 && f.dia <= 6 && Number.isInteger(f.desde) && Number.isInteger(f.hasta) &&
      f.desde >= 0 && f.hasta <= 1440 && f.hasta > f.desde)) throw new Respuesta(400, 'franja', 'Hay una franja horaria inválida.');
  }
  await env.DB.batch([
    env.DB.prepare('DELETE FROM horarios WHERE profesional_id = ?').bind(pro.id),
    ...franjas.slice(0, 50).map(f => env.DB.prepare('INSERT INTO horarios (profesional_id, dia, desde, hasta) VALUES (?, ?, ?, ?)').bind(pro.id, f.dia, f.desde, f.hasta))
  ]);
  return json({ ok: true });
}

async function apiGuardarServicio(req, env, id) {
  const d = await leerJson(req);
  const s = await env.DB.prepare('SELECT id FROM servicios WHERE id = ?').bind(id).first();
  if (!s) throw new Respuesta(404, 'servicio', 'No existe.');
  const duracion = d.duracion === null || d.duracion === '' ? null : Number(d.duracion);
  const precio = d.precio === null || d.precio === '' ? null : Number(d.precio);
  if (duracion !== null && !(Number.isInteger(duracion) && duracion >= 5 && duracion <= 600)) throw new Respuesta(400, 'duracion', 'Duración inválida (5 a 600 minutos).');
  if (precio !== null && !(Number.isInteger(precio) && precio >= 0)) throw new Respuesta(400, 'precio', 'Precio inválido.');
  const nombre = texto(d.nombre, 80);
  if (nombre.length < 2) throw new Respuesta(400, 'nombre', 'Falta el nombre.');
  const pros = (Array.isArray(d.profesionales) ? d.profesionales : []).map(x => texto(x, 40));
  await env.DB.batch([
    env.DB.prepare('UPDATE servicios SET nombre = ?, duracion = ?, precio = ?, activo = ? WHERE id = ?').bind(nombre, duracion, precio, d.activo ? 1 : 0, id),
    env.DB.prepare('DELETE FROM servicio_profesional WHERE servicio_id = ?').bind(id),
    ...pros.map(p => env.DB.prepare('INSERT INTO servicio_profesional (servicio_id, profesional_id) SELECT ?, id FROM profesionales WHERE id = ?').bind(id, p))
  ]);
  return json({ ok: true });
}

async function apiBloquear(req, env) {
  const d = await leerJson(req);
  const pros = d.profesional_id === 'todas'
    ? (await profesionales(env)).map(p => p.id)
    : [(await env.DB.prepare('SELECT id FROM profesionales WHERE id = ?').bind(texto(d.profesional_id, 40)).first())?.id].filter(Boolean);
  if (!pros.length) throw new Respuesta(400, 'profesional', 'Profesional inválida.');
  if (!esFecha(d.desde) || !esFecha(d.hasta) || d.hasta < d.desde) throw new Respuesta(400, 'fecha', 'Fechas inválidas.');
  const hDesde = d.horaDesde ? aMin(d.horaDesde) : 0;
  const hHasta = d.horaHasta ? aMin(d.horaHasta) : 1440;
  const inicio = uyAFecha(d.desde, hDesde).toISOString();
  const fin = uyAFecha(d.hasta, hHasta).toISOString();
  if (fin <= inicio) throw new Respuesta(400, 'fecha', 'El fin tiene que ser después del inicio.');
  const motivo = texto(d.motivo, 120) || null;
  await env.DB.batch(pros.map(p => env.DB.prepare('INSERT INTO bloqueos (id, profesional_id, inicio, fin, motivo, creado) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(nuevoId('b'), p, inicio, fin, motivo, ahoraIso())));
  // Avisar si quedaron turnos confirmados dentro del bloqueo
  const marcas = pros.map(() => '?').join(',');
  const { results } = await env.DB.prepare(
    `SELECT codigo, nombre, inicio FROM reservas WHERE profesional_id IN (${marcas}) AND estado = 'confirmada' AND inicio < ? AND fin > ?`
  ).bind(...pros, fin, inicio).all();
  return json({ ok: true, enConflicto: results }, 201);
}

async function apiDesbloquear(env, id) {
  await env.DB.prepare('DELETE FROM bloqueos WHERE id = ?').bind(id).run();
  return json({ ok: true });
}

/* ---------- router ---------- */

async function api(req, env, ctx) {
  const url = new URL(req.url);
  const p = url.pathname.replace(/\/+$/, '');
  const m = req.method;
  const origen = env.SITIO_URL || url.origin;
  const segura = url.protocol === 'https:';

  // Las escrituras solo se aceptan desde el propio sitio
  if (m !== 'GET' && m !== 'HEAD') {
    const o = req.headers.get('origin');
    if (o && o !== url.origin) return error(403, 'origen', 'Origen no permitido.');
  }

  if (m === 'GET' && p === '/api/config') return apiConfig(env);
  if (m === 'GET' && p === '/api/dias') return apiDias(env, url.searchParams);
  if (m === 'GET' && p === '/api/horarios') return apiHorarios(env, url.searchParams);
  if (m === 'POST' && p === '/api/reservas') return apiReservar(req, env, ctx, origen);

  let x;
  if ((x = p.match(/^\/api\/turno\/([A-Za-z0-9]+)$/)) && m === 'GET') return apiTurno(env, x[1]);
  if ((x = p.match(/^\/api\/turno\/([A-Za-z0-9]+)\/ics$/)) && m === 'GET') return apiIcs(env, x[1], origen);
  if ((x = p.match(/^\/api\/turno\/([A-Za-z0-9]+)\/cancelar$/)) && m === 'POST') return apiCancelar(req, env, ctx, x[1], origen);
  if ((x = p.match(/^\/api\/turno\/([A-Za-z0-9]+)\/reprogramar$/)) && m === 'POST') return apiReprogramar(req, env, ctx, x[1], origen);

  if (m === 'POST' && p === '/api/panel/entrar') return apiEntrar(req, env, segura);
  if (m === 'POST' && p === '/api/panel/salir') return apiSalir(req, env, segura);

  if (p.startsWith('/api/panel/')) {
    const yo = await sesion(req, env);
    if (m === 'GET' && p === '/api/panel/yo') return json(yo);
    if (m === 'GET' && p === '/api/panel/agenda') return apiAgenda(env, url.searchParams);
    if (m === 'GET' && p === '/api/panel/nuevas') return apiNuevas(env);
    if (m === 'GET' && p === '/api/panel/ajustes') return apiAjustes(env);
    if (m === 'POST' && p === '/api/panel/reservas') return apiCargar(req, env);
    if ((x = p.match(/^\/api\/panel\/reservas\/([a-z0-9]+)$/)) && m === 'POST') return apiEstado(req, env, ctx, x[1], origen);
    if (m === 'PUT' && p === '/api/panel/horarios') return apiGuardarHorarios(req, env);
    if ((x = p.match(/^\/api\/panel\/servicios\/([a-z0-9-]+)$/)) && m === 'PUT') return apiGuardarServicio(req, env, x[1]);
    if (m === 'POST' && p === '/api/panel/bloqueos') return apiBloquear(req, env);
    if ((x = p.match(/^\/api\/panel\/bloqueos\/([a-z0-9]+)$/)) && m === 'DELETE') return apiDesbloquear(env, x[1]);
  }
  return error(404, 'ruta', 'No existe.');
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try {
      await asegurarEsquema(env);
      return await api(req, env, ctx);
    } catch (e) {
      if (e instanceof Respuesta) return error(e.status, e.codigo, e.message);
      console.error(e);
      return error(500, 'servidor', 'Algo falló. Probá de nuevo o escribinos por WhatsApp.');
    }
  }
};

export { pbkdf2 };

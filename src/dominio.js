/**
 * Disponibilidad de turnos. Lógica pura, sin base de datos.
 * Portada del prototipo DUAL (src/lib/domain/availability.ts) y simplificada.
 *
 * Todo se calcula en minutos desde la medianoche en hora de Uruguay.
 * Uruguay usa UTC−3 todo el año (sin horario de verano desde 2015).
 */

export const OFFSET_UY_MIN = -180;
export const PASO_MIN = 15;              // cada cuánto se ofrecen horarios
export const ANTICIPACION_MIN = 60;      // no se reserva con menos de 1 h
export const AVISO_GESTION_H = 2;        // cancelar / reprogramar online hasta 2 h antes
export const DIAS_ADELANTE = 60;         // se puede reservar hasta 60 días adelante
export const OCUPAN = ['confirmada', 'completada', 'no_vino'];

/* ---------- fechas ---------- */

/** Fecha "yyyy-mm-dd" + minutos (hora de Uruguay) → Date */
export function uyAFecha(fecha, min = 0) {
  const [y, m, d] = fecha.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 0, min - OFFSET_UY_MIN));
}

/** Instante → "yyyy-mm-dd" en Uruguay */
export function fechaUy(instante) {
  return new Date(new Date(instante).getTime() + OFFSET_UY_MIN * 60000).toISOString().slice(0, 10);
}

/** Instante → minutos desde la medianoche de Uruguay */
export function minutosUy(instante) {
  const d = new Date(new Date(instante).getTime() + OFFSET_UY_MIN * 60000);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

export const hoyUy = (ahora = new Date()) => fechaUy(ahora);

/** 0 = domingo */
export function diaSemana(fecha) {
  const [y, m, d] = fecha.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay();
}

export function sumarDias(fecha, n) {
  const [y, m, d] = fecha.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n, 12)).toISOString().slice(0, 10);
}

export const hhmm = min => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
export const aMin = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };
export const esFecha = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + 'T12:00:00Z')) && sumarDias(s, 0) === s;

/* ---------- intervalos ---------- */

function normalizar(lista) {
  const orden = lista.filter(i => i.fin > i.inicio).sort((a, b) => a.inicio - b.inicio);
  const out = [];
  for (const i of orden) {
    const u = out[out.length - 1];
    if (u && i.inicio <= u.fin) u.fin = Math.max(u.fin, i.fin);
    else out.push({ inicio: i.inicio, fin: i.fin });
  }
  return out;
}

function restar(base, quitar) {
  let res = normalizar(base);
  for (const q of normalizar(quitar)) {
    const sig = [];
    for (const b of res) {
      if (q.fin <= b.inicio || q.inicio >= b.fin) { sig.push(b); continue; }
      if (q.inicio > b.inicio) sig.push({ inicio: b.inicio, fin: q.inicio });
      if (q.fin < b.fin) sig.push({ inicio: q.fin, fin: b.fin });
    }
    res = sig;
  }
  return res;
}

/** Recorta [inicioIso, finIso) al día `fecha`, en minutos */
function recortarAlDia(fecha, inicioIso, finIso) {
  const d0 = uyAFecha(fecha).getTime();
  const d1 = uyAFecha(sumarDias(fecha, 1)).getTime();
  const s = Math.max(new Date(inicioIso).getTime(), d0);
  const e = Math.min(new Date(finIso).getTime(), d1);
  if (e <= s) return null;
  return { inicio: Math.round((s - d0) / 60000), fin: Math.round((e - d0) / 60000) };
}

/** Minuto desde el cual se puede reservar ese día */
export function reservableDesde(fecha, ahora, anticipacion = ANTICIPACION_MIN) {
  const hoy = hoyUy(ahora);
  if (fecha < hoy) return 24 * 60;
  const desde = Math.ceil((ahora.getTime() + anticipacion * 60000 - uyAFecha(fecha).getTime()) / 60000);
  return Math.max(0, Math.ceil(desde / 5) * 5);
}

/**
 * ctx: { fecha, horarios: [{dia, desde, hasta}], bloqueos: [{inicio, fin}], reservas: [{id, inicio, fin, estado}], ahora, excluir? }
 * Devuelve los tramos libres del día para UNA profesional.
 */
export function tramosLibres(ctx) {
  const dia = diaSemana(ctx.fecha);
  const trabajo = normalizar(ctx.horarios.filter(h => h.dia === dia).map(h => ({ inicio: h.desde, fin: h.hasta })));
  if (!trabajo.length) return [];
  const ocupado = [
    ...ctx.bloqueos.map(b => recortarAlDia(ctx.fecha, b.inicio, b.fin)).filter(Boolean),
    ...ctx.reservas
      .filter(r => r.id !== ctx.excluir && OCUPAN.includes(r.estado))
      .map(r => recortarAlDia(ctx.fecha, r.inicio, r.fin)).filter(Boolean),
    { inicio: 0, fin: reservableDesde(ctx.fecha, ctx.ahora, ctx.anticipacion) }
  ];
  return restar(trabajo, ocupado);
}

/** Inicios posibles (minutos) donde el servicio entra completo */
export function iniciosPosibles(libres, duracion, paso = PASO_MIN) {
  const set = new Set();
  for (const f of libres) {
    if (f.inicio + duracion <= f.fin) set.add(f.inicio);
    for (let t = Math.ceil(f.inicio / paso) * paso; t + duracion <= f.fin; t += paso) set.add(t);
  }
  return [...set].sort((a, b) => a - b);
}

/** ¿Este inicio exacto entra en los tramos libres? */
export function entra(libres, inicioMin, duracion) {
  return libres.some(f => inicioMin >= f.inicio && inicioMin + duracion <= f.fin);
}

/** ¿La clienta puede cancelar / reprogramar sola? */
export function gestionable(reserva, ahora = new Date()) {
  if (reserva.estado !== 'confirmada') return reserva.estado.startsWith('cancelada') ? 'cancelada' : 'cerrada';
  const t = new Date(reserva.inicio).getTime();
  if (t <= ahora.getTime()) return 'pasada';
  if (t - ahora.getTime() < AVISO_GESTION_H * 3600000) return 'tarde';
  return 'ok';
}

/** "099 123 456" → "59899123456"; devuelve null si no parece un celular uruguayo */
export function normalizarCelular(s) {
  let d = String(s || '').replace(/\D/g, '');
  if (d.startsWith('598')) d = d.slice(3);
  if (d.startsWith('0')) d = d.slice(1);
  if (/^9\d{7}$/.test(d)) return '598' + d;
  // Número extranjero con prefijo internacional: se acepta tal cual (8 a 15 dígitos)
  const crudo = String(s || '').trim();
  if (crudo.startsWith('+')) { const x = crudo.replace(/\D/g, ''); if (x.length >= 8 && x.length <= 15) return x; }
  return null;
}

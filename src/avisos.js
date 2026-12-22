/**
 * Avisos por email (opcionales). Se activan solos al configurar en Cloudflare:
 *   RESEND_API_KEY  clave de https://resend.com
 *   REMITENTE       ej. "A J Aesthetic Clinic <turnos@tudominio.uy>" (dominio verificado en Resend)
 *   AVISO_EMAIL     email del negocio que recibe cada turno nuevo, cancelado o reprogramado
 * Sin esas variables no se envía nada y los turnos se ven igual en el panel.
 */
import { fechaUy, minutosUy, hhmm } from './dominio.js';

const DIAS = {
  es: ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'],
  pt: ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
};

function cuando(iso, l = 'es') {
  const f = fechaUy(iso);
  const [y, m, d] = f.split('-').map(Number);
  const dia = DIAS[l][new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay()];
  const fecha = l === 'en' ? `${m}/${d}/${y}` : `${d}/${m}/${y}`;
  return `${dia} ${fecha}, ${hhmm(minutosUy(iso))}`;
}

const TXT = {
  es: {
    nueva: 'Tu turno está reservado', reprogramada: 'Tu turno fue reprogramado', cancelada: 'Tu turno fue cancelado',
    cancelada_local: 'Tuvimos que cancelar tu turno', con: 'con', codigo: 'Código', gestionar: 'Ver, cambiar o cancelar tu turno',
    fin: 'Si necesitás algo, escribinos por WhatsApp.'
  },
  pt: {
    nueva: 'Seu horário está agendado', reprogramada: 'Seu horário foi remarcado', cancelada: 'Seu horário foi cancelado',
    cancelada_local: 'Precisamos cancelar seu horário', con: 'com', codigo: 'Código', gestionar: 'Ver, alterar ou cancelar seu horário',
    fin: 'Se precisar de algo, fale com a gente pelo WhatsApp.'
  },
  en: {
    nueva: 'Your appointment is booked', reprogramada: 'Your appointment was rescheduled', cancelada: 'Your appointment was cancelled',
    cancelada_local: 'We had to cancel your appointment', con: 'with', codigo: 'Code', gestionar: 'View, change or cancel your appointment',
    fin: 'If you need anything, message us on WhatsApp.'
  }
};

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

async function enviar(env, para, asunto, html) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env.REMITENTE, to: [para], subject: asunto, html })
  });
  if (!r.ok) console.error('Resend', r.status, await r.text());
}

/** tipo: nueva | reprogramada | cancelada | cancelada_local */
export async function avisar(env, tipo, reserva, extra = {}) {
  if (!env.RESEND_API_KEY || !env.REMITENTE) return;
  try {
    const enlace = `${extra.origen}/turno.html?t=${reserva.token}`;
    // Al negocio
    if (env.AVISO_EMAIL && tipo !== 'cancelada_local') {
      const titulo = { nueva: 'Turno nuevo', reprogramada: 'Turno reprogramado', cancelada: 'Turno cancelado por la clienta' }[tipo];
      const filas = [
        ['Clienta', reserva.nombre], ['Celular', extra.celular], ['Email', extra.email || '—'],
        ['Servicio', reserva.servicio], ['Con', reserva.profesional], ['Cuándo', cuando(reserva.inicio)],
        extra.antes ? ['Antes era', cuando(extra.antes)] : null, extra.nota ? ['Nota', extra.nota] : null, ['Código', reserva.codigo]
      ].filter(Boolean);
      await enviar(env, env.AVISO_EMAIL, `${titulo}: ${reserva.nombre} · ${cuando(reserva.inicio)}`,
        `<h2 style="font-family:Georgia,serif;color:#3b2b21">${titulo}</h2><table cellpadding="6">${filas.map(([k, v]) =>
          `<tr><td style="color:#6d655e">${k}</td><td><b>${esc(v)}</b></td></tr>`).join('')}</table>
         <p><a href="${extra.origen}/panel/">Abrir el panel</a></p>`);
    }
    // A la clienta, si dejó email
    if (extra.email) {
      const l = TXT[reserva.idioma] ? reserva.idioma : 'es';
      const t = TXT[l];
      await enviar(env, extra.email, `${t[tipo]} · A J Aesthetic Clinic`,
        `<div style="font-family:Arial,sans-serif;color:#2e2925;max-width:520px">
          <h2 style="font-family:Georgia,serif;color:#3b2b21;font-weight:normal">${t[tipo]}</h2>
          <p style="font-size:17px"><b>${esc(reserva.servicio)}</b> ${t.con} ${esc(reserva.profesional)}<br>${esc(cuando(reserva.inicio, l))}</p>
          <p>${t.codigo}: <b>${esc(reserva.codigo)}</b></p>
          ${tipo.startsWith('cancelada') ? '' : `<p><a href="${enlace}" style="color:#3b2b21">${t.gestionar}</a></p>`}
          <p style="color:#6d655e">${t.fin}</p></div>`);
    }
  } catch (e) {
    console.error('avisar', e);
  }
}

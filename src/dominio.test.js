import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  uyAFecha, fechaUy, minutosUy, diaSemana, sumarDias, esFecha, tramosLibres, iniciosPosibles, entra,
  gestionable, normalizarCelular, reservableDesde
} from './dominio.js';

const F = '2027-01-05'; // martes
const horarios = [{ dia: 2, desde: 600, hasta: 780 }, { dia: 2, desde: 900, hasta: 1140 }]; // 10–13 y 15–19
const lejos = new Date('2026-12-01T12:00:00Z');

test('hora de Uruguay (UTC−3)', () => {
  assert.equal(uyAFecha(F, 600).toISOString(), '2027-01-05T13:00:00.000Z');
  assert.equal(fechaUy('2027-01-06T02:30:00Z'), F);       // 23:30 del 5 en Uruguay
  assert.equal(minutosUy('2027-01-06T02:30:00Z'), 23 * 60 + 30);
  assert.equal(diaSemana(F), 2);
  assert.equal(sumarDias('2026-12-31', 1), '2027-01-01');
  assert.ok(esFecha(F));
  assert.ok(!esFecha('2027-02-30'));
});

test('tramos libres restan reservas, bloqueos y canceladas no ocupan', () => {
  const reservas = [
    { id: 'a', inicio: uyAFecha(F, 660).toISOString(), fin: uyAFecha(F, 720).toISOString(), estado: 'confirmada' },
    { id: 'b', inicio: uyAFecha(F, 900).toISOString(), fin: uyAFecha(F, 960).toISOString(), estado: 'cancelada_clienta' }
  ];
  const bloqueos = [{ inicio: uyAFecha(F, 1080).toISOString(), fin: uyAFecha(F, 1140).toISOString() }];
  const libres = tramosLibres({ fecha: F, horarios, bloqueos, reservas, ahora: lejos });
  assert.deepEqual(libres, [{ inicio: 600, fin: 660 }, { inicio: 720, fin: 780 }, { inicio: 900, fin: 1080 }]);
  // Al reprogramar, la propia reserva no cuenta
  const sinA = tramosLibres({ fecha: F, horarios, bloqueos, reservas, ahora: lejos, excluir: 'a' });
  assert.deepEqual(sinA[0], { inicio: 600, fin: 780 });
});

test('el servicio tiene que entrar completo', () => {
  const libres = [{ inicio: 600, fin: 660 }, { inicio: 720, fin: 780 }];
  assert.deepEqual(iniciosPosibles(libres, 60), [600, 720]);
  assert.deepEqual(iniciosPosibles(libres, 45), [600, 615, 720, 735]);
  assert.equal(iniciosPosibles(libres, 90).length, 0);
  assert.ok(entra(libres, 615, 45));
  assert.ok(!entra(libres, 630, 45));
});

test('día sin horario y días pasados no tienen lugar', () => {
  assert.deepEqual(tramosLibres({ fecha: '2027-01-04', horarios, bloqueos: [], reservas: [], ahora: lejos }), []);
  assert.equal(reservableDesde('2026-11-30', lejos), 1440);
});

test('hoy respeta la anticipación mínima', () => {
  const ahora = new Date(uyAFecha(F, 610).getTime()); // 10:10 en Uruguay
  const libres = tramosLibres({ fecha: F, horarios, bloqueos: [], reservas: [], ahora });
  assert.equal(libres[0].inicio, 670); // 11:10
});

test('gestión online hasta 2 h antes', () => {
  const ahora = new Date('2027-01-05T10:00:00Z');
  assert.equal(gestionable({ estado: 'confirmada', inicio: '2027-01-05T13:00:00Z' }, ahora), 'ok');
  assert.equal(gestionable({ estado: 'confirmada', inicio: '2027-01-05T11:30:00Z' }, ahora), 'tarde');
  assert.equal(gestionable({ estado: 'confirmada', inicio: '2027-01-05T09:00:00Z' }, ahora), 'pasada');
  assert.equal(gestionable({ estado: 'cancelada_clienta', inicio: '2027-01-05T13:00:00Z' }, ahora), 'cancelada');
  assert.equal(gestionable({ estado: 'completada', inicio: '2027-01-05T13:00:00Z' }, ahora), 'cerrada');
});

test('celulares uruguayos', () => {
  assert.equal(normalizarCelular('098 041 951'), '59898041951');
  assert.equal(normalizarCelular('+598 91 507 221'), '59891507221');
  assert.equal(normalizarCelular('91507221'), '59891507221');
  assert.equal(normalizarCelular('+55 11 91234 5678'), '5511912345678');
  assert.equal(normalizarCelular('2601 1234'), null);
  assert.equal(normalizarCelular('abc'), null);
});

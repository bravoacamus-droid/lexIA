/**
 * Un «no cumple» o un cero dice su motivo, y la estructura de costos que no
 * cuadra la decide el comité (respuestas de César del 30/12/2026).
 *
 * Sin red, sin base y sin IA; los textos son inventados.
 *
 *   npx tsx scripts/pruebas/motivacion.ts
 */
import { estructuraDeCostosAlComite, fichasSinMotivo, quitaAlgo, reparoDelFundamento, RESOLUCIONES_SOBRE_LA_MOTIVACION } from '../../src/lib/evaluacion/motivacion';
import { matricesParaEtapa } from '../../src/lib/evaluacion/fichas-de-ofertas';
import { criterioEnTexto, CRITERIOS } from '../../src/lib/normativa/criterios-resueltos';
import { reorganizacionDe } from '../../src/lib/evaluacion/reorganizacion-societaria';
import { obligacionSinPlazo } from '../../src/lib/evaluacion/bases/obligaciones-y-listas';
import type { FichaRequisito, ResultadoPostor } from '../../src/lib/evaluacion/etapas';

let fallos = 0;
const ok = (cond: boolean, texto: string, detalle = '') => {
  console.log(`${cond ? '✅' : '❌'} ${texto}${!cond && detalle ? ` — ${detalle}` : ''}`);
  if (!cond) fallos++;
};

console.log('── Lo que no es un motivo ──');
const SIN: Array<[string, string?]> = [
  ['NO'],
  ['No cumple con lo solicitado en las bases.'],
  ['El certificado difiere de los servicios solicitados.'],
  ['No acredita la experiencia adicional del personal clave.', 'Experiencia adicional del personal clave'],
  ['No corresponde otorgar puntaje al postor.'],
  ['Descalificado por no cumplir el requisito exigido.'],
];
for (const [t, q] of SIN) ok(reparoDelFundamento(t, q) !== null, `«${t}»`);

console.log('\n── Lo que sí lo es ──');
const CON: Array<[string, string?]> = [
  ['El postor no presenta la copia simple del certificado ISO 9001:2015 que piden las Bases.', 'Sistema de gestión de la calidad'],
  ['El postor no presentó la experiencia adicional del personal clave.', 'Experiencia adicional del personal clave'],
  ['El certificado de la página 45 es de transporte de carga y las Bases piden seguridad y vigilancia.', 'Certificaciones adicionales del postor'],
  ['Omite el Anexo N° 6.', 'Oferta económica'],
  ['La constancia de la página 12 suma 14 meses y se exigen 24.', 'Experiencia del residente'],
];
for (const [t, q] of CON) ok(reparoDelFundamento(t, q) === null, `«${t}»`, reparoDelFundamento(t, q) ?? '');
ok(quitaAlgo({ resultado: 'cumple', puntaje: 5 }, 10) && !quitaAlgo({ resultado: 'cumple', puntaje: 10 }, 10), 'un puntaje menor al máximo también se motiva; el máximo no');
ok(RESOLUCIONES_SOBRE_LA_MOTIVACION.length === 5, 'las cinco resoluciones que envió César');

const ficha = (x: Partial<FichaRequisito>) => ({ id: 'x', requisito: 'Sostenibilidad social', reglaBases: '', documentoPresentado: '', evidencia: [], jurisprudencia: [], resultado: 'no_cumple', confianza: 'alta', hallazgo: '', ...x }) as FichaRequisito;
const postor = (fichas: FichaRequisito[]) => ({ etapas: [{ etapa: 'evaluacion', omitida: false, resultado: 'cumple', fichas }] }) as unknown as Pick<ResultadoPostor, 'etapas'>;
ok(fichasSinMotivo(postor([ficha({ puntaje: 0, puntajeMaximo: 5, hallazgo: 'No acredita lo solicitado.' })])).length === 1, 'el cero sin explicar se avisa');
ok(fichasSinMotivo(postor([ficha({ resultado: 'cumple', hallazgo: 'Cumple.', puntaje: 5, puntajeMaximo: 5 }), ficha({ resultado: 'revision_humana', hallazgo: 'No cumple.', puntaje: 0, puntajeMaximo: 5 })])).length === 0, 'lo que cumple y lo que está por decidir, no');

console.log('\n── La estructura de costos la decide el comité ──');
const costos = estructuraDeCostosAlComite(ficha({ requisito: 'Precio de la oferta', hallazgo: 'La estructura de costos no cuadra: la suma de sus componentes difiere en S/ 0.01 del total.' }));
ok(costos.resultado === 'revision_humana', 'no deja fuera a nadie por un céntimo');
ok(/10091-2026-TCP-S5/.test(costos.hallazgo) && /8446-2026-TCP-S1/.test(costos.hallazgo) && !/prioriza|prevalece la primera/.test(costos.hallazgo), 'dice las dos posiciones sin preferir ninguna');
ok(estructuraDeCostosAlComite(ficha({ hallazgo: 'El postor no presenta la estructura de costos que piden las Bases, con diferencia del resto.' })).resultado === 'no_cumple', 'no presentarla es otra cosa');
ok(estructuraDeCostosAlComite(ficha({ hallazgo: 'El precio supera la cuantía del procedimiento.' })).resultado === 'no_cumple', 'lo demás del precio no se toca');
const criterio = CRITERIOS.find((c) => c.id === 'estructura_de_costos')!;
ok(criterio.posiciones.length === 2 && !/prioriza/.test(criterio.regla), 'el criterio ya no prioriza ninguna');
ok(/«mil»/.test(CRITERIOS.find((c) => c.id === 'letras_y_precios_unitarios')!.regla) && criterioEnTexto(criterio).includes('Posición 2'), 'y la omisión de «mil» también queda con las dos');
ok(/revision_humana/.test(matricesParaEtapa('admision', [{ id: 'precio_oferta', requisito: 'Precio de la oferta', reglaBases: '' }])), 'la consulta de la admisión lo dice');
ok(/7189-2025-TCP-S4/.test(matricesParaEtapa('evaluacion', [{ id: 's', requisito: 'Sostenibilidad social', reglaBases: '' }])), 'la de la evaluación pide motivar cada cero');

console.log('\n── El cambio de denominación ──');
const cambio = reorganizacionDe({
  ajeno: 'Servicios Andinos Ejemplo S.R.L.',
  propios: ['Nueva Ruta Ejemplo S.A.C.'],
  textoBases: 'El postor que acredita experiencia por reorganización societaria debe presentar adicionalmente el Anexo N° 9',
  textoOferta: '=== Página 1 ===\nPartida registral: cambio de denominación de Servicios Andinos Ejemplo S.R.L. a Nueva Ruta Ejemplo S.A.C., según el asiento B00003 de la partida.',
  contrato: { objeto: 'Mantenimiento', cliente: 'Entidad' },
});
ok(cambio.efecto === 'computa' && /3396-2024-TCE-S6/.test(cambio.nota) && /173-2019\/DTN/.test(cambio.nota), 'la experiencia es suya y se cita lo que envió César', `${cambio.efecto}: ${cambio.nota}`);

console.log('\n── La confidencialidad ──');
ok(obligacionSinPlazo('El contratista guarda reserva aun después de culminado el contrato, mientras la información conserve su carácter confidencial.') === null, '«mientras conserve su carácter confidencial» es válido');

console.log(fallos ? `\n❌ ${fallos} fallo(s)` : '\nMotivación y respuestas del 30/12: todo bien');
process.exit(fallos ? 1 : 0);

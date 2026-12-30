/**
 * El expediente de ofertas del prototipo de César (12/12/2026): datos del
 * órgano evaluador, pendientes, cuantía superada, desempate y decisiones de
 * quien evalúa.
 *
 * Sin red, sin IA y sin base: empresas inventadas. La precalificación va en
 * `precalificacion-ofertas.ts`.
 *
 * Uso: npx tsx scripts/pruebas/actuaciones-ofertas.ts
 */
import { ActuacionRechazada, aplicarActuacion, EsquemaActuacion, type Actuacion, type ResultadoDelExpediente } from '../../src/lib/evaluacion/actuaciones';
import { construirActa } from '../../src/lib/evaluacion/acta';
import { emisionDe } from '../../src/lib/evaluacion/carta';
import { etapasFinales, type OfertaEconomica } from '../../src/lib/evaluacion/economica';
import type { FichaRequisito, ResultadoEtapa, ResultadoPostor } from '../../src/lib/evaluacion/etapas';
import { pendientesDelExpediente } from '../../src/lib/evaluacion/expediente';
import type { LecturaBases } from '../../src/lib/evaluacion/motor';
import { perfilDelProcedimiento } from '../../src/lib/evaluacion/procedimiento';
import { piezasDeLaSolicitud } from '../../src/lib/evaluacion/solicitudes';

let fallas = 0;
const ok = (c: unknown, t: string) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) fallas++;
};
const rechaza = (f: () => unknown, patron: RegExp, t: string) => {
  try {
    f();
    ok(false, `${t} (no lo rechazó)`);
  } catch (e) {
    ok(e instanceof ActuacionRechazada && patron.test((e as Error).message), `${t}: «${(e as Error).message}»`);
  }
};

const ficha = (id: string, x: Partial<FichaRequisito> = {}): FichaRequisito => ({ id, requisito: `Requisito ${id}`, reglaBases: '', documentoPresentado: '', evidencia: [], hallazgo: 'Consta en la oferta.', jurisprudencia: [], resultado: 'cumple', confianza: 'alta', ...x });
const etapa = (e: ResultadoEtapa['etapa'], fichas: FichaRequisito[], resultado: ResultadoEtapa['resultado'] = 'cumple'): ResultadoEtapa => ({
  etapa: e,
  fichas,
  resultado,
  subsanaciones: [],
  fundamento: '',
  ...(e === 'evaluacion' ? { puntaje: fichas.reduce((s, f) => s + (f.puntaje ?? 0), 0) } : {}),
});
const postor = (nombre: string, tecnico: number, extra: Partial<ResultadoPostor> = {}): ResultadoPostor => ({
  postor: nombre,
  etapas: [etapa('admision', [ficha('a1')]), etapa('calificacion', [ficha('c1')]), etapa('evaluacion', [ficha('f1', { puntaje: tecnico, puntajeMaximo: 60 })])],
  puntajeTecnico: tecnico,
  resultadoFinal: 'Evaluado',
  ...extra,
});
const TEXTO = 'BASES INTEGRADAS LICITACIÓN PÚBLICA ABREVIADA PARA BIENES N.° 001-2026 Adquisición de equipos';
const lectura = (cuantiaMonto?: number): LecturaBases => ({
  procedimiento: { numero: 'LP-ABR-1-2026', denominacion: 'Adquisición de equipos', objeto: 'Bienes', cuantiaMonto },
  admision: [],
  calificacion: [],
  factores: [],
  puntajeTecnicoMinimo: null,
  evaluacionEconomica: { tipo: 'simultanea', puntajeMaximo: 40 } as LecturaBases['evaluacionEconomica'],
  advertencias: [],
});
function expediente(postores: ResultadoPostor[], montos: Record<string, number>, cuantia?: number, texto = TEXTO): ResultadoDelExpediente {
  const bases = lectura(cuantia);
  const m = new Map<string, OfertaEconomica | null>(postores.map((p) => [p.postor, montos[p.postor] ? { monto: montos[p.postor], moneda: 'PEN', cita: '' } : null]));
  return { version: 'etapas-1', bases, postores, finales: etapasFinales(postores, m, bases, perfilDelProcedimiento(bases, texto)) };
}
const hacer = (r: ResultadoDelExpediente, ...as: Actuacion[]) => as.reduce((x, a) => aplicarActuacion(x, EsquemaActuacion.parse(a), new Date('2026-12-12T15:00:00Z'), TEXTO), r);
const el = (r: ResultadoDelExpediente, n: string) => r.postores.find((p) => p.postor === n)!;
const tiene = (r: ResultadoDelExpediente, id: string) => pendientesDelExpediente(r).some((p) => p.id.startsWith(id));

console.log('── La mejor oferta supera la cuantía (art. 132) ──');
const caro = () => expediente([postor('ALFAMAR', 60), postor('BETASUR', 40)], { ALFAMAR: 110_000, BETASUR: 95_000 }, 100_000);
let r = caro();
ok(r.finales!.negociacion?.estado === 'por_cubrir' && tiene(r, 'cuantia-superada'), 'queda pendiente consultar a presupuesto');
const total = el(r, 'ALFAMAR').puntajeTotal;
r = hacer(caro(), { accion: 'presupuesto', postor: 'ALFAMAR', confirmado: true, documento: 'Informe 12-2026-OPP' });
ok(r.finales!.negociacion?.estado === 'cubierta' && !tiene(r, 'cuantia-superada'), 'con recursos confirmados deja de estar pendiente');
ok(/confirmada por la oficina de presupuesto \(Informe 12-2026-OPP\)/.test(r.finales!.buenaPro.fundamento), 'y la buena pro lo dice con el documento');
r = hacer(caro(), { accion: 'presupuesto', postor: 'ALFAMAR', confirmado: false });
ok(r.finales!.negociacion?.estado === 'por_negociar', 'sin recursos: toca negociar');
rechaza(() => hacer(r, { accion: 'negociacion', postor: 'ALFAMAR', respuesta: 'sobre_cuantia', monto: 120_000 }), /menor que S\/ 110,000\.00/, 'un monto mayor que la oferta no es una reducción');
rechaza(() => hacer(r, { accion: 'negociacion', postor: 'ALFAMAR', respuesta: 'a_cuantia', monto: 105_000 }), /supera la cuantía/, 'el monto tiene que coincidir con la respuesta elegida (César, doc 23)');
const acordada = hacer(r, { accion: 'negociacion', postor: 'ALFAMAR', respuesta: 'a_cuantia', monto: 99_500, documento: 'el Acta de negociación 01' });
ok(acordada.finales!.negociacion?.estado === 'acordada' && acordada.finales!.buenaPro.postor === 'ALFAMAR', 'acepta dentro de la cuantía: se mantiene la buena pro');
ok(el(acordada, 'ALFAMAR').puntajeTotal === total, 'y el puntaje no cambia con el monto negociado');
ok(/99,500\.00/.test(acordada.acta!), 'el acta adjudica el monto negociado');
let corta = hacer(r, { accion: 'negociacion', postor: 'ALFAMAR', respuesta: 'sobre_cuantia', monto: 105_000 });
ok(corta.finales!.negociacion?.estado === 'insuficiente', 'reduce pero sigue por encima: nueva consulta a presupuesto (132.3)');
corta = hacer(corta, { accion: 'presupuesto', postor: 'ALFAMAR', confirmado: false });
ok(corta.finales!.negociacion?.estado === 'por_revisar', 'tampoco hay recursos para el monto reducido: toca revisar las prestaciones (132.1 b)');
rechaza(() => hacer(corta, { accion: 'siguiente', postor: 'ALFAMAR' }), /agotar la negociación/, 'no se salta al siguiente sin esa revisión');
const noAcepta = hacer(r, { accion: 'negociacion', postor: 'ALFAMAR', respuesta: 'no_acepta', documento: 'Carta 8-2026' });
ok(noAcepta.finales!.negociacion?.estado === 'por_revisar' && noAcepta.finales!.negociacion.postor === 'ALFAMAR', 'que no acepte el precio no cierra la negociación');
const revisar = (monto: number | null, x: object = {}) => ({ accion: 'prestaciones', postor: 'ALFAMAR', noObjecion: true, puntajeIntacto: true, acta: 'el Acta de negociación 02', monto, ...x }) as Actuacion;
rechaza(() => hacer(r, revisar(99_000)), /Primero se registra la respuesta/, 'las prestaciones van después del precio');
rechaza(() => hacer(noAcepta, revisar(99_000, { noObjecion: false })), /no objeción/, 'reducir prestaciones exige la no objeción del área usuaria');
rechaza(() => hacer(noAcepta, revisar(99_000, { puntajeIntacto: false })), /puntaje técnico/, 'y no tocar lo que dio puntaje');
const pactada = hacer(noAcepta, revisar(99_000));
ok(pactada.finales!.negociacion?.estado === 'acordada' && pactada.finales!.buenaPro.postor === 'ALFAMAR' && /sin alterar los aspectos que otorgaron puntaje técnico/.test(pactada.acta!), 'con acuerdo dentro de la cuantía se le adjudica');
const cara = hacer(noAcepta, revisar(104_000));
ok(cara.finales!.negociacion?.estado === 'insuficiente', 'pactado por encima de la cuantía: otra consulta a presupuesto');
const sinFondos = hacer(cara, { accion: 'presupuesto', postor: 'ALFAMAR', confirmado: false });
ok(sinFondos.finales!.negociacion?.estado === 'sin_recursos', 'y si no hay recursos, se puede pasar al siguiente');
for (const [nombre, x] of [
  ['no acepta ni hay acuerdo en las prestaciones', hacer(noAcepta, revisar(null))],
  ['redujo sin alcanzar y no hay acuerdo', hacer(corta, revisar(null, { noObjecion: false }))],
  ['no hay recursos y se pasa al siguiente', hacer(sinFondos, { accion: 'siguiente', postor: 'ALFAMAR' })],
] as const) {
  ok(/\*\*ALFAMAR\*\*: (?:no aceptó reducir su precio|redujo su oferta)/.test(x.acta!) && /Acta de negociación 02/.test(x.acta!), 'el acta dice qué se negoció');
  ok(x.finales!.buenaPro.postor === 'BETASUR' && el(x, 'ALFAMAR').prelacion === 1 && el(x, 'BETASUR').prelacion === 2, `${nombre}: sigue BETASUR y la prelación se conserva (132.2)`);
  ok(/El lugar 2 del orden de prelación corresponde a \*\*BETASUR\*\*/.test(x.acta!) && /No se llegó a un acuerdo con ALFAMAR/.test(x.acta!), 'el acta adjudica a BETASUR y dice por qué');
}
const agotada = hacer(expediente([postor('ALFAMAR', 60)], { ALFAMAR: 110_000 }, 100_000), { accion: 'negociacion', postor: 'ALFAMAR', respuesta: 'no_contesta' }, revisar(null));
ok(agotada.finales!.buenaPro.postor === null && /desierto/.test(agotada.finales!.desierto ?? ''), 'sin más postores con quien negociar: desierto (132.3)');
ok(hacer(agotada, { accion: 'rehacer_cuantia' }).finales!.negociacion?.estado === 'por_cubrir', 'lo registrado se puede deshacer');
rechaza(() => hacer(r, { accion: 'presupuesto', postor: 'BETASUR', confirmado: true }), /no está pendiente/, 'no se registra presupuesto de quien no corresponde');

console.log('\n── Empate (arts. 81 y 98.3) ──');
const iguales = () => expediente([postor('ALFAMAR', 50), postor('BETASUR', 50)], { ALFAMAR: 90_000, BETASUR: 90_000 }, 100_000);
ok(iguales().finales!.buenaPro.empate?.length === 2 && tiene(iguales(), 'empate'), 'empate sin resolver: pendiente');
const sorteado = hacer(iguales(), { accion: 'desempate', postor: 'BETASUR', criterio: 'sorteo' });
ok(sorteado.finales!.buenaPro.postor === 'BETASUR' && el(sorteado, 'ALFAMAR').prelacion === 2, 'con el sorteo registrado gana BETASUR');
ok(/El empate se resolvió por sorteo \(art\. 81 del Reglamento\)/.test(sorteado.acta!), 'y el acta dice que fue por sorteo');
ok(hacer(sorteado, { accion: 'desempate', postor: null }).finales!.buenaPro.empate?.length === 2, 'se puede deshacer');
ok(hacer(sorteado, { accion: 'desempate', postor: 'ALFAMAR', criterio: 'sorteo' }).finales!.buenaPro.postor === 'ALFAMAR', 'y corregir el ganador');
const COMPARACION = 'BASES COMPARACIÓN DE PRECIOS N.° 002-2026';
const pide = { mype: true, remype: true, provincia: false };
const precios = expediente([postor('ALFAMAR', 0, { bonificacion: pide }), postor('BETASUR', 0)], { ALFAMAR: 5000, BETASUR: 5000 }, 6000, COMPARACION);
ok(precios.finales!.perfil?.clase === 'comparacion_precios' && precios.finales!.buenaPro.empate?.length === 2 && /98\.3/.test(precios.finales!.buenaPro.fundamento), 'comparación de precios: va a sorteo sin mirar la condición MYPE');

console.log('\n── Lo que el análisis dejó a quien evalúa ──');
const duda = () => {
  const p = postor('ALFAMAR', 50);
  p.etapas[1] = etapa('calificacion', [ficha('c1', { resultado: 'revision_humana', hallazgo: 'La constancia es ambigua.' })], 'revision_humana');
  return expediente([p, postor('BETASUR', 40)], { ALFAMAR: 90_000, BETASUR: 95_000 }, 100_000);
};
ok(tiene(duda(), 'decidir:calificacion:ALFAMAR'), 'aparece como pendiente en Calificación');
rechaza(() => hacer(duda(), { accion: 'decision', postor: 'ALFAMAR', ficha: 'c1', resultado: 'cumple' }), /fundamento/, 'sin fundamento no se registra');
rechaza(() => hacer(duda(), { accion: 'decision', postor: 'ALFAMAR', ficha: 'a1', resultado: 'no_cumple', fundamento: 'No corresponde al caso.' }), /no está pendiente/, 'lo que el análisis sí resolvió no se cambia por aquí');
rechaza(() => hacer(duda(), { accion: 'decision', postor: 'ALFAMAR', ficha: 'c1', resultado: 'no_cumple', fundamento: 'La constancia no acredita el monto exigido.' }), /qué documento se revisó/, 'descalificar con una frase general no se registra (César, 30/12/2026)');
const fuera = hacer(duda(), { accion: 'decision', postor: 'ALFAMAR', ficha: 'c1', resultado: 'no_cumple', fundamento: 'La constancia no acredita el monto: el folio 45 dice S/ 80 000 y las Bases piden S/ 100 000.' });
ok(fuera.finales!.buenaPro.postor === 'BETASUR' && el(fuera, 'ALFAMAR').etapas[2].omitida && !tiene(fuera, 'decidir'), 'no cumple: queda descalificado y gana BETASUR');
ok(/Decisión de quien evalúa: La constancia no acredita/.test(JSON.stringify(el(fuera, 'ALFAMAR').etapas[1])), 'la ficha guarda la decisión y lo que advirtió el análisis');
const vuelve = hacer(fuera, { accion: 'decision', postor: 'ALFAMAR', ficha: 'c1', resultado: null });
ok(vuelve.finales!.buenaPro.postor === 'ALFAMAR' && el(vuelve, 'ALFAMAR').puntajeTecnico === 50 && tiene(vuelve, 'decidir'), 'al deshacerla recupera su evaluación técnica');
const factor = () => {
  const p = postor('ALFAMAR', 0);
  p.etapas[2] = etapa('evaluacion', [ficha('f1', { resultado: 'revision_humana', puntaje: 0, puntajeMaximo: 60 })]);
  return expediente([p, postor('BETASUR', 40)], { ALFAMAR: 90_000, BETASUR: 95_000 }, 100_000);
};
rechaza(() => hacer(factor(), { accion: 'decision', postor: 'ALFAMAR', ficha: 'f1', resultado: 'cumple', puntaje: 70, fundamento: 'Acredita la certificación.' }), /máximo de este factor es 60/, 'un factor no pasa de su puntaje máximo');
rechaza(() => hacer(factor(), { accion: 'decision', postor: 'ALFAMAR', ficha: 'f1', resultado: 'cumple', puntaje: 55, fundamento: 'Acredita la certificación.' }), /qué documento se revisó/, 'dar menos del máximo también se explica');
ok(el(hacer(factor(), { accion: 'decision', postor: 'ALFAMAR', ficha: 'f1', resultado: 'cumple', puntaje: 55, fundamento: 'Acredita la certificación, pero su alcance no incluye la sede de Ica (folio 12).' }), 'ALFAMAR').puntajeTecnico === 55, 'el puntaje que asigna entra en la suma');

console.log('\n── Oferta por debajo de la cuantía (art. 132.5) ──');
const baja = expediente([postor('ALFAMAR', 50)], { ALFAMAR: 60_000 }, 100_000);
ok(tiene(baja, 'composicion'), 'pendiente decidir si se pide la composición');
rechaza(() => hacer(baja, { accion: 'composicion', postor: 'ALFAMAR', decision: 'solicitar' }), /supuesto/, 'hay que decir por qué supuesto');
ok(!tiene(hacer(baja, { accion: 'composicion', postor: 'ALFAMAR', decision: 'no_solicitar' }), 'composicion'), 'si decide no pedirla, se cierra');
const pedida = hacer(baja, { accion: 'composicion', postor: 'ALFAMAR', decision: 'solicitar', supuesto: 'prestacion_omitida' });
const carta = JSON.stringify(piezasDeLaSolicitud({ tipo: 'composicion', bases: pedida.bases, postor: el(pedida, 'ALFAMAR'), finales: pedida.finales }));
ok(/no se incorpora alguna de las prestaciones requeridas/.test(carta) && /60,000\.00/.test(carta) && /plazo mínimo de dos días hábiles/.test(carta), 'la solicitud lleva el supuesto, el monto y el plazo del 132.6');

console.log('\n── Datos del expediente ──');
const sinCuantia = expediente([postor('ALFAMAR', 60), postor('BETASUR', 40)], { ALFAMAR: 110_000, BETASUR: 95_000 });
ok(!sinCuantia.finales!.negociacion, 'sin la cuantía no se sabe si la oferta la supera');
const datos = {
  organo: 'comite' as const,
  cuantia: 100_000,
  designacion: { documento: 'Resolución 045-2026-GM', fecha: '2026-11-03' },
  integrantes: [{ nombre: 'Persona Ejemplo Uno', cargo: 'Presidente', condicion: 'Experto' }, { nombre: '', cargo: 'Integrante' }],
  sesion: { ciudad: 'Huamanga', fecha: '2026-12-12', hora: '10:00', modalidad: 'virtual' as const },
};
const con = hacer(sinCuantia, { accion: 'datos', datos });
ok(con.finales!.negociacion?.postor === 'ALFAMAR', 'al escribirla se detecta que la mejor oferta la supera');
ok(con.bases.procedimiento.cuantiaMonto === undefined && hacer(con, { accion: 'datos', datos: { ...datos, cuantia: undefined } }).finales!.negociacion === null, 'lo leído de las Bases no se pisa: al borrarla vuelve a como estaba');
for (const t of ['En Huamanga, siendo las 10:00 horas del 12 de diciembre de 2026', 'de manera virtual los integrantes del comité de selección, designados mediante Resolución 045-2026-GM, de fecha 3 de noviembre de 2026', 'Persona Ejemplo Uno', 'S/ 100,000.00', 'El comité de selección deja constancia']) ok(con.acta!.includes(t), `el acta trae «${t}»`);
ok(!/\[Comité \/ OEC/.test(con.acta!) && /\[Comité \/ OEC/.test(construirActa({ bases: sinCuantia.bases, postores: sinCuantia.postores, finales: sinCuantia.finales })), 'sin órgano registrado el acta sigue con su espacio en rojo');
ok(/la Dependencia Encargada de las Contrataciones, a cargo de/.test(construirActa({ bases: con.bases, postores: con.postores, finales: con.finales, expediente: { organo: 'dec' } })), 'con la DEC no se inventa una designación');
const e = emisionDe(con.expediente);
ok(e?.nombreFirmante === 'Persona Ejemplo Uno' && e.firmante === 'presidente del comité de selección' && e.ciudad === 'Huamanga', 'la carta la firma quien preside');
ok(!EsquemaActuacion.safeParse({ accion: 'subsanacion', postor: 'A', notificada: '2026-13-40' }).success, 'una fecha imposible no entra');

console.log('\n── Muestras físicas ──');
const conMuestras = hacer(expediente([postor('ALFAMAR', 60), postor('BETASUR', 40)], { ALFAMAR: 90_000, BETASUR: 95_000 }), { accion: 'datos', datos: { objeto: 'bienes', muestras: true } });
ok(pendientesDelExpediente(conMuestras).filter((p) => p.id.startsWith('muestras:')).length === 2, 'si las Bases las exigen, falta el resultado de cada oferta');
rechaza(() => hacer(conMuestras, { accion: 'muestras', postor: 'ALFAMAR', resultado: 'no_cumple', fundamento: 'mal' }), /concluyó/, 'sin conclusión no se registra');
const sinAlfamar = hacer(conMuestras, { accion: 'muestras', postor: 'ALFAMAR', resultado: 'no_cumple', documento: 'Informe 031-2026-LAB', fundamento: 'La resistencia medida es menor que la exigida.' });
ok(el(sinAlfamar, 'ALFAMAR').etapas[0].resultado === 'no_cumple' && el(sinAlfamar, 'ALFAMAR').etapas[2].omitida && sinAlfamar.finales!.buenaPro.postor === 'BETASUR', 'la que no cumple no se admite y la propuesta pasa a la siguiente');
ok(/Evaluación de las muestras físicas/.test(sinAlfamar.acta!) && /Informe 031-2026-LAB/.test(sinAlfamar.acta!), 'el acta trae el resultado con su informe');
ok(/admisión por decisión de quien evalúa/.test(el(sinAlfamar, 'ALFAMAR').etapas[1].fundamento), 'y no dice que fue por la subsanación');
const devuelta = hacer(sinAlfamar, { accion: 'muestras', postor: 'ALFAMAR', resultado: null });
ok(devuelta.finales!.buenaPro.postor === 'ALFAMAR' && tiene(devuelta, 'muestras:ALFAMAR'), 'se puede deshacer');

console.log('\n── Corregir el postor ──');
const consultado = { ruc: '20100000001', estado: 'consultado' as const, hallazgos: [], consultado: '2026-12-11T10:00:00Z' };
const malLeido = expediente([postor('ALFAMAR SA', 60, { proveedores: [{ nombre: 'ALFAMAR SA', ...consultado }] }), postor('BETASUR', 40, { proveedores: [{ nombre: 'BETASUR', ...consultado }] })], { 'ALFAMAR SA': 90_000, BETASUR: 95_000 });
ok(!tiene(malLeido, 'oece'), 'los dos estaban consultados');
const corregido = hacer(malLeido, { accion: 'identificacion', postor: 'ALFAMAR SA', nombre: 'ALFAMAR S.A.C.' });
ok(corregido.finales!.buenaPro.postor === 'ALFAMAR S.A.C.' && !/ALFAMAR SA\b/.test(corregido.acta!), 'el nombre corregido va a la propuesta y al acta');
ok(el(corregido, 'ALFAMAR S.A.C.').puntajeTotal === el(malLeido, 'ALFAMAR SA').puntajeTotal, 'los puntajes no cambian');
ok(el(corregido, 'ALFAMAR S.A.C.').proveedores?.[0].ruc === '20100000001' && tiene(corregido, 'oece'), 'conserva lo consultado, pero pide repetir la consulta');
rechaza(() => hacer(malLeido, { accion: 'identificacion', postor: 'ALFAMAR SA', nombre: 'betasur' }), /Ya hay otro/, 'no puede llamarse como otro postor');
rechaza(() => hacer(malLeido, { accion: 'identificacion', postor: 'ALFAMAR SA', nombre: 'CONSORCIO X', consorcio: [{ nombre: 'UNO' }] }), /al menos dos/, 'un consorcio de uno no existe');
const comoConsorcio = hacer(malLeido, { accion: 'identificacion', postor: 'ALFAMAR SA', nombre: 'CONSORCIO X', consorcio: [{ nombre: 'UNO SAC', participacion: '60 %' }, { nombre: 'DOS SAC', participacion: '40 %' }] });
ok(el(comoConsorcio, 'CONSORCIO X').consorcio?.length === 2 && !el(comoConsorcio, 'CONSORCIO X').proveedores, 'si resulta ser consorcio, se consulta a sus integrantes');

console.log(fallas ? `\n❌ ${fallas} fallaron` : '\n✅ Todo correcto');
process.exit(fallas ? 1 : 0);

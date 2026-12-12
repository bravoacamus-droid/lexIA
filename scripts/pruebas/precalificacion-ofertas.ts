/**
 * La evaluación con precalificación en dos subetapas (art. 70.3 del
 * Reglamento; prototipo de César, 12/12/2026), pasando por el ejecutor de
 * verdad con una base de datos de mentira en memoria.
 *
 * Sin red, sin IA y sin base. Las llamadas al modelo se dan por agotadas
 * (`fallos`), que es como el ejecutor las deja a quien evalúa.
 *
 * Uso: npx tsx scripts/pruebas/precalificacion-ofertas.ts
 */
import { aplicarActuacion, EsquemaActuacion, type ResultadoDelExpediente } from '../../src/lib/evaluacion/actuaciones';
import { avanzarEvaluacion } from '../../src/lib/evaluacion/ejecucion';
import type { FichaRequisito, ResultadoEtapa } from '../../src/lib/evaluacion/etapas';
import { pendientesDelExpediente } from '../../src/lib/evaluacion/expediente';
import type { LecturaBases } from '../../src/lib/evaluacion/motor';
import { basesDeLaPrecalificacion } from '../../src/lib/evaluacion/ofertas-definitivas';
import { etapasDelPrecalificado } from '../../src/lib/evaluacion/precalificacion';

let fallas = 0;
const ok = (c: unknown, t: string) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) fallas++;
};

const ficha = (id: string, resultado: FichaRequisito['resultado'] = 'cumple'): FichaRequisito => ({ id, requisito: `Requisito ${id}`, reglaBases: '', documentoPresentado: '', evidencia: [], hallazgo: 'Consta en la oferta.', jurisprudencia: [], resultado, confianza: 'alta' });
const etapa = (e: ResultadoEtapa['etapa'], resultado: ResultadoEtapa['resultado'] = 'cumple'): ResultadoEtapa => ({ etapa: e, fichas: [ficha(e, resultado)], resultado, subsanaciones: [], fundamento: 'Sustento.' });
const cortada = (e: ResultadoEtapa['etapa']): ResultadoEtapa => ({ etapa: e, omitida: true, motivoOmision: 'No superó.', fichas: [], resultado: 'no_cumple', subsanaciones: [], fundamento: 'No superó.' });
const TEXTO = 'BASES INTEGRADAS CONCURSO PÚBLICO DE SERVICIOS N.° 001-2026 Servicio de mantenimiento';
const lectura: LecturaBases = {
  procedimiento: { numero: 'CP-1-2026', denominacion: 'Servicio de mantenimiento', objeto: 'Servicio' },
  admision: [],
  calificacion: [],
  factores: [],
  puntajeTecnicoMinimo: null,
  evaluacionEconomica: { tipo: 'posterior', puntajeMaximo: 100, coeficienteTecnico: 0.8, coeficienteEconomico: 0.2 } as LecturaBases['evaluacionEconomica'],
  advertencias: [],
};

/** Una fila de `evaluations` en memoria, con lo poco que le pide el ejecutor. */
function baseDeMentira(fila: Record<string, any>) {
  const consulta = (): any => {
    const q: any = { eq: () => q, is: () => q, select: () => q, maybeSingle: async () => ({ data: fila, error: null }), then: (r: (x: unknown) => unknown) => Promise.resolve({ error: null }).then(r) };
    return q;
  };
  return {
    from: () => ({
      ...consulta(),
      update: (x: Record<string, unknown>) => {
        Object.assign(fila, JSON.parse(JSON.stringify(x)));
        return consulta();
      },
    }),
  } as never;
}
const doc = (postor: string, extra: object = {}) => ({ rol: 'oferta', nombre: `${postor}.pdf`, partes: [], lecturas: [], estado: 'listo', texto: 'Oferta', postor, identificacion: { nombre: postor, esConsorcio: false, integrantes: [] }, proveedores: null, ...extra });
const correr = (fila: Record<string, any>) => avanzarEvaluacion(baseDeMentira(fila), 'x', { plazoMs: 20_000, cierreMs: 20_000 });

async function principal() {
  console.log('── Subetapa inicial ──');
  const fila: Record<string, any> = {
    title: 'Servicio de mantenimiento',
    bases_file_path: 'u/bases.pdf',
    offer_files: [{ name: 'a' }, { name: 'b' }, { name: 'c' }],
    result: null,
    progreso: {
      version: 1,
      vueltas: 0,
      tomosRevisados: true,
      documentos: [{ rol: 'bases', nombre: 'Bases', partes: [], lecturas: [], estado: 'listo', texto: TEXTO }, doc('ALFAMAR S.A.C.'), doc('BETASUR E.I.R.L.'), doc('GAMANORTE S.A.C.')],
      lectura,
      etapas: [[etapa('admision'), etapa('calificacion')], [etapa('admision'), etapa('calificacion', 'revision_humana')], [etapa('admision', 'no_cumple'), cortada('calificacion'), cortada('evaluacion')]],
      fallos: {},
      errores: {},
      expediente: { ruta: 'precalificacion', subetapa: 'inicial' },
    },
  };
  ok((await correr(fila)).estado === 'done', 'termina sin evaluación técnica ni económica');
  let r = fila.result as ResultadoDelExpediente;
  const lista = r.finales!.precalificacion!;
  ok(lista.precalificados.join() === 'ALFAMAR S.A.C.' && lista.porDefinir.join() === 'BETASUR E.I.R.L.' && lista.noPrecalificados.join() === 'GAMANORTE S.A.C.', 'separa precalificados, por definir y no precalificados');
  ok(r.postores[0].etapas[2].omitida && r.postores[0].puntajeTecnico === undefined && !r.finales!.buenaPro.postor, 'sin puntajes ni propuesta de buena pro');
  ok(/ACTA DE PRECALIFICACIÓN/.test(r.acta!) && /LISTA DE POSTORES PRECALIFICADOS/.test(r.acta!) && !/EVALUACIÓN ECONÓMICA DE LAS OFERTAS|OTORGAMIENTO DE LA BUENA PRO|EVALUACIÓN DE LOS FACTORES/.test(r.acta!), 'el acta termina en la lista');
  ok(!pendientesDelExpediente(r).some((p) => /^(cuantia|monto|composicion|empate)/.test(p.id)), 'no pide la cuantía ni los montos');
  const previaAbierta = await basesDeLaPrecalificacion(baseDeMentira({ title: 't', status: 'done', bases_file_path: 'u/b.pdf', lectura, postores: r.postores, lista, expediente: r.expediente, texto: TEXTO }), 'u', 'x');
  ok('rechazo' in previaAbierta && /BETASUR/.test(previaAbierta.rechazo), 'con uno por definir todavía no se pasa a las ofertas definitivas');
  r = aplicarActuacion(r, EsquemaActuacion.parse({ accion: 'decision', postor: 'BETASUR E.I.R.L.', ficha: 'calificacion', resultado: 'cumple', fundamento: 'La experiencia consta en los contratos presentados.' }), new Date(), TEXTO);
  ok(r.finales!.precalificacion?.precalificados.length === 2 && !r.finales!.precalificacion.porDefinir.length, 'la decisión de quien evalúa completa la lista');
  r = aplicarActuacion(r, EsquemaActuacion.parse({ accion: 'datos', datos: { ruta: 'negociacion' } }), new Date(), TEXTO);
  ok(r.expediente?.subetapa === 'inicial' && !!r.finales!.precalificacion, 'editar los datos no la saca de la precalificación');

  console.log('\n── Ofertas definitivas ──');
  const previa = await basesDeLaPrecalificacion(baseDeMentira({ title: 't', status: 'done', bases_file_path: 'u/b.pdf', lectura, postores: r.postores, lista: r.finales!.precalificacion, expediente: r.expediente, texto: TEXTO }), 'u', 'x');
  if ('rechazo' in previa) throw new Error(previa.rechazo);
  ok(previa.postores.map((p) => p.postor).join() === 'ALFAMAR S.A.C.,BETASUR E.I.R.L.' && previa.bases?.texto === TEXTO, 'toma la lista y las Bases ya leídas');
  const nueva: Record<string, any> = { title: 'Definitivas', bases_file_path: 'u/b.pdf', offer_files: [], result: null, progreso: { version: 1, expediente: { subetapa: 'final', precalificacion: { evaluacion: 'x', postores: previa.postores } }, basesHeredadas: previa.bases } };
  // La primera vuelta, sin ofertas, muestra cómo quedan las Bases heredadas.
  await correr(nueva);
  ok((nueva.result as ResultadoDelExpediente).bases.procedimiento.numero === 'CP-1-2026' && nueva.textos?.bases === TEXTO, 'las Bases no se vuelven a leer');
  const agotados = Object.fromEntries([0, 1].flatMap((i) => [[`etapa:${i}:evaluacion`, 9], [`monto:${i}`, 9]]));
  const final: Record<string, any> = {
    title: 'Definitivas',
    bases_file_path: 'u/b.pdf',
    offer_files: [{ name: 'a' }, { name: 'd' }],
    result: null,
    progreso: {
      version: 1,
      vueltas: 0,
      tomosRevisados: true,
      documentos: [{ rol: 'bases', nombre: 'Bases', partes: [], lecturas: [], estado: 'listo', texto: TEXTO }, doc('Alfamar SAC'), doc('DELTA S.A.C.')],
      lectura,
      etapas: [[], []],
      fallos: agotados,
      errores: {},
      expediente: { subetapa: 'final', precalificacion: { evaluacion: 'x', postores: previa.postores } },
    },
  };
  ok((await correr(final)).estado === 'done', 'la segunda subetapa termina');
  const f = final.result as ResultadoDelExpediente;
  ok(f.postores[0].etapas[0].resultado === 'cumple' && f.postores[0].etapas[1].resultado === 'cumple' && !f.postores[0].etapas[2].omitida, 'al precalificado no se le repite la admisión ni la calificación (aunque su nombre se escriba distinto)');
  ok(f.postores[1].etapas[0].resultado === 'revision_humana' && /no figura en la lista/.test(f.postores[1].etapas[0].fichas[0].hallazgo), 'quien no figura en la lista queda para que lo decida quien evalúa');
  ok(/SUBETAPA INICIAL DE PRECALIFICACIÓN/.test(f.acta!) && /EVALUACIÓN DE LOS FACTORES/.test(f.acta!) && !/DETALLE DE LAS OFERTAS EN LA ETAPA DE ADMISIÓN/.test(f.acta!) && /OTORGAMIENTO DE LA BUENA PRO/.test(f.acta!), 'el acta parte de la lista y sigue con la técnica');
  const cambio = etapasDelPrecalificado('CONSORCIO SUR', ['UNO SAC', 'TRES SAC'], [{ postor: 'Consorcio Sur', integrantes: ['UNO S.A.C.', 'DOS S.A.C.'] }]);
  ok(cambio[0].resultado === 'revision_humana' && /no coinciden/.test(cambio[0].fichas[0].hallazgo), 'si el consorcio cambió de integrantes, se avisa');
  ok(etapasDelPrecalificado('CONSORCIO DEL SUR', ['DOS SAC', 'UNO SAC'], [{ postor: 'Consorcio Sur', integrantes: ['UNO S.A.C.', 'DOS S.A.C.'] }])[0].resultado === 'cumple', 'con los mismos integrantes se reconoce aunque cambie el nombre');

  console.log(fallas ? `\n❌ ${fallas} fallaron` : '\n✅ Todo correcto');
  process.exit(fallas ? 1 : 0);
}
void principal();

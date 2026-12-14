/**
 * Lo que respondió César el 11/12/2026 sobre el Buscador del OECE: la
 * inhabilitación vigente deja no admitido, la consulta consta en el acta y
 * la multa impaga solo lleva un aviso para el contrato.
 *
 * Sin red, sin IA y sin base: empresas inventadas.
 *
 * Uso: npx tsx scripts/pruebas/impedimento.ts
 */
import { perfilDelProcedimiento } from '../../src/lib/evaluacion/procedimiento';
import { construirActa } from '../../src/lib/evaluacion/acta';
import type { ResultadoEtapa, ResultadoPostor } from '../../src/lib/evaluacion/etapas';
import { aplicarImpedimento, excluidoPorImpedimento, ID_IMPEDIMENTO, recalcular, sinImpedimento, yaVencio } from '../../src/lib/evaluacion/impedimento';
import type { LecturaBases } from '../../src/lib/evaluacion/motor';
import { avisoDeMulta, conservarLoComprobado, constanciaDe, leerFichaDelOece, nivelDe, type ConsultaDeProveedor } from '../../src/lib/evaluacion/proveedores-oece';
import { corteDePapelera, quedaEnPapelera } from '../../src/lib/evaluacion/plazo-papelera';

let fallas = 0;
const ok = (c: unknown, t: string) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) fallas++;
};

const HOY = new Date('2026-12-11T15:30:45Z');
const bien = { codigo: '00', mensajes: { data: null } };
const consulta = (nombre: string, antecedentes: object = {}, extra: Partial<ConsultaDeProveedor> = {}): ConsultaDeProveedor => {
  const imp = (k: string) => ({ resultadoT01: bien, [k]: [] });
  const leida = leerFichaDelOece({
    resultadoT01: bien,
    datosSunat: { resultadoT01: bien, razon: nombre, estado: 'ACTIVO', condicion: 'HABIDO' },
    antecedentes: { resultadoT01: bien, sanciones: [], medidasCautelares: [], inhsJudicial: [], inhsAdministrativa: [], penalidades: [], ...antecedentes },
    impedimentos: {
      resultadoT01: bien,
      autoridadesVigentes: imp('autoridades'), servidoresSancionados: imp('servidoresSanc'), abogadoSancionado: imp('sanciones'), sancionesTCE: imp('sanciones'),
      inhabsMJ: imp('inhabilitaciones'), inhabsAD: imp('inhabilitaciones'), jueces: imp('jueces'), funcionariosCgr: imp('funcionarios'), famFuncionariosCgr: imp('famfuncionarios'),
    },
  })!;
  return { nombre, ruc: '20999999901', estado: 'consultado', consultado: HOY.toISOString(), ...leida, ...extra };
};
const inhab = { descripcion: 'INHABILITACION TEMPORAL', nroRes: '1234-2026-TCP-S2', fechaResol: '01/10/2026', fechaIni: '10/10/2026', fechaFin: '10/04/2027', vigente: true };
const multa = { descripcion: 'MULTA', montoTexto: '24750.00', nroRes: '000-2023-TCE-S5', fechaIni: '06/03/2023', fechaFin: '06/06/2023', vigente: false, indPago: 'NO PAGADO' };

const ficha = (id: string, resultado = 'cumple', puntaje?: number) =>
  ({ id, requisito: id, reglaBases: '', documentoPresentado: '', evidencia: [], hallazgo: 'Cumple.', jurisprudencia: [], resultado, confianza: 'alta', ...(puntaje === undefined ? {} : { puntaje, puntajeMaximo: 40 }) }) as never;
const etapa = (e: string, fichas: never[], puntaje?: number) => ({ etapa: e, fichas, resultado: 'cumple', subsanaciones: [], fundamento: '', puntaje }) as unknown as ResultadoEtapa;
const postor = (nombre: string, tecnico: number, monto: number, proveedores: ConsultaDeProveedor[], mas: Partial<ResultadoPostor> = {}): ResultadoPostor => ({
  postor: nombre,
  etapas: [etapa('admision', [ficha('Anexo N° 1')]), etapa('calificacion', [ficha('Experiencia del postor')]), etapa('evaluacion', [ficha('Garantía comercial', 'cumple', tecnico)], tecnico)],
  puntajeTecnico: tecnico,
  resultadoFinal: 'Evaluado',
  ofertaEconomica: { monto, moneda: 'PEN', cita: '' },
  proveedores,
  ...mas,
});
const BASES = {
  procedimiento: { entidad: 'Entidad de prueba', cuantiaMonto: 120000 },
  admision: [{ id: 'Anexo N° 1', requisito: 'Declaración jurada: impedimento para contratar con el Estado' }],
  calificacion: [{ id: 'Experiencia del postor', requisito: 'Experiencia del postor' }],
  factores: [{ id: 'Garantía comercial', requisito: 'Garantía comercial', puntajeMaximo: 40 }],
  evaluacionEconomica: { tipo: 'simultanea', puntajeMaximo: 60 },
  advertencias: [],
} as unknown as LecturaBases;

console.log('── 1. Inhabilitación vigente: no admitido ──');
const limpio = consulta('ALFAMAR S.A.C.');
const alfa = postor('ALFAMAR S.A.C.', 30, 110000, [limpio]);
const beta = postor('BETASUR E.I.R.L.', 40, 100000, [consulta('BETASUR E.I.R.L.', { sanciones: [inhab] })]);
const fuera = aplicarImpedimento(beta, HOY);
const suFicha = fuera.etapas[0].fichas.find((f) => f.id === ID_IMPEDIMENTO)!;
ok(fuera.etapas[0].resultado === 'no_cumple' && excluidoPorImpedimento(fuera), 'queda no admitido');
ok(
  /Impedimento Tipo 4\.A por inhabilitación temporal vigente dictada por el Tribunal de Contrataciones Públicas mediante Resolución N\.º 1234-2026-TCP-S2, con vigencia hasta el 10\/04\/2027/.test(suFicha.hallazgo),
  'con el motivo que redactó César: tipo, resolución y fecha',
);
ok(/artículo 30, numeral 30\.1, inciso 4/.test(suFicha.norma ?? '') && suFicha.subsanable === false, 'con su norma, y no es subsanable');
ok(/1234-2026-TCP-S2.*10\/04\/2027/.test(fuera.etapas[0].fundamento), 'el fundamento de la etapa no se corta antes de la resolución');
ok(fuera.etapas.slice(1).every((e) => e.omitida) && fuera.puntajeTecnico === undefined, 'no se califica ni se le da puntaje');
ok(aplicarImpedimento(alfa, HOY) === alfa, 'al que no tiene registros no se le toca nada');

const enConsorcio = aplicarImpedimento(postor('CONSORCIO DELTA', 30, 1, [limpio, consulta('BETASUR E.I.R.L.', { sanciones: [inhab] })], { consorcio: [{ nombre: 'ALFAMAR S.A.C.' }, { nombre: 'BETASUR E.I.R.L.' }] }), HOY);
ok(excluidoPorImpedimento(enConsorcio) && /^BETASUR E\.I\.R\.L\., integrante del consorcio/.test(enConsorcio.etapas[0].fichas[0].hallazgo), 'en consorcio basta un integrante, y dice cuál');
const definitiva = aplicarImpedimento(postor('X S.A.C.', 1, 1, [consulta('X S.A.C.', { sanciones: [{ ...inhab, descripcion: 'DEFINITIVA', fechaFin: '' }] })]), HOY);
ok(/inhabilitación definitiva.*sin fecha de término/.test(definitiva.etapas[0].fichas[0].hallazgo), 'la definitiva no inventa fecha');

console.log('\n── Lo que no se decide solo ──');
const caso = (a: object, extra: Partial<ConsultaDeProveedor> = {}) => aplicarImpedimento(postor('X S.A.C.', 30, 1, [consulta('X S.A.C.', a, extra)]), HOY);
const enRevision = (p: ResultadoPostor) => p.etapas[0].resultado === 'revision_humana' && !p.etapas[1].omitida && p.puntajeTecnico === 30;
ok(enRevision(caso({ sanciones: [inhab], medidasCautelares: [{ descripcion: 'SUSPENSION', vigente: true }] })), 'con una medida cautelar vigente, lo ve el comité');
ok(enRevision(caso({ sanciones: [{ ...inhab, fechaFin: '10/12/2026' }] })), 'marcada vigente con la fecha ya cumplida: lo ve el comité');
ok(!enRevision(caso({ sanciones: [{ ...inhab, fechaFin: '11/12/2026' }] })), 'el último día todavía rige');
ok(enRevision(caso({ sanciones: [{ ...inhab, vigente: undefined }] })), 'sin dato de vigencia: lo ve el comité');
function intacto(p: ResultadoPostor) {
  return p.etapas[0].resultado === 'cumple' && p.etapas[0].fichas.length === 1;
}
ok(intacto(caso({ sanciones: [{ ...inhab, vigente: false }] })), 'una inhabilitación cumplida no afecta');
ok(intacto(caso({ sanciones: [inhab] }, { estado: 'otro_proveedor' })), 'lo de otra empresa no se le achaca');
ok(yaVencio('10/12/2026', HOY) && !yaVencio('11/12/2026', HOY) && !yaVencio(undefined, HOY), 'las fechas se comparan en día de Lima');

console.log('\n── Judicial, de otra autoridad y multa en curso (César, 13 y 14/12/2026) ──');
const primera = (p: ResultadoPostor) => p.etapas[0].fichas[0];
const judicial = caso({ inhsJudicial: [{ descripcion: 'INHABILITACION', vigente: true }] });
ok(excluidoPorImpedimento(judicial) && /Impedimento Tipo 4\.B por inhabilitación judicial vigente \(art\. 30 de la Ley N\.º 32069\)/.test(primera(judicial).hallazgo), 'la judicial vigente: no admitido, Tipo 4.B');
ok(!/4\.A/.test(primera(judicial).hallazgo + primera(judicial).norma), 'sin llamarla Tipo 4.A, que la Ley reserva al Tribunal');
const deLaContraloria = { inhsAdministrativa: [{ descripcion: 'INHABILITACION', fechaFin: '31/12/2027', vigente: true }] };
const administrativa = caso(deLaContraloria, { ruc: '10999999901' });
ok(excluidoPorImpedimento(administrativa) && /Tipo 4\.D/.test(primera(administrativa).hallazgo) && /Tipo 4\.D/.test(primera(administrativa).norma ?? ''), 'la administrativa vigente de una persona natural: no admitido, Tipo 4.D');
const deEmpresa = caso(deLaContraloria, { ruc: '20999999901' });
ok(enRevision(deEmpresa) && !excluidoPorImpedimento(deEmpresa) && /personas naturales.*no a la empresa.*firmó la oferta o sus anexos, la oferta no es válida/.test(primera(deEmpresa).hallazgo), 'si el postor es una empresa, no la excluye: el comité ve si el inscrito firma');
ok(/Tipo 4\.D/.test(primera(deEmpresa).norma ?? ''), 'con su tipo');
const vinculado = leerFichaDelOece({ datosSunat: { razon: 'X S.A.C.' }, impedimentos: { servidoresSancionados: { servidoresSanc: [{}] }, jueces: { jueces: [{}] } } })!.hallazgos.map((h) => h.texto);
ok(/esa persona no puede representarla/.test(vinculado[0]) && !/representarla/.test(vinculado[1]), 'del vinculado sancionado dice qué mirar; de los demás registros, no');
ok(intacto(caso({ inhsJudicial: [{ descripcion: 'INHABILITACION', vigente: false }] })), 'la judicial cumplida no afecta');
ok(enRevision(caso({ inhsJudicial: [{ descripcion: 'INHABILITACION' }] })) && enRevision(caso({ inhsAdministrativa: [{ descripcion: 'INHABILITACION', fechaFin: '01/12/2026', vigente: true }] })), 'sin dato de vigencia o con la fecha cumplida: lo ve el comité');
const enCurso = { ...multa, fechaIni: '01/11/2026', fechaFin: '01/02/2027', vigente: true };
const suspendida = caso({ sanciones: [enCurso] });
ok(intacto(suspendida) && suspendida.puntajeTecnico === 30, 'multa impaga con la suspensión en curso: se admite y se evalúa normalmente, sin pasar por el comité');
ok(/No impide admitir ni evaluar.*Ficha Única del Proveedor.*Cláusula de Compromiso de Pago de Multa/.test(avisoDeMulta(suspendida.proveedores) ?? ''), 'y avisa de la cláusula si gana');
ok(/Multa impaga.*no afecta la admisión ni la evaluación/.test(constanciaDe(suspendida.proveedores![0])) && !/suspensi/i.test(constanciaDe(suspendida.proveedores![0])), 'el acta lo deja constar sin hablar de una suspensión');
ok([{ fechaFin: '' }, { indPago: '' }, { indPago: 'PAGADO' }].every((x) => intacto(caso({ sanciones: [{ ...enCurso, ...x }] }))), 'sin fecha, sin dato del pago o pagada: tampoco afecta');
const sinPago = avisoDeMulta([consulta('X', { sanciones: [{ ...enCurso, indPago: '' }] })]) ?? '';
ok(/no dice si está pagada/.test(sinPago) && /si sigue impaga/.test(sinPago) && !/registra multa impaga/.test(sinPago), 'sin dato del pago, pide verificarlo y no afirma que la deba');
ok(nivelDe(suspendida.proveedores![0]) === 'antecedentes', 'en pantalla no es una alerta');

console.log('\n── 3. Multa impaga con el periodo cumplido ──');
const conMulta = caso({ sanciones: [multa] });
ok(intacto(conMulta) && conMulta.puntajeTecnico === 30, 'admitido y evaluado con normalidad');
const aviso = avisoDeMulta(conMulta.proveedores) ?? '';
ok(/De resultar adjudicatario.*Cláusula de Compromiso de Pago de Multa.*10 %/.test(aviso) && /58\.3.*365\.1/.test(aviso), 'avisa de la cláusula del contrato, con su norma');
ok(avisoDeMulta([consulta('X', { sanciones: [{ ...multa, indPago: 'PAGADO' }] })]) === null, 'la multa pagada no genera aviso');

console.log('\n── Puntajes y prelación de los demás ──');
const todos = () => [alfa, beta].map((p) => structuredClone(p));
const antes = todos();
recalcular(antes, BASES);
const ganabaBeta = antes[1].prelacion === 1 && antes[0].puntajeEconomico! < 60;
const despues = antes.map((p) => aplicarImpedimento(p, HOY));
const finales = recalcular(despues, BASES);
ok(ganabaBeta, 'antes ganaba la inhabilitada y fijaba la menor oferta');
ok(despues[0].prelacion === 1 && despues[0].puntajeEconomico === 60 && finales.buenaPro.postor === 'ALFAMAR S.A.C.', 'fuera ella, la menor oferta es la de la otra y gana');
ok(despues[1].prelacion === undefined && despues[1].puntajeTotal === undefined, 'la inhabilitada queda sin puntaje ni prelación');
const otra = aplicarImpedimento(aplicarImpedimento(despues[1], HOY), HOY);
ok(otra.etapas[0].fichas.length === 2, 'repetir la consulta no duplica la ficha');
const vuelta = [despues[0], aplicarImpedimento({ ...despues[1], proveedores: [consulta('BETASUR E.I.R.L.')] }, HOY)];
recalcular(vuelta, BASES);
ok(vuelta[1].prelacion === 1 && vuelta[1].puntajeTecnico === 40 && !vuelta[1].antesDelImpedimento, 'si la inhabilitación deja de figurar, recupera su evaluación');
ok(sinImpedimento(alfa) === alfa, 'sin impedimento aplicado no hay nada que deshacer');

console.log('\n── 2. Constancia en el acta ──');
const acta = construirActa({ bases: BASES, postores: despues, finales });
ok(/CONSTANCIA DE VERIFICACIÓN DE IMPEDIMENTOS Y SANCIONES EN EL BUSCADOR OECE \/ PLADICOP/.test(acta), 'lleva el apartado que pidió César');
ok(/20999999901/.test(acta) && /11\/12\/2026, 10:30:45/.test(acta), 'con el RUC y la fecha y hora de Lima');
ok(/Sin inhabilitaciones vigentes/.test(acta) && /Inhabilitación o sanción vigente/.test(acta), 'con el resultado de cada uno');
ok(/No admitida \(impedimento Tipo 4\.A\)/.test(acta), 'el cuadro dice por qué no fue admitida');
const ganaConMulta = [postor('ALFAMAR S.A.C.', 30, 1000, [consulta('ALFAMAR S.A.C.', { sanciones: [multa] })])];
const actaMulta = construirActa({ bases: BASES, postores: ganaConMulta, finales: recalcular(ganaConMulta, BASES) });
ok((actaMulta.match(/Cláusula de Compromiso de Pago de Multa/g) ?? []).length === 2, 'la multa del ganador se avisa en la constancia y en la buena pro');
ok(!/CONSTANCIA DE VERIFICACIÓN/.test(construirActa({ bases: BASES, postores: [postor('A', 1, 1, [])] })), 'sin consulta no se inventa la constancia');
ok(!/Sin inhabilitaciones/.test(constanciaDe({ ...limpio, incompleto: true })) && !/Sin inhabilitaciones/.test(constanciaDe({ ...limpio, estado: 'sin_respuesta' })), 'si el OECE no contestó del todo, no da por limpio a nadie');

console.log('\n── Bases con vicio de nulidad (César, 14/12/2026) ──');
const CON_90 = { ...BASES, procedimiento: { ...BASES.procedimiento, numero: 'LICITACIÓN PÚBLICA ABREVIADA PARA BIENES N° 1' }, factores: [{ ...BASES.factores[0], puntajeMaximo: 10 }], evaluacionEconomica: { tipo: 'simultanea', puntajeMaximo: 90 } } as unknown as LecturaBases;
const viciado = [postor('ALFAMAR S.A.C.', 10, 100000, []), postor('GAMA S.A.C.', 5, 110000, [])];
const conVicio = recalcular(viciado, CON_90, { perfil: perfilDelProcedimiento(CON_90, 'LICITACIÓN PÚBLICA ABREVIADA PARA BIENES N° 1') } as never);
ok(conVicio.buenaPro.postor === null && /nulidad/.test(conVicio.buenaPro.fundamento), 'con 90 puntos al precio no se otorga la buena pro');
ok(viciado[0].prelacion === 1 && /Como referencia.*ALFAMAR/.test(construirActa({ bases: CON_90, postores: viciado, finales: conVicio })), 'el orden queda como referencia en el acta');

const caida: ConsultaDeProveedor = { nombre: 'BETASUR E.I.R.L.', estado: 'sin_respuesta', hallazgos: [], consultado: '2026-12-12T00:00:00Z' };
ok(conservarLoComprobado(beta.proveedores, [caida])[0].hallazgos.length === 1, 'si el OECE se cae al repetir, no se borra lo comprobado');
ok(conservarLoComprobado(undefined, [caida])[0] === caida, 'sin consulta previa queda como sin respuesta');

console.log('\n── 4. Papelera: 30 días ──');
ok(corteDePapelera(HOY) === '2026-11-11T15:30:45.000Z', 'el corte es a los 30 días calendario');
ok(quedaEnPapelera('2026-12-11T15:30:45Z', HOY) === 'Se borra en 30 días' && quedaEnPapelera('2026-11-12T15:30:45Z', HOY) === 'Se borra en 1 día' && quedaEnPapelera('2026-11-01T00:00:00Z', HOY) === 'Se borra hoy', 'la pantalla dice cuánto le queda');

console.log(fallas ? `\n${fallas} falla(s)` : '\nTodo bien');
process.exit(fallas ? 1 : 0);

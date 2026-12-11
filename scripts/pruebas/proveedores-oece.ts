/**
 * La consulta de los postores en el Buscador de Proveedores del OECE
 * (César, 11/12/2026, pregunta 13). Sin red ni base: las respuestas son
 * inventadas, con la forma de las reales.
 *
 * Con `--ruc 20… --nombre "…"` hace además UNA consulta de verdad.
 *
 * Uso: npx tsx scripts/pruebas/proveedores-oece.ts
 */
import {
  consultarProveedores,
  leerFichaDelOece,
  mismoProveedor,
  nivelDe,
  rucsPosibles,
  rucValido,
  sujetosDelPostor,
  type Pedir,
} from '../../src/lib/evaluacion/proveedores-oece';

let fallas = 0;
const ok = (c: unknown, t: string) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) fallas++;
};

const bien = { codigo: '00', mensaje: 'Procesamiento completado.', mensajes: { data: null } };
/** La respuesta de un proveedor sin nada, con lo que se quiera cambiar. */
const ficha = (razon: string, antecedentes: object = {}, impedimentos: object = {}, sunat: object = {}) => ({
  resultadoT01: bien,
  datosSunat: { resultadoT01: bien, razon, estado: 'ACTIVO', condicion: 'HABIDO', ...sunat },
  conformacion: { socios: [{ razonSocial: 'PERSONA SOCIA DE PRUEBA', nroDocumento: '00000000' }] },
  antecedentes: {
    resultadoT01: { ...bien, mensajes: { data: ['00', '00', '00', '00', '00'] } },
    sanciones: [], medidasCautelares: [], inhsJudicial: [], inhsAdministrativa: [], penalidades: [],
    ...antecedentes,
  },
  impedimentos: {
    resultadoT01: bien,
    autoridadesVigentes: { resultadoT01: bien, autoridades: [] },
    servidoresSancionados: { resultadoT01: bien, servidoresSanc: [] },
    abogadoSancionado: { resultadoT01: bien, sanciones: [] },
    sancionesTCE: { resultadoT01: bien, sanciones: [] },
    inhabsMJ: { resultadoT01: bien, inhabilitaciones: [] },
    inhabsAD: { resultadoT01: bien, inhabilitaciones: [] },
    jueces: { resultadoT01: bien, jueces: [] },
    gruposEconomicos: { resultadoT01: bien, gruposeconomicos: [] },
    funcionariosCgr: { resultadoT01: bien, funcionarios: [] },
    famFuncionariosCgr: { resultadoT01: bien, famfuncionarios: [] },
    ...impedimentos,
  },
});
const multa = { descripcion: 'MULTA', montoTexto: '24750.00', fechaResol: '15/02/2023', nroRes: '000-2023-TCE-S5', periodo: '3 MESES', fechaIni: '06/03/2023', fechaFin: '06/06/2023', motivos: ['b) Incumplir con su obligación de perfeccionar el contrato.'], vigente: false, indPago: 'NO PAGADO' };

/** Un RUC inventado con su dígito verificador. */
const ruc = (diez: string) => Array.from({ length: 10 }, (_, d) => `${diez}${d}`).find(rucValido)!;
const A = ruc('2099999990');
const B = ruc('2099999991');

void (async () => {
  // ── RUC ──
  ok(rucValido('20131312955'), 'acepta un RUC real (el de la SUNAT)');
  ok(!rucValido('20131312956') && !rucValido('2013131295') && !rucValido('99131312955'), 'rechaza el que no cuadra con su dígito verificador');

  // ── Nombres ──
  ok(mismoProveedor('ARLETTCONS S.A.C.', '"ARLETTCONS S.A.C. "'), 'la misma empresa con comillas del registro');
  ok(mismoProveedor('AGUILAR HUAYLLA MOISES', 'MOISES AGUILAR HUAYLLA'), 'la misma persona con el nombre en otro orden');
  ok(mismoProveedor('INVESTMENTS GLOBO SAC', 'INVESTMENTS GLOBO S.A.C.'), 'SAC y S.A.C.');
  ok(mismoProveedor('ARLETCONS S.A.C.', 'ARLETTCONS S.A.C.'), 'con una letra que el OCR leyó mal');
  ok(!mismoProveedor('MARVI CONSTRUCTORA & CONTRATISTAS GENERALES S.A.C.', 'SOILTEST PERU S.R.L.'), 'caso de Ayacucho: el RUC era de otra empresa');
  ok(!mismoProveedor('MARVI CONSTRUCTORA & CONTRATISTAS GENERALES S.A.C.', 'ARABYA CONTRATISTAS GENERALES S.A.C.'), '«contratistas generales» no hace iguales a dos empresas');

  // ── De dónde sale el RUC ──
  const oferta = `ANEXO N° 1 — ALFAMAR CONTRATISTAS S.A.C., con RUC N° ${A} … ${'x '.repeat(400)} CONTRATO con BETASUR E.I.R.L., RUC ${B}`;
  ok(rucsPosibles('ALFAMAR CONTRATISTAS S.A.C.', undefined, oferta).join() === A, 'toma el RUC escrito junto al nombre del postor y no el de su cliente');
  ok(rucsPosibles('ALFAMAR CONTRATISTAS S.A.C.', B, oferta).join() === `${B},${A}`, 'el que leyó el modelo va primero y el de la oferta queda de respaldo');

  // ── Lectura ──
  const limpia = leerFichaDelOece(ficha('ALFAMAR CONTRATISTAS S.A.C.'))!;
  ok(limpia.hallazgos.length === 0 && !limpia.incompleto, 'sin registros');
  const conMulta = leerFichaDelOece(ficha('ALFAMAR S.A.C.', { sanciones: [multa] }))!;
  const base = { nombre: 'ALFAMAR', estado: 'consultado' as const, consultado: '' };
  ok(nivelDe({ ...base, ...conMulta }) === 'antecedentes', 'una multa con el periodo cumplido es un antecedente, no una alerta');
  ok(/000-2023-TCE-S5.*06\/03\/2023 al 06\/06\/2023.*no pagado/.test(conMulta.hallazgos[0].texto) && /S\/ 24,750\.00/.test(conMulta.hallazgos[0].texto), 'con su resolución, fechas, monto y estado de pago');
  ok(nivelDe({ ...base, ...leerFichaDelOece(ficha('ALFAMAR S.A.C.', { sanciones: [{ ...multa, descripcion: 'INHABILITACION TEMPORAL', vigente: true }] }))! }) === 'alerta', 'una sanción vigente es una alerta');
  ok(nivelDe({ ...base, ...leerFichaDelOece(ficha('ALFAMAR S.A.C.', { inhsJudicial: [{ descripcion: 'INHABILITACION' }] }))! }) === 'alerta', 'si el buscador no dice la vigencia, queda por comprobar');
  ok(nivelDe({ ...base, ...leerFichaDelOece(ficha('ALFAMAR S.A.C.', { penalidades: [{ montoTexto: '100.00' }] }))! }) === 'antecedentes', 'una penalidad no impide contratar');
  ok(nivelDe({ ...base, ...leerFichaDelOece(ficha('ALFAMAR S.A.C.', {}, {}, { condicion: 'NO HABIDO' }))! }) === 'alerta', 'no habido ante la SUNAT');
  const conFamiliar = leerFichaDelOece(ficha('ALFAMAR S.A.C.', {}, { famFuncionariosCgr: { resultadoT01: bien, famfuncionarios: [{ nombre: 'FAMILIAR DE PRUEBA' }] } }))!;
  ok(nivelDe({ ...base, ...conFamiliar }) === 'alerta' && !/FAMILIAR DE PRUEBA|PERSONA SOCIA/.test(JSON.stringify(conFamiliar)), 'avisa del posible impedimento sin guardar nombres de personas');

  // ── Respuestas a medias ──
  const aMedias = leerFichaDelOece(ficha('ALFAMAR S.A.C.', { resultadoT01: { ...bien, mensajes: { data: ['00', '99', '00', '00', '00'] } } }))!;
  ok(aMedias.incompleto && nivelDe({ ...base, ...aMedias }) === 'pendiente', 'si un registro no respondió, no dice «sin registros»');
  ok(leerFichaDelOece(ficha('ALFAMAR S.A.C.', { sanciones: null }))!.incompleto, 'una lista que falta no es una lista vacía');
  ok(leerFichaDelOece({}) === null && leerFichaDelOece('<html>') === null, 'una respuesta sin proveedor no se interpreta');

  // ── Consulta ──
  const pedidos: string[] = [];
  const servicio: Pedir = async (r) => {
    pedidos.push(r);
    if (r === A) return ficha('ALFAMAR CONTRATISTAS S.A.C.');
    if (r === B) return ficha('BETASUR E.I.R.L.', { sanciones: [{ ...multa, vigente: true }] });
    throw new Error('HTTP 500');
  };
  const [cruzado] = await consultarProveedores([{ nombre: 'ALFAMAR CONTRATISTAS S.A.C.', ruc: B }], oferta, servicio);
  ok(cruzado.estado === 'consultado' && cruzado.ruc === A && cruzado.hallazgos.length === 0, 'si el RUC leído es de otra empresa, prueba el de la oferta y no le achaca la sanción ajena');
  const [ajeno] = await consultarProveedores([{ nombre: 'GAMANORTE S.A.C.', ruc: B }], '', servicio);
  ok(ajeno.estado === 'otro_proveedor' && ajeno.hallazgos.length === 0 && nivelDe(ajeno) === 'pendiente', 'si no hay otro RUC, lo dice y no muestra lo de la otra empresa');
  const [sinRuc] = await consultarProveedores([{ nombre: 'GAMANORTE S.A.C.' }], 'sin ruc', servicio);
  ok(sinRuc.estado === 'ruc_no_leido', 'sin RUC legible no consulta');
  const caido = await consultarProveedores([{ nombre: 'ALFAMAR CONTRATISTAS S.A.C.', ruc: A }], '', async () => Promise.reject(new Error('HTTP 503')));
  ok(caido[0].estado === 'sin_respuesta' && nivelDe(caido[0]) === 'pendiente', 'con el OECE caído la evaluación sigue y queda sin comprobar');

  const sujetos = sujetosDelPostor('CONSORCIO DELTA', { esConsorcio: true, integrantes: [{ nombre: 'ALFAMAR', ruc: A }, { nombre: 'BETASUR', ruc: B }] });
  ok(sujetos.length === 2 && !sujetos.some((s) => /CONSORCIO/.test(s.nombre)), 'de un consorcio se consulta a cada integrante');
  ok(pedidos.every((r) => /^\d{11}$/.test(r)), 'al OECE solo le llega el RUC');

  const arg = (n: string) => (process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : undefined);
  if (arg('--ruc')) {
    const r = await consultarProveedores([{ nombre: arg('--nombre') ?? '', ruc: arg('--ruc') }], '');
    console.log('\nConsulta real:', JSON.stringify(r, null, 1));
    ok(r[0].estado === 'consultado', 'el OECE responde');
  }
  console.log(fallas ? `\n${fallas} falla(s)` : '\nTodo bien');
  process.exit(fallas ? 1 : 0);
})();

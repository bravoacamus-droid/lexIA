/**
 * La calificación documento por documento, cada uno con su «Sustento en la
 * biblioteca» (César, 28/12/2026). Sin red, sin base y sin IA; todos los
 * nombres y montos son inventados.
 *
 *   npx tsx scripts/pruebas/sustento-por-documento.ts
 */
import { piezasDeLosAnexos } from '../../src/lib/evaluacion/acta-complementos';
import { grupoDeCalificacion } from '../../src/lib/evaluacion/calificacion-por-requisito';
import { diasSinTraslape, enTiempo } from '../../src/lib/evaluacion/dias';
import { comprobarDocumentos, conDocumentosEvaluados, integrantesSinHabilitar, paginasDelRequisito } from '../../src/lib/evaluacion/documentos-del-requisito';
import { requisitosDeEjemplo } from '../../src/lib/evaluacion/ejemplo-de-requisitos';
import type { ContratacionEvaluada, FichaRequisito, ResultadoPostor } from '../../src/lib/evaluacion/etapas';
import { cuentaDeLaExperiencia, fechaQueCoincide, quienAporta, sinDocumentos, type Contratacion } from '../../src/lib/evaluacion/experiencia';
import { conSustentoPorDocumento, fuentesRecibidas, piezasDeLaFicha } from '../../src/lib/evaluacion/jurisprudencia';
import { especialidadDeLaSubespecialidad, juntarSustento, sustentoDelContrato, sustentoDeOtroDocumento } from '../../src/lib/evaluacion/sustento-del-documento';
import { participacionDe, tarjetasDelRequisito } from '../../src/lib/evaluacion/tarjetas-del-requisito';
import { cargosDeLosItems, documentosDeLosItems, exigenciaDelCargo, mismaPersona, verificarFicha } from '../../src/lib/evaluacion/verificacion';

process.env.GOOGLE_GENERATIVE_AI_API_KEY ??= 'sin-red';
let fallos = 0;
const ok = (bien: boolean, que: string) => {
  console.log(`${bien ? '✅' : '❌'} ${que}`);
  if (!bien) fallos++;
};
const POSTOR = { nombre: 'Constructora de Ejemplo S.A.C.', esConsorcio: false };
const base = (x: Partial<FichaRequisito>): FichaRequisito => ({ id: 'f', requisito: 'Formación académica', reglaBases: '', documentoPresentado: '', evidencia: [], resultado: 'cumple', hallazgo: '', jurisprudencia: [], confianza: 'alta', ...x });

// Días
ok(diasSinTraslape([{ desde: '01/01/2025', hasta: '30/06/2025' }]) === 181, 'el primer y el último día cuentan');
ok(diasSinTraslape([{ desde: '01/01/2025', hasta: '31/01/2025' }, { desde: '15/01/2025', hasta: '10/02/2025' }]) === 41, 'los días traslapados cuentan una vez');
ok(diasSinTraslape([{ desde: '01/01/2025', hasta: '' }]) === null, 'sin una fecha no se dice cuántos días son');
ok(enTiempo(24) === '2 años' && enTiempo(30.4) === '2 años, 6 meses y 12 días' && enTiempo(0) === '0 días', 'los meses se leen en años, meses y días');

// Todas las tarjetas, aceptadas u observadas, llevan sustento
for (const objeto of ['obra', 'servicio'] as const) {
  for (const f of requisitosDeEjemplo(objeto)) {
    const t = tarjetasDelRequisito(f, POSTOR, objeto);
    const s = [...t.contratos.map((c) => c.sustento), ...t.grupos.flatMap((g) => [...g.certificados.map((c) => c.sustento), ...g.documentos.map((d) => d.sustento)])];
    ok(s.length > 0 && s.every((x) => !!x?.length && x.length <= 4 && x.every((y) => y.fuente && y.criterio && y.aplicacion && !/\.\.$/.test(y.aplicacion))), `${objeto}: ${f.requisito.slice(0, 45)} — ${s.length} documento(s) con sustento`);
  }
}

// Contratos
const obra = requisitosDeEjemplo('obra').find((f) => f.id === 'experiencia')!;
const [c1, c2, c3, c4] = tarjetasDelRequisito(obra, POSTOR, 'obra').contratos;
ok(c1.clasificacion?.especialidad === 'Viales, puertos y afines' && c1.clasificacion.subespecialidad === 'Vías urbanas', 'la especialidad sale de la subespecialidad');
ok(!!c2.clasificacion && c2.clasificacion.subespecialidad !== 'Vías urbanas', 'la obra observada también dice su especialidad');
ok(participacionDe(c1) === '60 % – Constructora de Ejemplo S.A.C.', 'la participación dice de quién es');
ok(/No acreditada/.test(participacionDe(c4)) && !c4.participacionDe, 'sin promesa de consorcio no se dice 100 %');
ok(c3.sustento!.some((s) => /2931-2025/.test(s.fuente)) && c3.sustento!.some((s) => /002-2023/.test(s.fuente)), 'el acta sin monto lleva su resolución y el acuerdo');
ok(c1.sustento!.some((s) => /consorcios/.test(s.fuente)), 'lo ejecutado en consorcio lleva la regla del porcentaje');
ok(tarjetasDelRequisito(obra, { ...POSTOR, esConsorcio: true }, 'obra').contratos[1].participacionDe === undefined, 'en un consorcio no se supone quién aporta la experiencia');
const servicio = tarjetasDelRequisito(requisitosDeEjemplo('servicio').find((f) => f.id === 'experiencia')!, POSTOR, 'servicio').contratos;
ok(servicio.every((c) => !c.clasificacion), 'en servicios no se muestra especialidad de obra');
ok(servicio[1].sustento!.some((s) => /3723-2026/.test(s.fuente)), 'la constancia con solo el monto contratado lleva la 3723-2026');
ok(especialidadDeLaSubespecialidad('No existe') === '', 'una subespecialidad desconocida no inventa especialidad');
const enBienes: ContratacionEvaluada = { ...servicio[0], estado: 'no_computa', observaciones: ['Es un contrato de obra y el objeto es otro; no se computa.'] };
ok(!sustentoDelContrato(enBienes, 'bien').some((s) => /5325-2026/.test(s.fuente)), 'la 5325-2026, de servicios, no se cita en bienes');

const deConsorcio = { n: '1', documento: 'Compromiso', folio: '1', datos: [], estado: 'computa' as const, observacion: 'Está a nombre de un integrante del consorcio.' };
const aNombre = (o: 'bien' | 'servicio') => sustentoDeOtroDocumento('equipamiento', deConsorcio, o).some((s) => /a nombre del consorcio/.test(s.criterio));
ok(aNombre('servicio') && !aNombre('bien'), 'la regla «a nombre del consorcio» solo se cita donde las bases la traen');

// Criterios de las evaluaciones anteriores
const antigua = { ...obra, contrastada: true, jurisprudencia: [
  { resolucion: 'Resolución N° 0001-2026-TCP-S1', criterio: 'El acta de recepción sin monto no acredita la experiencia.', aplicable: '' },
  { resolucion: 'Resolución N° 0002-2026-TCP-S1', criterio: 'Sobre la vigencia de poder del representante.', aplicable: '' },
  { resolucion: 'Resolución N° 0003-2026-TCP-S1', criterio: 'El acta de recepción debe firmarse.', aplicable: 'No es aplicable a este caso.' },
] };
const viejas = tarjetasDelRequisito(antigua, POSTOR, 'obra').contratos;
const quien = (n: string) => viejas.filter((c) => c.sustento!.some((s) => s.fuente.includes(n))).map((c) => c.n).join();
ok(quien('0001-2026') === '3', 'el criterio va al contrato que trata lo mismo');
ok(quien('0002-2026') === '' && quien('0003-2026') === '', 'el que no es de ninguno, o no se aplica, no se atribuye');

// Sustento: jerarquía y tope
const juntos = juntarSustento([{ fuente: 'Resolución N° 1-2026-TCP-S1', criterio: 'a', aplicacion: '' }, { fuente: 'Resolución N° 0001-2026-TCP-S1', criterio: 'b', aplicacion: '' }], [{ fuente: 'Bases estándar, «X»', criterio: 'c', aplicacion: '' }, { fuente: 'Reglamento de la Ley N° 32069, artículo 72', criterio: 'd', aplicacion: '' }]);
ok(juntos.map((s) => s.criterio).join() === 'd,c,a', 'primero el Reglamento, luego las bases y el Tribunal, sin repetir');

// Personal
const personal = tarjetasDelRequisito(requisitosDeEjemplo('obra').find((f) => f.id === 'personal')!, POSTOR, 'obra');
ok(personal.grupos.length === 2 && personal.grupos[0].cabecera.some(([a, b]) => a === 'Experiencia total computable' && /2 años y 9 meses \(1,004 días\)/.test(b)), 'cada persona con su experiencia total');
ok(personal.grupos[0].certificados[1].dias === 0 && personal.grupos[0].certificados[1].sustento![0].fuente.includes('7837-2026'), 'el certificado emitido antes del fin: cero días y su resolución');

const sinCertificados = tarjetasDelRequisito(base({ requisito: 'Experiencia del personal clave', evidencia: [{ documento: 'Constancia', ubicacion: '71', cita: 'laboró' }] }), POSTOR, 'servicio');
ok(sinCertificados.grupos[0].documentos[0].sustento!.length === 1, 'una evaluación anterior sin certificados separados también lleva sustento');

// Exigencia y documentos por ítem
const e = exigenciaDelCargo({ computaDesde: 'desde la colegiatura', cargosValidos: 'piloto de helicóptero comercial' }, 'Experiencia computada desde la colegiatura como residente de obra');
ok(!!e?.computaDesde && !e.cargosValidos, 'lo que no está en las Bases no se muestra como exigido');
const docs = documentosDeLosItems([
  { item: 'Motobomba', resultado: 'no_cumple', observaciones: ['Está condicionado.'], documentos: [{ documento: 'Compromiso', folio: '1', resultado: 'acepta' }] },
  { item: 'Camioneta', resultado: 'cumple', observaciones: [], documentos: [{ documento: 'Factura', folio: '2', resultado: 'acepta', observacion: 'Vale.' }, { documento: 'Tarjeta', folio: '3', resultado: 'observa' }] },
]);
ok(docs[0].estado === 'no_computa' && docs[0].observacion === 'Está condicionado.', 'el único documento de un ítem que no cumple no queda aceptado');
ok(docs[1].estado === 'computa' && docs[2].estado === 'por_verificar', 'con varios, cada documento con lo suyo');

// Lectura comprobada
const pagina = (n: number, t: string) => `=== Página ${n} ===\n${t}\n`;
const oferta = pagina(1, 'Índice') + pagina(2, 'DIPLOMA del curso Seguridad vial, con una duración de 40 horas, otorgado a Persona Ejemplo Uno') + pagina(3, 'Contrato de prestación');
const capacitacion = base({ requisito: 'Capacitación del personal clave', reglaBases: '120 horas en seguridad vial', evidencia: [{ documento: 'x', ubicacion: 'Folio 3', cita: '' }] });
const leidas = paginasDelRequisito(oferta, 'capacitacion_personal_clave', capacitacion);
ok(leidas.length === 2 && !leidas.some((p) => /Índice/.test(p)), 'se leen las páginas citadas y las del requisito');
const comprobados = comprobarDocumentos('capacitacion_personal_clave', [
  { documento: 'Diploma', folio: 'página 2', de: 'Persona Ejemplo Uno', materia: 'Seguridad vial', horas: '40', cita: 'una duración de 40 horas', resultado: 'acepta', observacion: 'Vale.' },
  { documento: 'Diploma', folio: '2', de: 'Persona Ejemplo Uno', materia: 'Otro curso', horas: '120', cita: 'frase que no está', resultado: 'acepta', observacion: '' },
  { documento: 'Inventado', folio: '99', materia: 'Nada', cita: 'tampoco está en la oferta', resultado: 'acepta' },
], leidas);
ok(comprobados.length === 2 && comprobados[0].horas === 40 && comprobados[1].horas === undefined, 'el documento que no está no pasa, y las horas tienen que constar');
ok(!comprobados[1].datos.some(([a]) => a === 'Lo que dice'), 'la cita que no es literal no se muestra');
const corta = conDocumentosEvaluados(capacitacion, 'capacitacion_personal_clave', [comprobados[0]]);
ok(corta.resultado === 'revision_humana' && corta.verificada === true && /40 de 120/.test(corta.hallazgo), 'un «cumple» con horas que no alcanzan va al comité, no se descalifica');
ok(conDocumentosEvaluados(base({ resultado: 'no_cumple' }), 'formacion_academica', [{ ...comprobados[0] }]).resultado === 'no_cumple', 'una sola lectura no levanta un incumplimiento');

// Lo que el contraste puede citar
const recibidas = fuentesRecibidas([{ resolucion: 'Resolución N° 01234-2026-TCP-S1' }], [{ fragmentos: [{ document_id: 'doc-1', doc_number: 'Resolución N° 4321-2025-TCP-S2', doc_title: 'R', doc_type: 'resolucion_tce', content: 'cita la Resolución N° 777-2020' }, { document_id: 'ley', doc_number: 'DS 009-2025-EF', doc_title: 'Reglamento', doc_type: 'ley', content: 'Artículo 72. Requisitos de calificación' }] }], base({}));
ok(recibidas.tiene('Resolución N° 1234-2026-TCP-S1') && recibidas.tiene('N.° 4321-2025-TCP-S2') && recibidas.documento('Resolución N° 4321-2025-TCP-S2') === 'doc-1', 'se cita lo recibido, con su enlace');
ok(!recibidas.tiene('Resolución N° 9999-2026-TCP-S1') && !recibidas.tiene('Resolución N° 777-2020-TCE-S1'), 'una resolución que no se recibió se descarta');
ok(recibidas.tiene('Reglamento, artículo 72') && !recibidas.tiene('Reglamento, artículo 300'), 'un artículo, solo si está en los fragmentos');
const guia = [
  { resolucion: 'Resolución 1234-2026-TCP-S1', resolvio: 'La Sala confirmó la descalificación. El acta que no consigna el monto de la obra no acredita la experiencia del postor.' },
  { resolucion: 'Resolución 1300-2026-TCP-S1', resolvio: 'Al ser una prestación similar, el Tribunal declaró fundado el recurso, revocó la descalificación y admitió la experiencia del postor en la especialidad.' },
];
const deBiblioteca = [{ fragmentos: [{ document_id: 'doc-1', doc_number: 'Resolución N° 4321-2025-TCP-S2', doc_title: 'R', doc_type: 'resolucion_tce', content: 'El Impugnante sostiene que el acta de recepción presentada sí acredita el monto total de la obra ejecutada. Este Colegiado aprecia que ningún documento de la oferta consigna el monto total que implicó la ejecución.' }] }];
const conTexto = fuentesRecibidas(guia, deBiblioteca, base({}));
const poner = (documento: string, fuente: string, cita: string) => conSustentoPorDocumento(obra, [{ documento, fuente, cita, aplicacion: 'D3 tampoco lo dice.' }], conTexto);
const bueno = poner('D3', 'N.° 1234-2026-TCP-S1', 'El acta que no consigna el monto de la obra no acredita la experiencia del postor.');
ok(bueno.contrataciones![2].sustento?.[0].fuente === 'Resolución N° 1234-2026-TCP-S1' && /^«El acta/.test(bueno.contrataciones![2].sustento![0].criterio) && !/D3/.test(bueno.contrataciones![2].sustento![0].aplicacion), 'la fuente va a su contrato, con su frase y su nombre completo');
ok(piezasDeLaFicha(obra).length === 4 && !bueno.contrataciones![0].sustento && !obra.contrataciones![2].sustento, 'la ficha original no cambia');
ok(!poner('D3', 'N.° 1234-2026-TCP-S1', 'Las actas sin monto son válidas si el comité lo considera así.').contrataciones![2].sustento, 'una frase que no está en la fuente no pasa');
ok(!poner('D3', 'N.° 1300-2026-TCP-S1', 'revocó la descalificación y admitió la experiencia del postor en la especialidad').contrataciones![2].sustento, 'un caso que revocó la descalificación no respalda que no se acepte');
ok(!poner('D3', 'N.° 4321-2025-TCP-S2', 'el acta de recepción presentada sí acredita el monto total de la obra ejecutada').contrataciones![2].sustento, 'lo que alegó una parte no es criterio');
ok(!!poner('D3', 'N.° 4321-2025-TCP-S2', 'ningún documento de la oferta consigna el monto total que implicó la ejecución').contrataciones![2].sustento, 'lo que apreció la Sala sí');
ok(!poner('D1', 'N.° 1234-2026-TCP-S1', 'El acta que no consigna el monto de la obra no acredita la experiencia del postor.').contrataciones![0].sustento, 'a un documento aceptado no se le cuelga un caso de descarte');
ok(!poner('D50', 'N.° 9999-2026-TCP-S1', 'El acta que no consigna el monto de la obra no acredita la experiencia del postor.').contrataciones!.some((c) => c.sustento), 'ni un documento que no existe');
const repartida = tarjetasDelRequisito({ ...antigua, sustentoPorDocumento: true }, POSTOR, 'obra').contratos;
ok(!repartida.some((c) => c.sustento!.some((s) => /0001-2026/.test(s.fuente))), 'si ya se buscó por documento, los criterios generales no se reparten');

// Lo que confundió la lectura del 28/12/2026
const dos = pagina(14, 'DIPLOMA control de calidad, 80 horas lectivas') + pagina(15, 'TÍTULO. La Universidad de Ejemplo (Bolivia) otorga el título de Ingeniero Geólogo');
const hojas = dos.split(/(?==== Página)/);
const [diploma] = comprobarDocumentos('capacitacion_personal_clave', [{ documento: 'Diploma', folio: '14', horas: '80', materia: 'Control de calidad', resultado: 'observa', observacion: 'Acredita 80 horas, pero las Bases exigen un total de 120 horas; requiere sumarse con otra capacitación.' }], hojas);
ok(diploma.estado === 'computa' && diploma.horas === 80, 'un diploma no se observa por no llegar solo al total de horas');
const [titulo] = comprobarDocumentos('formacion_academica', [{ documento: 'Título', folio: '15', de: 'Persona Ejemplo Dos', materia: 'Ingeniero Geólogo', resultado: 'acepta', observacion: 'Es el título pedido.' }], hojas);
ok(titulo.estado === 'por_verificar' && /SUNEDU/.test(titulo.observacion), 'el título de otro país sin reconocimiento queda observado');
const peruano = { ...titulo, n: '2', de: 'Persona Ejemplo Uno', estado: 'computa' as const };
ok(conDocumentosEvaluados(base({}), 'formacion_academica', [peruano, titulo]).resultado === 'revision_humana', 'y el requisito va al comité aunque la otra persona cumpla');
const rnp = comprobarDocumentos('capacidad_legal', [{ documento: 'Constancia', folio: '1', materia: 'Registro', resultado: 'acepta', observacion: 'Vigente.' }], [pagina(1, 'REGISTRO. INGENIERÍA MODELO COSTERO S.A.C. vigente')]);
const faltan = (regla: string) => integrantesSinHabilitar(rnp, ['Ingeniería Modelo Costero S.A.C.', 'Consultores Ejemplo Andino S.A.C.'], [pagina(1, 'REGISTRO. INGENIERÍA MODELO COSTERO S.A.C. vigente')], regla).join();
ok(faltan('En consorcio, cada integrante que ejecute las obligaciones') === 'Consultores Ejemplo Andino S.A.C.' && faltan('Registro vigente') === '', 'la habilitación que falta de un integrante se dice, si las Bases la piden a cada uno');
const leidosPorItem = cargosDeLosItems([{ item: 'Jefe de supervisión', exigido: '24 meses como jefe de supervisión' }, { item: 'Otro', exigido: '36 meses' }, { item: 'Especialista', exigido: 'dos (2) años en suelos' }], 'Jefe de supervisión: 24 meses. Especialista: dos (2) años');
ok(leidosPorItem.map((c) => c.meses).join() === '24,24', 'los cargos que el código no reconoce se toman de la lectura, con el tiempo que está en las Bases');

// Datos de la lectura del contrato
ok(fechaQueCoincide([{ f: '01/02/2022' }, { f: '01/02/2022' }], 'f') === '01/02/2022' && fechaQueCoincide([{ f: '01/02/2022' }, { f: '02/02/2022' }], 'f') === '' && fechaQueCoincide([{ f: 'febrero' }], 'f') === '', 'la fecha se muestra solo si las lecturas coinciden');
ok(quienAporta([{ contratista: 'SERVICIOS DEL EJEMPLO ANDINO SAC' }], ['Constructora Modelo Costero S.A.C.', 'Servicios del Ejemplo Andino S.A.C.'], null) === 'Servicios del Ejemplo Andino S.A.C.', 'el integrante que aporta es el que nombra el contrato');

// La cuenta: lo que se declara en consorcio y lo que no es similar
const deCuenta = { ficha: base({ requisito: 'Experiencia del postor' }), extracto: 'Acreditación: contratos con su conformidad.', objeto: 'servicio' as const, esMype: false, general: 250_000, mype: null, fallidas: 0 };
const fila = (x: Partial<Contratacion>): Contratacion => ({ ...sinDocumentos({ n: '1', cliente: 'Entidad de ejemplo', objeto: 'servicio de ejemplo', montoDeclarado: 240_000 }), ...x });
const obsDe = (x: Partial<Contratacion>) => (cuentaDeLaExperiencia({ ...deCuenta, lista: [fila(x)] }).contrataciones?.[0].observaciones ?? []).join(' ');
ok(!/declara/.test(obsDe({ notas: [], montoQueConsta: 400_000, participacion: 60, montoDeclarado: 240_000 })), 'declarar el 60 % de lo ejecutado en consorcio no es una diferencia');
ok(/declara S\/ 24,000/.test(obsDe({ notas: [], montoQueConsta: 400_000, participacion: 60, montoDeclarado: 24_000 })), 'declarar otra cosa sí se dice');
const ajena = obsDe({ montoQueConsta: null, notas: ['no corresponde a bienes o servicios iguales o similares a los que definen las Bases (es otra cosa.)'] });
ok(/^no corresponde a/.test(ajena) && !/no consta el monto/.test(ajena), 'lo que no es similar no se descarta diciendo que falta el monto');

// Cada certificado, con su persona (28/12/2026): con respuestas simuladas
ok(mismaPersona('QUISPE ROJAS, Ana María', 'Ana María Quispe Rojas') && !mismaPersona('Persona Ejemplo Uno', 'Persona Ejemplo Dos'), 'la misma persona, escrita al revés');
async function personalSimulado(personas: boolean) {
  const cert = (cargo: string, empleador: string, folio: string) => ({ documento: 'Certificado', empleador, folio, cargo, desde: '01/01/2022', hasta: '31/12/2023', emitido: '05/01/2024', obraOServicio: 'Mejoramiento de pistas de la avenida Ejemplo', meses: 24, firma: 'si', emisor: 'Gerente', funciones: '', cumpleTipo: true });
  const real = globalThis.fetch;
  const cargosPedidos: string[] = [];
  globalThis.fetch = (async (_u: unknown, o?: { body?: unknown }) => {
    const p = JSON.stringify(JSON.parse(String(o?.body)).contents);
    const cargo = p.match(/CARGO: ([^\\]+)/)?.[1];
    if (cargo) cargosPedidos.push(cargo);
    const r = cargo
      ? { profesionales: [{ nombre: 'PERSONA EJEMPLO UNO', certificados: [cert('JEFE DE SUPERVISIÓN', 'Empresa Uno', '1')] }, { nombre: 'PERSONA EJEMPLO DOS', certificados: [cert('ESPECIALISTA EN SUELOS', 'Empresa Dos', '2')] }] }
      : { items: [['Jefe de supervisión', 'Persona Ejemplo Uno'], ['Especialista en suelos', 'Persona Ejemplo Dos']].map(([item, persona]) => ({ item, ...(personas ? { persona } : {}), exigido: '24 meses', documentos: [], observaciones: [], resultado: 'cumple' })), resultado: 'cumple', hallazgo: 'Cumplen.' };
    return new Response(JSON.stringify({ candidates: [{ content: { role: 'model', parts: [{ text: JSON.stringify(r) }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 1, candidatesTokenCount: 1, totalTokenCount: 2 } }), { headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  try {
    const f = await verificarFicha({ clase: 'personal', ficha: base({ requisito: 'Experiencia del personal clave', reglaBases: 'Jefe de supervisión: 24 meses. Especialista en suelos: 24 meses.' }), nombrePostor: POSTOR.nombre, textoBases: pagina(1, 'EXPERIENCIA DEL PERSONAL CLAVE\nRequisitos: Jefe de supervisión: 24 meses. Especialista en suelos: 24 meses.'), textoOferta: pagina(1, 'CERTIFICADO. Empresa Uno certifica que PERSONA EJEMPLO UNO fue JEFE DE SUPERVISIÓN en la obra Mejoramiento de pistas de la avenida Ejemplo, supervisión') + pagina(2, 'CERTIFICADO. Empresa Dos certifica que PERSONA EJEMPLO DOS fue ESPECIALISTA EN SUELOS, con el jefe de supervisión, en la obra Mejoramiento de pistas de la avenida Ejemplo') });
    return { items: f.items ?? [], cargosPedidos };
  } finally {
    globalThis.fetch = real;
  }
}

// Anexos del acta
const fichas = requisitosDeEjemplo('servicio');
const postor = { postor: POSTOR.nombre, resultadoFinal: 'En evaluación', etapas: [{ etapa: 'calificacion', omitida: false, fichas: [...fichas].reverse(), resultado: 'cumple', subsanaciones: [], fundamento: '' }] } as unknown as ResultadoPostor;
const anexo = piezasDeLosAnexos({ bases: { procedimiento: {} }, postores: [postor], finales: { perfil: { clase: 'servicios' } } } as unknown as Parameters<typeof piezasDeLosAnexos>[0]);
const titulos = anexo.filter((p) => p.clase === 'titulo' && p.nivel === 3).map((p) => grupoDeCalificacion((p as { texto: string }).texto.split(' — ')[0]));
ok(titulos.join() === 'capacidad_legal,experiencia_postor,formacion_academica,experiencia_personal_clave,capacitacion_personal_clave,equipamiento,infraestructura,consorcio', 'los anexos van en el orden de César');
const cuadros = anexo.filter((p): p is Extract<typeof p, { clase: 'tabla' }> => p.clase === 'tabla' && p.columnas[0] === 'Dato');
ok(cuadros.length === 14 && cuadros.every((t) => t.filas.some(([a, b]) => /Sustento en la biblioteca/.test(a) && b.length > 20)), `cada documento del anexo con su sustento (${cuadros.length})`);

void (async () => {
  const { items, cargosPedidos } = await personalSimulado(true);
  ok(new Set(cargosPedidos).size === 2, 'los cargos que el código no reconoce también se revisan certificado por certificado');
  ok(items.map((x) => (x.certificados ?? []).map((c) => c.empleador).join('+')).join() === 'Empresa Uno,Empresa Dos', `cada persona con sus certificados y no con los del otro (${items.map((x) => (x.certificados ?? []).map((c) => c.empleador).join('+')).join()})`);
console.log(fallos ? `\n${fallos} fallo(s)` : '\nTodo en orden');
process.exit(fallos ? 1 : 0);
})();

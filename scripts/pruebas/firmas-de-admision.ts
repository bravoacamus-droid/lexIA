/**
 * Las firmas de los anexos de admisión (César, doc 26, 18/12/2026): dónde
 * está cada anexo, quién debe firmarlo y qué pasa con la ficha. Lo que se
 * ve en la imagen se da escrito: aquí no se llama al modelo.
 *
 * Sin red, sin IA y sin base: empresas y personas inventadas.
 *
 * Uso: npx tsx scripts/pruebas/firmas-de-admision.ts
 */
import type { FichaRequisito } from '../../src/lib/evaluacion/etapas';
import {
  anexoDeLaFicha,
  aplicarFirmas,
  aplicarTexto,
  juzgarFirmas,
  cambioComprobado,
  mismoDato,
  mismoNombre,
  paginasCitadas,
  paginasDelAnexo,
  plantillaDelAnexo,
  sinLoDeLasFirmas,
  type AnexoVisto,
  type Contexto,
} from '../../src/lib/evaluacion/firmas-de-admision';

let fallas = 0;
const ok = (c: unknown, t: string) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) fallas++;
};
const ficha = (requisito: string, x: Partial<FichaRequisito> = {}): FichaRequisito => ({ id: requisito, requisito, reglaBases: '', documentoPresentado: '', evidencia: [], hallazgo: 'Presentado conforme al formato.', jurisprudencia: [], resultado: 'cumple', confianza: 'alta', ...x });

console.log('── Qué anexo es cada ficha ──');
ok(anexoDeLaFicha('Declaración jurada de datos del postor') === 1, 'datos del postor → 1');
ok(anexoDeLaFicha('Pacto de integridad') === 2, 'pacto → 2');
ok(anexoDeLaFicha('Declaración jurada manifestando que el postor es responsable de la veracidad y que no se encuentra impedido (Anexo Nº 3)') === 3, 'veracidad e impedimentos → 3');
ok(anexoDeLaFicha('Promesa de consorcio con firmas legalizadas') === 4, 'promesa → 4');
ok(anexoDeLaFicha('Documentación que acredite la desafectación del impedimento (Anexo Nº 5)') === 5, 'desafectación → 5, no 3');
ok(anexoDeLaFicha('Documento que acredite la representación de quien suscribe la oferta') === null, 'la representación no es un anexo');

console.log('\n── Dónde está cada anexo en la oferta ──');
const oferta = [
  '=== Página 1 ===\nÍNDICE. Anexo N° 1 … folio 2; Anexo N° 2 … folio 3',
  '=== Página 2 ===\nANEXO N° 1\nDECLARACIÓN JURADA DE DATOS DEL POSTOR\nNombre: CONSORCIO DEMO',
  '=== Página 3 ===\nANEXO N.° 2\nPACTO DE INTEGRIDAD\nEl integrante EMPRESA UNO S.A.C. …',
  '=== Página 4 ===\nANEXO N.° 2\nPACTO DE INTEGRIDAD\nEl integrante PEDRO EJEMPLO RUIZ …',
  '=== Página 5 ===\nANEXO Nº 04\nPROMESA DE CONSORCIO\nLos suscritos …',
  '=== Página 6 ===\nObligaciones de cada integrante …\n\nFirma y huella\nLegalización notarial',
  '=== Página 7 ===\nConforme al Anexo N° 4 presentado, adjuntamos …',
  '=== TOMO 2 ===',
  '=== Página 1 ===\nANEXO N° 1\nOtra cosa en otro tomo',
].join('\n');
ok(JSON.stringify(paginasDelAnexo(oferta, 1)) === '[2]', `Anexo 1 en la pág. 2 (no el índice ni el otro tomo): ${JSON.stringify(paginasDelAnexo(oferta, 1))}`);
ok(JSON.stringify(paginasDelAnexo(oferta, 2)) === '[3,4]', `el pacto, una copia por integrante: ${JSON.stringify(paginasDelAnexo(oferta, 2))}`);
ok(JSON.stringify(paginasDelAnexo(oferta, 4)) === '[5,6]', `la promesa con su hoja de firmas, no la pág. 7 que solo la cita: ${JSON.stringify(paginasDelAnexo(oferta, 4))}`);
ok(paginasDelAnexo(oferta, 3).length === 0, 'el Anexo 3 no está');
const conHojas = [
  '=== Página 4 ===\nB) Pacto de integridad (Anexo N° 2)\nCONSORCIO DEMO',
  `=== Página 5 ===\nENTIDAD DEMO\nANEXO N° 2\nPACTO DE INTEGRIDAD\nEl que suscribe, LUIS…\n${'Texto del pacto. '.repeat(30)}`,
  `=== Página 6 ===\nENTIDAD DEMO\nSEGUNDO: asumo los siguientes compromisos…\n${'Compromiso. '.repeat(40)}`,
  `=== Página 7 ===\nENTIDAD DEMO\nANEXO N° 2\nPACTO DE INTEGRIDAD\nEl que suscribe, PEDRO…\n${'Texto del pacto. '.repeat(30)}`,
  `=== Página 8 ===\nENTIDAD DEMO\nSEGUNDO: asumo los siguientes compromisos…\n${'Compromiso. '.repeat(40)}`,
  '=== Página 9 ===\nC) Declaración jurada (Anexo N° 3)\nCONSORCIO DEMO',
].join('\n');
ok(JSON.stringify(paginasDelAnexo(conHojas, 2)) === '[5,6,7,8]', `cada pacto con su segunda hoja, donde va la firma, sin el separador: ${JSON.stringify(paginasDelAnexo(conHojas, 2))}`);
ok(JSON.stringify(paginasCitadas([ficha('x', { evidencia: [{ documento: 'Anexo 3', ubicacion: 'Folio 8-9', cita: '' }] })])) === '[8,9]', 'si no se encuentra el título, los folios que citó la ficha');

const bases = 'CAPÍTULO II … presentar el Anexo N° 2.\n…\nANEXO N° 2\nPACTO DE INTEGRIDAD\nEn caso de consorcio, cada integrante suscribe el presente pacto.\nFirma …\nANEXO N° 3\nDECLARACIÓN JURADA DE VERACIDAD';
const plantilla = plantillaDelAnexo(bases, 2);
ok(/cada integrante suscribe/.test(plantilla) && !/VERACIDAD/.test(plantilla), 'la plantilla del pacto en las Bases, hasta el anexo siguiente');

console.log('\n── Quién firma: consorcio ──');
const ctx: Contexto = { consorcio: true, integrantes: ['EMPRESA UNO S.A.C.', 'PEDRO EJEMPLO RUIZ'], representanteComun: 'LUIS COMUN TORRES' };
const firma = (nombre: string, x: Partial<AnexoVisto['firmas'][number]> = {}) => ({ pagina: 0, nombre, enNombreDe: '', tipo: 'manuscrita' as const, legalizada: null, ...x });
const anexo = (numero: AnexoVisto['numero'], firmas: AnexoVisto['firmas'], camposVacios: string[] = []): AnexoVisto => ({ numero, paginas: [2], firmas, camposVacios });

let j = juzgarFirmas(anexo(2, [firma('LUIS COMUN TORRES', { enNombreDe: 'Representante común' })]), ctx);
ok(j.defectos.some((d) => /lo firma el representante común/.test(d)) && j.defectos.some((d) => /falta la firma de EMPRESA UNO/.test(d)), `pacto firmado solo por el representante común: ${j.defectos.join(' | ')}`);
j = juzgarFirmas(anexo(2, [firma('ANA GERENTE SOTO', { enNombreDe: 'Representante legal de EMPRESA UNO S.A.C.' }), firma('PEDRO EJEMPLO RUIZ')]), ctx);
ok(j.defectos.length === 0 && j.dudas.length === 0 && j.conforme.length === 2, 'pacto firmado por cada integrante (la empresa por su representante legal): conforme');
j = juzgarFirmas(anexo(4, [firma('ANA GERENTE SOTO', { enNombreDe: 'EMPRESA UNO S.A.C.', tipo: 'digital' }), firma('PEDRO EJEMPLO RUIZ', { legalizada: false })]), ctx);
ok(j.defectos.length === 1 && /PEDRO EJEMPLO RUIZ no está legalizada/.test(j.defectos[0]), `promesa: firma digital vale; la manuscrita sin legalizar no: ${j.defectos.join(' | ')}`);
j = juzgarFirmas(anexo(4, [firma('ANA GERENTE SOTO', { enNombreDe: 'EMPRESA UNO S.A.C.', legalizada: true }), firma('PEDRO EJEMPLO RUIZ', { legalizada: null })]), ctx);
ok(j.defectos.length === 0 && j.dudas.length === 1, 'promesa: si no se distingue la legalización, al comité');
j = juzgarFirmas(anexo(1, [firma('LUIS COMUN TORRES', { enNombreDe: 'Representante común' })]), ctx);
ok(j.defectos.length === 0 && /representante común/.test(j.conforme[0]), 'Anexo 1 firmado por el representante común: conforme');
j = juzgarFirmas(anexo(1, [firma('PEDRO EJEMPLO RUIZ')], ['correo electrónico']), ctx);
ok(j.defectos.some((d) => /no el representante común/.test(d)) && j.defectos.some((d) => /correo electrónico/.test(d)), `Anexo 1 firmado por otro y con un campo vacío: ${j.defectos.join(' | ')}`);

console.log('\n── Quién firma: postor que va solo ──');
const solo: Contexto = { consorcio: false, integrantes: ['EMPRESA DOS E.I.R.L.'] };
ok(juzgarFirmas(anexo(3, [firma('', { tipo: 'sin_firma' })]), solo).defectos.some((d) => /no está firmado/.test(d)), 'línea de firma en blanco: no está firmado');
ok(juzgarFirmas(anexo(3, [firma('', { tipo: 'no_se_sabe' })]), solo).dudas.length === 1, 'si la imagen no deja verlo: al comité, no «no firmado»');
ok(juzgarFirmas(anexo(3, [firma('MARIO DUEÑO PAZ', { enNombreDe: 'Titular gerente' })]), solo).conforme.length === 1, 'firmado: conforme');

console.log('\n── Lo que pasa con la ficha ──');
const fichas = [
  ficha('Pacto de integridad', { hallazgo: 'Cada integrante del consorcio ha presentado su pacto. Debidamente suscrito por el representante común.' }),
  ficha('Promesa de consorcio'),
  ficha('Declaración jurada de datos del postor'),
  ficha('Documento que acredite la representación de quien suscribe la oferta'),
];
const juicios = [
  juzgarFirmas(anexo(2, [firma('LUIS COMUN TORRES')]), ctx),
  juzgarFirmas(anexo(4, [firma('ANA GERENTE SOTO', { enNombreDe: 'EMPRESA UNO S.A.C.', legalizada: true }), firma('PEDRO EJEMPLO RUIZ', { legalizada: true })]), ctx),
];
const r = aplicarFirmas(fichas, juicios, [1]);
ok(r[0].resultado === 'subsanable' && r[0].subsanable && /Se subsana/.test(r[0].hallazgo), 'el pacto mal firmado queda subsanable');
ok(!/Debidamente suscrito/.test(r[0].hallazgo) && /Cada integrante del consorcio ha presentado su pacto/.test(r[0].hallazgo), `y sin la frase que lo daba por firmado: «${r[0].hallazgo.slice(0, 160)}…»`);
ok(r[1].resultado === 'cumple' && /Firmado por EMPRESA UNO S\.A\.C\. \(firma legalizada\); PEDRO EJEMPLO RUIZ \(firma legalizada\)/.test(r[1].hallazgo), `la promesa bien firmada lo dice: «${r[1].hallazgo}»`);
ok(r[2].resultado === 'revision_humana' && /ningún anexo puede suprimirse/.test(r[2].hallazgo), 'el Anexo 1 que no se encontró va al comité');
ok(r[3] === fichas[3], 'la representación no se toca');
ok(aplicarFirmas([ficha('Pacto de integridad', { resultado: 'no_cumple', hallazgo: 'No lo presenta.' })], juicios)[0].resultado === 'no_cumple', 'lo que ya estaba peor se respeta');
ok(sinLoDeLasFirmas('Presenta el anexo. Está debidamente firmado. No está legalizada la firma.') === 'Presenta el anexo. No está legalizada la firma.', 'se quita solo la frase que lo da por firmado');

console.log('\n── El texto del Anexo 1 y los formatos ──');
const t = aplicarTexto([ficha('Declaración jurada de datos del postor'), ficha('Pacto de integridad')], {
  anexo1: [{ dato: 'Asiento', enElAnexo: 'C00004', enElDocumento: 'C00005', documento: 'la vigencia de poder', pagina: '12' }],
  sinDocumento: '',
  modificados: [{ anexo: 2, loQueCambia: 'se suprimió el compromiso de no ofrecer dádivas', pagina: '3' }],
});
ok(t[0].resultado === 'revision_humana' && /«C00004» en el anexo y «C00005» en la vigencia de poder \(pág\. 12\)/.test(t[0].hallazgo), 'el asiento distinto del de la vigencia de poder va al comité');
ok(t[1].resultado === 'revision_humana' && /El formato fue modificado: se suprimió el compromiso/.test(t[1].hallazgo), 'el pacto al que le quitaron un compromiso va al comité');
ok(mismoDato('Jr. LOS OLIVOS N°120 (A MEDIA CUADRA DEL PARQUE)-LIMA-LIMA', 'Jr. LOS OLIVOS N° 120 - LIMA - LIMA') && !mismoDato('C00004', 'C00005'), 'una referencia de más en el domicilio no es una diferencia; otro asiento sí');
ok(!cambioComprobado({ anexo: 4, loQueCambia: 'Se añadieron obligaciones de cada integrante', plantilla: 'OBLIGACIONES DE [NOMBRE DEL CONSORCIADO 1]: [%] DE OBLIGACIONES', oferta: 'RESPONSABLE DE LA EJECUCIÓN' }, 'Plantilla. OBLIGACIONES DE [NOMBRE DEL CONSORCIADO 1]: [%] DE OBLIGACIONES', 'RESPONSABLE DE LA EJECUCIÓN'), 'las obligaciones que llena el consorcio no son una modificación del formato');
ok(cambioComprobado({ anexo: 2, loQueCambia: 'suprimió un compromiso', plantilla: 'Abstenerse de ofrecer, dar o prometer cualquier ventaja indebida a los servidores', oferta: '' }, 'PRIMERO… Abstenerse de ofrecer, dar o prometer cualquier ventaja indebida a los servidores. SEGUNDO…', 'PRIMERO… SEGUNDO…'), 'un compromiso del formato que la oferta no trae sí es una modificación');
ok(!cambioComprobado({ anexo: 2, loQueCambia: 'suprimió un compromiso', plantilla: 'Abstenerse de ofrecer, dar o prometer cualquier ventaja indebida a los servidores', oferta: '' }, 'Abstenerse de ofrecer, dar o prometer cualquier ventaja indebida a los servidores', 'Abstenerse de ofrecer, dar o prometer cualquier ventaja indebida a los servidores'), 'y si la oferta sí lo trae, el modelo se equivocó: no se dice');
const enPares = juzgarFirmas(anexo(2, [firma('MANUEL REPRESENTA UNO'), firma('ROMEL REPRESENTA DOS')]), ctx);
ok(enPares.defectos.length === 0 && enPares.dudas.length === 2, 'dos firmas de personas que no se sabe a qué integrante representan: al comité, no «falta la firma»');
ok(mismoNombre('Representante legal de EMPRESA UNO S.A.C.', 'EMPRESA UNO SAC') && !mismoNombre('EMPRESA UNO S.A.C.', 'EMPRESA DOS S.A.C.'), 'los nombres se comparan sin S.A.C. ni puntos');

console.log(fallas ? `\n❌ ${fallas} fallas` : '\n✅ Todo en orden');
process.exit(fallas ? 1 : 0);

/**
 * El certificado de vigencia de poder, buscado en el texto de la oferta
 * (`representacion.ts`), con la matriz «Acreditación de la representación»
 * del documento 22 de César. Sin red y sin IA.
 *
 * Sale de la prueba del 14/12/2026: cuatro de cinco corridas dieron por
 * cumplido el requisito con la ficha RUC. Nombres y números inventados.
 *
 * npx tsx scripts/pruebas/vigencia-de-poder.ts
 */
import { certificadosDePoder, esFichaDeRepresentacion, esPersonaJuridica, revisarRepresentacion } from '../../src/lib/evaluacion/representacion';
import type { FichaRequisito } from '../../src/lib/evaluacion/etapas';

let fallos = 0;
const ok = (c: boolean, t: string) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) fallos++;
};

const hoja = (n: number, t: string) => `=== Página ${n} ===\n${t}\n\n`;
const ANEXO = hoja(1, 'ANEXO N° 1\nDECLARACIÓN JURADA DE DATOS DEL POSTOR\nEl que suscribe, representante legal de FARMACIA FICTICIA S.A.C., con poder inscrito en la localidad de LIMA, en la Ficha Nº 10000001 Asiento Nº A00001');
const RUC = hoja(9, 'SUNAT\nReporte de Ficha RUC\nFARMACIA FICTICIA S.A.C.\nGERENTE GENERAL');
const CONTRATO = hoja(12, 'CONTRATO N° 5\nconste la contratación con DISTRIBUIDORA AJENA S.A.C., con poder inscrito en la Partida Electrónica N° 99999999, asiento C00003 del Registro de Personas Jurídicas de la Oficina Registral de Lima');
const certificado = (n: number, empresa: string) =>
  hoja(n, `sunarp\nSuperintendencia Nacional de los Registros Públicos\nOficina Registral de LIMA\nREGISTRO DE PERSONAS JURÍDICAS\nCERTIFICADO DE VIGENCIA\nEl servidor que suscribe, CERTIFICA:\nQue en la partida electrónica N° 10000001 consta registrado y vigente el nombramiento a favor de PERSONA FICTICIA\nDENOMINACIÓN O RAZÓN SOCIAL: ${empresa}\nASIENTO: C00003\nCARGO: GERENTE GENERAL`);
const BASES = 'c) Documento que acredite la representación de quien suscribe la oferta. En caso de persona jurídica, copia del certificado de vigencia de poder del representante legal.';
const CON_PIDE = `${BASES} Advertencia: si la entidad contratante es usuaria de la Plataforma de Interoperabilidad del Estado – PIDE, no corresponde exigir el certificado`;
const ficha = (x: Partial<FichaRequisito> = {}) =>
  ({ id: 'c', requisito: 'Documento que acredite la representación de quien suscribe la oferta', reglaBases: 'literal c)', documentoPresentado: 'Ficha RUC', evidencia: [], jurisprudencia: [], hallazgo: 'Acreditada con la partida y la ficha RUC.', resultado: 'cumple', confianza: 'alta', ...x }) as FichaRequisito;
const una = [{ nombre: 'FARMACIA FICTICIA S.A.C.' }];

console.log('— Sin certificado');
{
  const r = revisarRepresentacion(ficha(), ANEXO + RUC + CONTRATO, CON_PIDE, una);
  ok(r.resultado === 'revision_humana', 'con la ficha RUC y la partida no se da por cumplido');
  ok(/PIDE/.test(r.hallazgo) && /partida N° 10000001, asiento A00001/.test(r.hallazgo), 'se dice cómo consultarlo, con la partida del Anexo N° 1');
  ok(!/99999999/.test(r.hallazgo), 'no con la de un contrato de la experiencia');
  ok(/ficha RUC \(página 9\)/.test(r.hallazgo) && /78\.2/.test(r.hallazgo), 'se dice qué hay y cómo se subsana');
  ok(['cumple', 'subsanable', 'no_cumple', 'revision_humana'].every((x) => revisarRepresentacion(ficha({ resultado: x as never }), ANEXO + RUC, CON_PIDE, una).resultado === 'revision_humana'), 'el resultado es el mismo diga lo que diga el modelo');
  ok(revisarRepresentacion(ficha(), ANEXO + RUC, BASES, una).resultado === 'subsanable', 'si las Bases no traen la advertencia de la PIDE, es subsanable');
  ok(/no se pudieron leer \(página 3\)/.test(revisarRepresentacion(ficha(), ANEXO + hoja(3, '[Esta página contiene un documento, pero su texto no se pudo leer]'), BASES, una).hallazgo), 'si hubo una hoja sin leer, se avisa');
}

console.log('— Con certificado');
{
  const texto = ANEXO + certificado(3, 'FARMACIA FICTICIA S.A.C.') + RUC;
  const f = ficha();
  ok(revisarRepresentacion(f, texto, CON_PIDE, una) === f, 'no se toca la evaluación');
  const omitido = revisarRepresentacion(ficha({ resultado: 'no_cumple', hallazgo: 'El postor no adjuntó la vigencia de poder.' }), texto, CON_PIDE, una);
  ok(omitido.resultado === 'revision_humana' && /página 3/.test(omitido.hallazgo), 'si se dijo que falta y está, se señala la página (Res. 7189-2026-TCP-S3)');
  const facultades = ficha({ resultado: 'no_cumple', hallazgo: 'El poder fue revocado antes de la presentación de ofertas.' });
  ok(revisarRepresentacion(facultades, texto, CON_PIDE, una) === facultades, 'una observación sobre las facultades se respeta');
  ok(certificadosDePoder(hoja(2, 'ÍNDICE\nCertificado de vigencia de poder … 3') + hoja(5, 'El ganador presenta: vigencia de poder expedida por SUNARP'), una).paginas.length === 0, 'el índice o una cláusula que lo pide no son el certificado');
  const larga = [{ nombre: 'Operaciones Con Calidad Ficticia Sociedad Anónima Cerrada - Operaciones OCF S.A.C.' }];
  ok(certificadosDePoder(certificado(3, 'OPERACIONES CON CALIDAD FICTICIA SOCIEDAD ANONIMA CERRADA'), larga).sinCertificado.length === 0, 'el postor con nombre largo y abreviado se reconoce');
  const literal = ANEXO + hoja(3, 'sunarp\nOficina Registral de Lima\nCopia literal\nse nombra gerente general con las facultades de…');
  ok(revisarRepresentacion(f, literal, CON_PIDE, una) === f, 'una copia literal la aprecia la evaluación, no la cuenta');
}

console.log('— Consorcio y persona natural');
{
  const dos = [{ nombre: 'EDIFICACIONES PRUEBA DOS S.A.C.' }, { nombre: 'OBRAS PRUEBA DOS E.I.R.L.' }];
  const solo = ANEXO + certificado(7, 'EDIFICACIONES PRUEBA DOS S.A.C.');
  const r = revisarRepresentacion(ficha(), solo, CON_PIDE, dos);
  ok(r.resultado === 'revision_humana' && /ninguno nombra a OBRAS PRUEBA DOS/.test(r.hallazgo) && /no suple/.test(r.hallazgo), 'el certificado de un integrante no suple el del otro');
  const f = ficha();
  ok(revisarRepresentacion(f, solo + certificado(8, 'OBRAS PRUEBA DOS E.I.R.L.'), CON_PIDE, dos) === f, 'con los dos, no se toca');
  ok(!esPersonaJuridica({ nombre: 'PERSONA FICTICIA JUAN', ruc: '10000000001' }) && !esPersonaJuridica({ nombre: 'PERSONA FICTICIA JUAN' }) && esPersonaJuridica({ nombre: 'ASOCIACION FICTICIA', ruc: '20000000001' }), 'persona natural por el RUC');
  ok(revisarRepresentacion(f, ANEXO, CON_PIDE, [{ nombre: 'PERSONA FICTICIA JUAN', ruc: '10000000001' }]) === f, 'a la persona natural no se le pide');
  ok(!esFichaDeRepresentacion({ requisito: 'Promesa de consorcio con la vigencia de poder de cada integrante' }) && !esFichaDeRepresentacion({ requisito: 'Declaración jurada de datos del postor' }), 'no toca otras fichas');
}

console.log(fallos ? `\n${fallos} fallo(s)` : '\nTodo bien');
process.exit(fallos ? 1 : 0);

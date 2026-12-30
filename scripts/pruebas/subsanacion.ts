/**
 * Prueba sin red ni base: con qué numeral del artículo 78 se subsana cada
 * cosa observada y qué debe cumplir lo que presente el postor.
 *
 * La carta citaba siempre el numeral 78.1, también para pedir una vigencia de
 * poder omitida, que es del 78.2 y tiene que ser anterior a la presentación
 * de ofertas (Reglamento y Comunicado N° 021-2025-OECE, revisado el
 * 29/12/2026).
 *
 *   npx tsx scripts/pruebas/subsanacion.ts
 */
import { construirCartaSubsanacion } from '../../src/lib/evaluacion/carta';
import type { ResultadoPostor } from '../../src/lib/evaluacion/etapas';
import type { LecturaBases } from '../../src/lib/evaluacion/motor';
import { citaDeLaSubsanacion, numeralesDeLaCarta, sustentoDeLaSubsanacion } from '../../src/lib/evaluacion/sustento-de-la-subsanacion';

let fallas = 0;
function ok(cond: boolean, msg: string, extra?: unknown) {
  console.log(`${cond ? '✅' : '❌'} ${msg}`);
  if (!cond) {
    fallas++;
    if (extra !== undefined) console.log('   ', JSON.stringify(extra));
  }
}

console.log('\n— Qué regla toca —');
const CASOS: Array<[string, string, string, '78.1' | '78.2', string | undefined, boolean]> = [
  ['La vigencia de poder que no está', 'Vigencia de poder', 'No se halló en la oferta el certificado de vigencia de poder de Obras Ejemplo S.A.C., que piden las Bases.', '78.2', undefined, false],
  ['La constancia de inscripción omitida', 'Inscripción en el RNP', 'El postor no adjunta la constancia de inscripción en el RNP.', '78.2', undefined, false],
  ['El título profesional omitido', 'Formación académica del personal clave', 'No presenta el título profesional del residente.', '78.2', undefined, false],
  ['El anexo sin firmar', 'Anexo N° 3 (declaración jurada)', 'El Anexo N° 3 no está firmado por el representante legal.', '78.1', 'b', false],
  ['«No presenta la firma» no es un documento omitido', 'Anexo N° 2 (pacto de integridad)', 'El pacto no presenta la firma de uno de los integrantes.', '78.1', 'b', false],
  ['La promesa sin legalizar', 'Promesa de consorcio', 'Las firmas de la promesa de consorcio no están legalizadas ante notario.', '78.1', 'c', false],
  ['El certificado sin traducción', 'Certificación ISO 9001', 'El certificado está en inglés y no se acompaña su traducción.', '78.1', 'd', false],
  ['La nomenclatura errada', 'Anexo N° 1', 'El anexo consigna otro número en la nomenclatura del procedimiento.', '78.1', 'b', false],
  ['Un campo en blanco', 'Anexo N° 1 (datos del postor)', 'El anexo deja en blanco el correo electrónico.', '78.1', 'a', false],
  ['Un documento privado que no está', 'Carta de compromiso de alquiler', 'No presenta la carta de compromiso de alquiler del equipo.', '78.1', undefined, true],
  ['Un anexo que no está', 'Anexo N° 5', 'La oferta omite el Anexo N° 5.', '78.1', undefined, true],
  ['El plazo ofertado', 'Anexo N° 4 (plazo de entrega)', 'El anexo no consigna el plazo ofertado.', '78.1', undefined, true],
];
for (const [que, requisito, hallazgo, numeral, literal, conAviso] of CASOS) {
  const s = sustentoDeLaSubsanacion({ requisito, hallazgo });
  ok(s.numeral === numeral && s.comunicado === literal && !!s.aviso === conAviso, `${que}: ${numeral}${literal ? `, literal ${literal})` : ''}${conAviso ? ', y se avisa al comité' : ''}`, s);
}
ok(citaDeLaSubsanacion(sustentoDeLaSubsanacion({ requisito: 'Promesa de consorcio', hallazgo: 'Falta la legalización de la firma.' })) === 'Reglamento, artículo 78, numeral 78.1; Comunicado N° 021-2025-OECE, numeral 1, literal c)', 'La cita empieza por el Reglamento');
ok(numeralesDeLaCarta([]) === 'al numeral 78.1', 'Sin nada que citar, el numeral general');

console.log('\n— La carta —');
const ficha = (requisito: string, hallazgo: string) => ({ requisito, hallazgo, resultado: 'subsanable', subsanable: true });
const postor = (fichas: unknown[], subsanaciones: string[]) =>
  ({ postor: 'Obras Ejemplo S.A.C.', etapas: [{ etapa: 'admision', resultado: 'subsanable', fichas, subsanaciones }] }) as unknown as ResultadoPostor;
const bases = { procedimiento: { numero: 'LP-ABR N° 1-2026-EJEMPLO', denominacion: 'Adquisición de ejemplo', entidad: 'Entidad de Ejemplo' } } as unknown as LecturaBases;
const dos = construirCartaSubsanacion({
  bases,
  postor: postor(
    [ficha('Vigencia de poder', 'No se halló en la oferta el certificado de vigencia de poder.'), ficha('Promesa de consorcio', 'Las firmas de la promesa de consorcio no están legalizadas.')],
    ['Presentar el certificado de vigencia de poder del representante legal.', 'Presentar la promesa de consorcio con las firmas legalizadas.'],
  ),
});
ok(/conforme a los numerales 78\.1 y 78\.2 del artículo 78/.test(dos), 'Cita los dos numerales cuando se piden cosas de los dos');
ok(/emitido antes de la fecha de presentación de ofertas/.test(dos), 'Dice que la vigencia de poder debe ser anterior a la presentación de ofertas');
ok(/contenido del documento con la firma legalizada debe coincidir/.test(dos), 'Dice que la promesa legalizada debe tener el mismo contenido');
const una = construirCartaSubsanacion({ bases, postor: postor([ficha('Anexo N° 5', 'La oferta omite el Anexo N° 5.')], ['Presentar el Anexo N° 5.']) });
ok(/conforme al numeral 78\.1 del artículo 78/.test(una) && !/comité comprueba/.test(una), 'El aviso para el comité no sale en la carta');

console.log(fallas ? `\n❌ ${fallas} falla(s)` : '\n✅ Todo en orden');
process.exit(fallas ? 1 : 0);

/**
 * Los tres fallos que salieron al evaluar con IA ofertas ficticias sobre
 * las Bases del CPA 008-2026-EF/43 (12/12/2026). Sin red, sin IA y sin base.
 *
 * Uso: npx tsx scripts/pruebas/contradicciones-de-ofertas.ts
 */
import type { Resultado } from '../../src/lib/evaluacion/etapas';
import { hayPromesaDeConsorcio } from '../../src/lib/evaluacion/identificacion';
import { contrasteDiscrepa } from '../../src/lib/evaluacion/jurisprudencia';
import { sinOmisionesFalsas } from '../../src/lib/evaluacion/verificacion';

let fallas = 0;
const ok = (c: unknown, t: string) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) fallas++;
};

console.log('── La promesa de consorcio de este procedimiento ──');
const FUTURA = 'Los suscritos declaramos que hemos convenido en forma irrevocable presentar una oferta conjunta, y formalizar el contrato de consorcio en caso de obtener la buena pro';
ok(hayPromesaDeConsorcio(`ANEXO N° 4\nPROMESA DE CONSORCIO\n${FUTURA}`), 'el Anexo N° 4 sin el «Señores EVALUADORES» sigue siendo la promesa');
ok(hayPromesaDeConsorcio(`ANEXO Nº 04 \n\n PROMESA DE CONSORCIO\nSeñores\nEVALUADORES\n${FUTURA}`), 'con el formato completo, también');
ok(!hayPromesaDeConsorcio('CONTRATO DE CONSORCIO EDDU. De acuerdo con la promesa de consorcio presentada, se procede a la suscripción y formalización del presente contrato de consorcio'), 'un contrato de consorcio anterior no hace consorcio al postor (César, documento 15)');
ok(!hayPromesaDeConsorcio(`Contrato de consorcio de la obra anterior. Según la PROMESA DE CONSORCIO que se adjuntó, habiendo obtenido la buena pro`), 'ni una mención suelta a la promesa de otra contratación');

console.log('\n── El contraste no invierte lo verificado ──');
ok(contrasteDiscrepa({ verificada: true, resultado: 'revision_humana' }, 'no_cumple'), 'lo que quedó para el comité no pasa a «no cumple»');
ok(contrasteDiscrepa({ verificada: true, resultado: 'cumple' }, 'no_cumple') && contrasteDiscrepa({ verificada: true, resultado: 'no_cumple' }, 'cumple'), 'ni se invierte un resultado verificado');
ok(!contrasteDiscrepa({ verificada: true, resultado: 'no_cumple' }, 'revision_humana'), 'un «no cumple» verificado sí puede pasar al comité');
ok(!contrasteDiscrepa({ verificada: false, resultado: 'revision_humana' }, 'no_cumple'), 'en lo no verificado, el contraste decide como siempre');

console.log('\n── Dar por omitido lo que la oferta dice ──');
const OFERTA = '8. Un (01) Compresímetro para motores diésel\n9. Un (01) Compresora de 120 PSI, capacidad de\n80 galones';
const item = (observaciones: string[], cita = '9. Un (01) Compresora de 120 PSI, capacidad de 80 galones') => ({ resultado: 'revision_humana' as Resultado, observaciones, documentos: [{ documento: 'Factura', cita }] });
const falsa = 'La factura omite mencionar de forma expresa la presión de 120 PSI exigida por las bases, indicando únicamente la capacidad de 80 galones (folio 016).';
const a = item([falsa]);
ok(sinOmisionesFalsas(a, OFERTA) && a.resultado === 'cumple' && !a.observaciones.length, 'si la cita trae los 120 PSI, la observación se quita y el ítem cumple');
const b = item([falsa, 'El compromiso está sujeto a disponibilidad de stock.']);
ok(sinOmisionesFalsas(b, OFERTA) && b.resultado === 'revision_humana' && b.observaciones.length === 1, 'las demás observaciones se conservan');
ok(!sinOmisionesFalsas(item(['La factura no indica la presión de 150 PSI.']), OFERTA), 'una cifra que la oferta no trae sigue observada');
ok(!sinOmisionesFalsas(item([falsa], '9. Compresora de 120 PSI inventada'), OFERTA), 'una cita que no está en la oferta no salva el ítem');
ok(!sinOmisionesFalsas(item(['La potencia de 120 PSI es menor que la exigida.']), OFERTA), 'una observación que no es de omisión no se toca');
ok(!sinOmisionesFalsas(item(['El compromiso no precisa el domicilio del otorgante.']), OFERTA), 'ni una omisión sin cifras');

console.log(fallas ? `\n❌ ${fallas} fallaron` : '\n✅ Todo correcto');
process.exit(fallas ? 1 : 0);

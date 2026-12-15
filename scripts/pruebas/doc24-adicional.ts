/**
 * Las observaciones adicionales de César al documento 24 y sus respuestas
 * del 14/12/2026: las penalidades en UIT y el texto del formato para
 * contratos de hasta 8 UIT no se observan. Sin red, sin base y sin IA.
 *
 *   npx tsx scripts/pruebas/doc24-adicional.ts
 */
import type { AuditoriaDeRequerimiento, HallazgoDeAuditoria } from '../../src/lib/evaluacion/auditoria-tdr';
import { objetaElFormato, objetaLaUIT, sinLoQueEsValido } from '../../src/lib/evaluacion/criterios-validos';
import { citaEnElFragmento } from '../../src/lib/evaluacion/requerimiento/cita-textual';
import { reglasDelRegimen, REVISAR_EN_MENORES } from '../../src/lib/evaluacion/requerimiento/contratos-menores';
import { PLANTILLA_UIT_EETT } from '../../src/lib/generadores/plantillas/uit-eett';
import { PLANTILLA_UIT_TDR } from '../../src/lib/generadores/plantillas/uit-tdr';

let fallos = 0;
const ok = (c: boolean, t: string, extra?: unknown) => {
  console.log(`${c ? '✅' : '❌'} ${t}${c || extra === undefined ? '' : ` → ${JSON.stringify(extra).slice(0, 400)}`}`);
  if (!c) fallos++;
};

const QUINCE = 'El postor debe acreditar un monto facturado acumulado equivalente a S/ 10,000.00, por la contratación de servicios iguales o similares al objeto de la convocatoria, durante los quince (15) años anteriores a la fecha de la presentación de ofertas';
const PRIVADOS = 'En caso el postor sustente su experiencia en la especialidad mediante contrataciones realizadas con privados, para acreditarla debe presentar de forma obligatoria lo indicado en el numeral (ii) del presente párrafo; no es posible que acredite su experiencia únicamente con la presentación de contratos u órdenes de compra con conformidad o constancia de prestación.';

const h = (id: string, control: string, titulo: string, cita: string, descripcion: string): HallazgoDeAuditoria =>
  ({ id, control, categoria: 'otros', severidad: 'alto', titulo, ubicacion: '', extracto_literal: cita, descripcion, recomendacion: '' }) as unknown as HallazgoDeAuditoria;

console.log('— El formato para contratos de hasta 8 UIT');
{
  const textoDe = (p: unknown) => JSON.stringify(p);
  ok(textoDe(PLANTILLA_UIT_TDR).includes('durante los quince (15) años anteriores a la fecha de la presentación de ofertas'), 'el Anexo 2 (servicios) trae los 15 años');
  ok(textoDe(PLANTILLA_UIT_EETT).includes('durante los diez (10) años anteriores a la fecha de la presentación de ofertas'), 'el Anexo 1 (bienes) trae los 10 años');
  ok([PLANTILLA_UIT_TDR, PLANTILLA_UIT_EETT].every((p) => /no es posible que acredite su experiencia únicamente/.test(textoDe(p))), 'los dos traen la regla de los privados');

  const periodo = h('a', '5.2.1', 'Exigencia desproporcionada de periodo de experiencia y traslado de reglas de selección', QUINCE, "Exige quince años anteriores a la 'presentación de ofertas', desproporcionado para un contrato menor.");
  const privados = h('b', '6.1.2', 'Acreditación de experiencia en el sector privado desproporcionada y restrictiva', PRIVADOS, 'Debe acreditarse con comprobantes de pago cancelados.');
  const monto = h('c', '6.1.2', 'El monto facturado que se pide no guarda proporción con el servicio', QUINCE, 'Se exige más de lo que cuesta el servicio.');
  const a = {
    regimen: 'menor_8uit',
    objeto_contratacion: 'servicios',
    hallazgos: [periodo, privados, monto],
    stats: { criticos: 0, altos: 3, medios: 0, bajos: 0 },
    controles: [
      { id: '5.2.1', estado: 'con_observacion', motivo: '', clausulas: 1 },
      { id: '6.1.2', estado: 'con_observacion', motivo: '', clausulas: 1 },
    ],
  } as unknown as AuditoriaDeRequerimiento;
  const r = sinLoQueEsValido(a);
  ok(r.hallazgos.map((x) => x.id).join() === 'c' && r.stats.altos === 1, 'se quitan las dos de César y se queda la del monto', r.hallazgos.map((x) => x.id));
  ok(r.controles?.[0].estado === 'conforme' && /formato/.test(r.controles[0].motivo), 'el control queda conforme, con el porqué', r.controles?.[0]);
  ok(r.controles?.[1].estado === 'con_observacion', 'el que conserva otra observación no cambia');
  ok(sinLoQueEsValido({ ...a, hallazgos: [monto] }).hallazgos.length === 1, 'sin nada que quitar, queda igual');

  const o = (titulo: string, cita: string) => ({ titulo, cita, detalle: '' });
  ok(objetaElFormato(o('Periodo de experiencia excesivo', QUINCE), 'bienes', true) === null, '15 años en bienes no es el formato: se observa');
  ok(objetaElFormato(o('Periodo de experiencia excesivo', QUINCE.replace('quince (15)', 'veinte (20)')), 'servicios', true) === null, '20 años tampoco');
  ok(objetaElFormato(o('Periodo de experiencia excesivo', QUINCE.replace('quince (15)', '15')), 'servicios', true) === 'periodo', 'reconoce el 15 solo con cifras');
  ok(objetaElFormato(o('Acreditación restrictiva de la experiencia', `${PRIVADOS} Se presenta copia legalizada.`), 'servicios', true) === null, 'pedir copias legalizadas es más que el formato: se observa');
}

console.log('— Las penalidades en UIT');
{
  const CUADRO = 'Por no usar el uniforme | 2 % de la UIT por ocurrencia';
  const uit = (titulo: string, detalle: string) => objetaLaUIT({ titulo, cita: CUADRO, detalle });
  ok(uit('Penalidad calculada sobre la UIT', 'La UIT no guarda relación con el monto del contrato.'), 'no se observa que la base sea la UIT');
  ok(uit('Base de cálculo inadecuada en las otras penalidades', 'La penalidad debe calcularse sobre el monto del contrato y no en porcentajes de la UIT.'), 'ni se pide calcularla sobre el contrato');
  ok(!uit('Penalidad excesiva por no usar el uniforme', 'El 50 % de la UIT es excesivo frente a la falta y no guarda relación con ella.'), 'una penalidad excesiva se sigue observando');
  ok(!uit('Otras penalidades sin procedimiento', 'No dice el plazo para los descargos. La UIT no guarda relación con el contrato.'), 'si además falta el procedimiento, se queda');
  ok(!uit('Penalidad sin base de cálculo', 'Dice «2 %» sin indicar si es de la UIT o del pago mensual.'), 'si no se dice sobre qué se calcula, se queda');
  ok(!objetaLaUIT({ titulo: 'La cuantía pasa de 8 UIT', cita: '', detalle: 'El monto no guarda relación con las 8 UIT.' }), 'las 8 UIT de la cuantía no son una penalidad');
}

console.log('— Lo que reciben los jueces');
{
  ok(/15 en servicios/.test(REVISAR_EN_MENORES['6.1.2'].join(' ')) && /15 en servicios/.test(reglasDelRegimen('menor_8uit')), 'saben qué trae el formato');
  ok(/UIT es una base de cálculo válida/.test(REVISAR_EN_MENORES['3.7.2'].join(' ')), 'saben que la UIT vale');
  const doc = 'Se aprecia que dicha exigencia no se condice con la forma de acreditación de la experiencia, de acuerdo a lo previsto en las bases.';
  ok(citaEnElFragmento('dicha exigencia no se condice con la forma de acreditación de la experiencia, de acuerdo a lo previ', doc).endsWith('de acuerdo a lo…'), 'una cita cortada a media palabra no deja la palabra rota');
  ok(citaEnElFragmento('dicha exigencia no se condice con la forma de acreditación', doc) === 'dicha exigencia no se condice con la forma de acreditación', 'una cita entera queda igual');
}

console.log(fallos ? `\n❌ ${fallos} fallo(s)` : '\n✅ Todo bien');
process.exit(fallos ? 1 : 0);

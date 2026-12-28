/**
 * Documento 32 de César, fase 2 (28/12/2026): obligaciones sin plazo, listas
 * de protección personal que no coinciden y la cuarta lectura del documento.
 * Sin red ni base. Todos los textos son inventados.
 *
 *   npx tsx scripts/pruebas/doc32-consistencia.ts
 */
import type { AuditoriaDeRequerimiento, HallazgoDeAuditoria } from '@/lib/evaluacion/auditoria-tdr';
import { controlDePersonalYGarantia, sinLoQueCubrenLosControles } from '@/lib/evaluacion/bases/evaluar';
import { listasDeProteccion, obligacionSinPlazo } from '@/lib/evaluacion/bases/obligaciones-y-listas';
import { PARA_EL_MODELO, PRECEDENTES } from '@/lib/evaluacion/bases/personal-y-garantia';
import { esDeLasComprobaciones } from '@/lib/evaluacion/bases/revision';
import type { FuenteCitada } from '@/lib/evaluacion/bases/fuentes';
import type { HallazgoBases } from '@/lib/evaluacion/bases/tipos';
import { PUNTOS, leerEnConjunto } from '@/lib/evaluacion/requerimiento/lectura-de-conjunto';
import { aplicarPersonalYGarantia } from '@/lib/evaluacion/requerimiento/personal-y-garantia';
import { controlPorId } from '@/lib/evaluacion/requerimiento/indice-maestro';

let fallos = 0;
const ok = (nombre: string, bien: boolean, detalle?: unknown) => {
  if (!bien) fallos++;
  console.log(`${bien ? '✅' : '❌'} ${nombre}${bien || detalle === undefined ? '' : `\n     ${JSON.stringify(detalle)?.slice(0, 700)}`}`);
};

console.log('── Obligaciones sin plazo ──');
const SIN_PLAZO = [
  'CONFIDENCIALIDAD. El contratista guardará reserva de la información de manera indefinida.',
  'El contratista mantendrá la confidencialidad a perpetuidad. Fin.',
  'La obligación de confidencialidad continuará vigente incluso luego de la culminación del presente contrato.',
  'El proveedor se obliga a no divulgar la información por tiempo indeterminado.',
  'La reserva de la información se mantendrá permanentemente.',
  'El contratista tendrá a su cargo la custodia de los documentos durante todo el tiempo que la Entidad lo requiera.',
  'El soporte técnico se brindará sin límite de tiempo.',
];
for (const t of SIN_PLAZO) ok(`Se ve: ${t.slice(0, 95)}`, !!obligacionSinPlazo(t));
const NORMALES = [
  'El contratista guardará confidencialidad durante el contrato y por dos (2) años posteriores a su culminación.',
  'La confidencialidad subsistirá luego de la culminación del contrato por un período de tres años.',
  'El contratista guardará confidencialidad durante la ejecución del contrato.',
  'El servicio contará con supervisión permanente del personal y soporte técnico de manera permanente en horario de oficina.',
  'La Entidad tendrá los derechos de propiedad intelectual a perpetuidad y de forma exclusiva.',
  'Entregar una licencia de uso perpetua del software, con soporte técnico por un año.',
  'La inscripción en el RNP tiene vigencia indeterminada y es responsabilidad del postor.',
  'La garantía de fiel cumplimiento se mantiene vigente hasta el consentimiento de la liquidación.',
  'La confidencialidad no podrá ser de duración indefinida.',
  // Así lo dicen los modelos de César para contratos menores.
  'La obligación de confidencialidad subsistirá aun después de culminada la relación contractual, mientras la información conserve su carácter confidencial.',
  'El contratista es responsable por vicios ocultos por un año después de la conformidad.',
];
for (const t of NORMALES) ok(`No se observa: ${t.slice(0, 95)}`, obligacionSinPlazo(t) === null, obligacionSinPlazo(t));
const dos = obligacionSinPlazo('4.3 CONFIDENCIALIDAD. El contratista guardará reserva de manera indefinida. 9.1 Plazos. La confidencialidad se mantiene por diez (10) años posteriores a la prestación.');
ok('Dice qué plazo fija la otra parte', /10\) años/.test(dos?.nota?.enOtraParte ?? ''), dos);
const deLey = obligacionSinPlazo('El contratista guardará reserva indefinida... de los datos personales, de manera indefinida, conforme a la Ley N° 29733.');
ok('Si la sostiene una ley, se marca', deLey?.nota?.deLey === true, deLey);

console.log('\n── Listas de protección personal ──');
const TRES = '4.1 Implementos. El personal usará como equipo de protección personal: casco, chaleco y botas punta de acero.';
const CINCO = '4.3 Seguridad. El contratista entrega los equipos de protección personal: casco, chaleco, botas punta de acero, guantes de seguridad y lentes de protección.';
const l = listasDeProteccion(`${TRES} ${CINCO}`);
ok('Tres en un numeral y cinco en otro', l?.nota?.soloEnLaOtra?.join() === 'guantes,lentes de seguridad' && l.nota.soloEnLaPrimera?.length === 0, l);
const enVinetas = listasDeProteccion(`${TRES} 4.3 Equipos de protección personal (EPP) • Casco • Chaleco • Botas punta de acero • Guantes de seguridad • Lentes de protección 4.4 Pago. Único.`);
ok('También si vienen en viñetas', enVinetas?.nota?.soloEnLaOtra?.length === 2, enVinetas);
ok('Iguales en otro orden: nada', listasDeProteccion(`${TRES} 4.3 Los EPP son botas, casco y chaleco.`) === null);
ok('«Entre otros» no es una lista cerrada', listasDeProteccion(`${TRES} 4.3 Los EPP son casco, guantes, entre otros.`) === null);
ok('Para otro riesgo no se contradicen', listasDeProteccion(`${TRES} 4.3 Equipo de protección personal para trabajos en altura: casco, arnés y guantes.`) === null);
ok('La compra de cascos y guantes no es una lista de protección', listasDeProteccion('Ítem 1: cascos y guantes. Ítem 2: botas y chalecos.') === null);

console.log('\n── En el requerimiento ──');
const TDR = `[[PÁGINA 1]]
4. OBLIGACIONES
4.1 Implementos
El personal usará como equipo de protección personal: casco, chaleco y botas punta de acero.
[[PÁGINA 2]]
4.3 Seguridad
Se entregan los equipos de protección personal: casco, chaleco, botas punta de acero, guantes de seguridad y lentes de protección.
[[PÁGINA 3]]
4.4 Confidencialidad
El contratista guardará reserva de la información de manera indefinida.
[[PÁGINA 4]]
9.1 Condiciones generales
La confidencialidad se mantiene por diez (10) años posteriores a la prestación.`;
const hallazgo = (o: Partial<HallazgoDeAuditoria>) =>
  ({ id: 'm', control: '5.2.1', categoria: 'otro', severidad: 'medio', titulo: '', descripcion: '', recomendacion: '', ubicacion: '', extracto_literal: '', fundamento_normativo: [], ...o }) as HallazgoDeAuditoria;
const todos = PRECEDENTES.duracion.map((p) => ({ ...p, titulo: p.numero, extracto: '' }) as unknown as FuenteCitada);
const base = {
  regimen: 'seleccion', objeto_contratacion: 'servicios', resumen_ejecutivo: '', stats: { criticos: 0, altos: 0, medios: 3, bajos: 0 }, consultas: [],
  hallazgos: [
    hallazgo({ id: 'm1', titulo: 'Los equipos de protección personal difieren', extracto_literal: 'casco, chaleco y botas punta de acero' }),
    hallazgo({ id: 'm2', control: '2.2.13', titulo: 'Contradicción en los EPP exigidos', extracto_literal: 'casco, chaleco, botas punta de acero, guantes de seguridad y lentes de protección' }),
    hallazgo({ id: 'm3', titulo: 'No se dice quién paga los equipos', extracto_literal: 'Se entregan los equipos de protección personal: casco', recomendacion: 'Decir quién asume el costo.' }),
  ],
  controles: ['5.2.1', '2.2.13'].map((id) => ({ id, estado: 'conforme', motivo: 'x' })),
} as unknown as AuditoriaDeRequerimiento;
const r = aplicarPersonalYGarantia(base, TDR, todos);
const de = (x: string) => r.hallazgos.find((h) => h.id === `personal_y_garantia_${x}`);
ok('Lo que los jueces vieron dos veces sale una sola vez', !!de('proteccion') && !r.hallazgos.some((h) => ['m1', 'm2'].includes(h.id)), r.hallazgos.map((h) => h.id));
ok('La lista, en su página y con las dos frases', /Pág\. 1/.test(de('proteccion')?.ubicacion ?? '') && /guantes y lentes de seguridad solo están en la segunda/i.test(de('proteccion')?.descripcion ?? ''), de('proteccion'));
ok('No se propone la lista más larga', /No se adopta la más larga/.test(de('proteccion')?.recomendacion ?? ''));
ok('La confidencialidad, en la página 3 y con el plazo de la otra parte', /Pág\. 3/.test(de('duracion')?.ubicacion ?? '') && /10\) años/.test(de('duracion')?.descripcion ?? ''), de('duracion'));
ok('Con sus pronunciamientos y el 44.6', de('duracion')?.fuentes?.length === 5 && /44\.6/.test(JSON.stringify(de('duracion')?.fundamento_normativo)));
ok('Sus controles existen', !!controlPorId('5.2.1') && controlPorId('5.2.1')!.nombre.includes('obligaciones'));
const menor = aplicarPersonalYGarantia({ ...base, regimen: 'menor_8uit' }, TDR, todos);
ok('En un contrato menor, sin el artículo 44 ni precedentes', !/44\.6|Pronunciamiento/.test(JSON.stringify(menor.hallazgos)) && menor.hallazgos.some((h) => h.id.endsWith('duracion')));

console.log('\n── La cuarta lectura ──');
const suyos = PUNTOS.filter((p) => p.parte === 'consistencia');
ok('Seis puntos, con un control que existe', suyos.length === 6 && suyos.every((p) => !!controlPorId(p.control)), suyos.map((p) => p.control));
void (async () => {
  const LARGO = `${TDR}\n5.1 Capacitación\nPrestación accesoria: capacitación de dos (2) horas en el uso y la manipulación del sistema.\n5.2 Mantenimiento\nEl personal de la Entidad realizará el mantenimiento preventivo mensual del sistema.`;
  const obs = (citas: string[]) => ({ titulo: 'La capacitación no alcanza', citas, descripcion: 'La capacitación enseña solo el uso y al personal también le toca el mantenimiento preventivo.', recomendacion: 'Ajustar las horas y los temas.' });
  const lee = (doc: string, puntos: unknown[]) => leerEnConjunto(doc, { conPaginas: true, regimen: 'seleccion', objeto: 'servicios' }, { generar: async (_s, p) => JSON.stringify({ puntos: /"listas":/.test(p) ? puntos : [] }) });
  const x = await lee(LARGO, [
    { id: 'accesorias', estado: 'observado', hallazgos: [obs(['capacitación de dos (2) horas en el uso y la manipulación del sistema', 'El personal de la Entidad realizará el mantenimiento preventivo mensual del sistema'])] },
    { id: 'listas', estado: 'observado', hallazgos: [obs(['casco, chaleco y botas punta de acero'])] },
  ]);
  ok('La capacitación accesoria sale con sus dos frases', x.hallazgos.some((h) => h.id.startsWith('conjunto_accesorias') && /Se compara con/.test(h.descripcion)), x.hallazgos.map((h) => h.id));
  ok('Una lista sin la otra no se afirma', !x.hallazgos.some((h) => h.id.startsWith('conjunto_listas')));
  const vistos: string[] = [];
  await leerEnConjunto('[[PÁGINA 1]]\n1. Compra de papel bond.', { conPaginas: true }, { generar: async (_s, p) => (vistos.push(p), '{"puntos":[]}') });
  ok('Sin prestaciones accesorias no se pregunta por ellas', !vistos.some((p) => /"accesorias":/.test(p)));

  console.log('\n── Lo nuestro no se atribuye al estándar ──');
  const reglas = `Bloque «Personal»: ${PARA_EL_MODELO.garantia} ${PARA_EL_MODELO.duracion}`;
  const estandar = 'Adicionalmente a la penalidad por mora, se aplican las siguientes penalidades. La garantía comercial se indica en el numeral que corresponda.';
  ok('Una comprobación copiada no va como texto del estándar', esDeLasComprobaciones(`⟦Instrucción para la Entidad: ${PARA_EL_MODELO.duracion}⟧`, reglas, estandar));
  ok('El texto del estándar sí', !esDeLasComprobaciones('Adicionalmente a la penalidad por mora, se aplican las siguientes penalidades', reglas, estandar));

  console.log('\n── En las bases ──');
  const texto = TDR.replace(/\[\[PÁGINA \d+\]\]\n/g, '').replace(/\n/g, ' ');
  const b = { texto } as Parameters<typeof controlDePersonalYGarantia>[0];
  const c = await controlDePersonalYGarantia(b, [], undefined, undefined);
  ok('Las mismas dos', ['duracion', 'proteccion'].every((k) => c.hallazgos.some((h) => h.id.endsWith(k))), c.hallazgos.map((h) => h.id));
  const quedan = sinLoQueCubrenLosControles([{ titulo: 'La confidencialidad es indefinida', enLasBases: 'El contratista guardará reserva de la información de manera indefinida', analisis: '' } as HallazgoBases], c.controles, texto);
  ok('Y lo que el modelo repite se quita', quedan.length === 0);

  console.log(fallos ? `\n❌ ${fallos} fallo(s)` : '\n✅ Todo bien');
  process.exit(fallos ? 1 : 0);
})();

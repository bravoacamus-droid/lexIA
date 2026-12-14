/**
 * La lectura de conjunto del requerimiento (César, 14/12/2026): las once
 * observaciones que A-LexIA no hizo en un servicio de limpieza con varias
 * sedes. El documento de la prueba es inventado y trae los mismos defectos.
 *
 * Sin red: la respuesta del modelo es de mentira. Con IA y el archivo real,
 * `auditoria-requerimiento.ts`.
 *
 * Uso: npx tsx scripts/pruebas/requerimiento-en-conjunto.ts
 */
import { comprobarConjunto, leerEnConjunto, sumarConjunto } from '../../src/lib/evaluacion/requerimiento/lectura-de-conjunto';
import { revisarReferencias } from '../../src/lib/evaluacion/requerimiento/referencias';
import { rmvDesactualizada } from '../../src/lib/evaluacion/requerimiento/remuneracion-minima';
import { segmentarRequerimiento } from '../../src/lib/evaluacion/requerimiento/segmentar';
import { numeroQueSeCita } from '../../src/lib/evaluacion/bases/fuentes';
import { topeSinCuantia } from '../../src/lib/evaluacion/requerimiento/exigibles';
import { juntar, parejasPosibles } from '../../src/lib/evaluacion/requerimiento/depurar';
import type { AuditoriaDeRequerimiento, HallazgoDeAuditoria } from '../../src/lib/evaluacion/auditoria-tdr';

let fallas = 0;
const ok = (c: unknown, t: string) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) fallas++;
};
const HOY = new Date('2026-12-14T15:00:00Z');

const DOC = `[[PÁGINA 1]]
Página 1 de 5
5.1 Personal requerido
El contratista contará con personal volante para cubrir ausencias, sin costo adicional para la entidad.
5.2 Distribución
Nota: en la Sede Norte, los días sábados el servicio se presta en un solo turno, de 06:00 a 14:00 horas.
5.3 Horarios
Sede Norte | Sábados | Mañana | 6:00 a 10:00 horas | 1
Sede Sur | Lunes, miércoles y viernes | Mañana | 8:00 a 10:00 horas | 1
La Entidad podrá modificar los horarios y dicha modificación no deberá generar costos adicionales para la Entidad.
[[PÁGINA 2]]
Página 2 de 5
5.8 Documentos para el contrato
El postor presentará la estructura de costos del servicio conforme al Anexo N° 4 y los requisitos del personal de limpieza según el numeral 6.14.
5.10 Seguros
El contratista contratará el seguro complementario de trabajo de riesgo para todo su personal.
5.10 Plan de trabajo
El contratista presentará el plan de trabajo dentro de los cinco días siguientes.
6.9 Reajuste de los pagos
No aplica
6.12 Vicios ocultos
Un año desde la conformidad.
6.14 Normas de anticorrupción
El contratista no ofrece pagos indebidos. La inhabilitación consta en el anexo 1 del Reglamento de la Ley.
[[PÁGINA 3]]
Página 3 de 5
ANEXO N° 1 RELACIÓN DE MATERIALES
N° | Descripción | Sede Norte
26 | Lejía | 4
27 | Papel toalla | 2
28 | Jabón líquido | 3
28 | Escobas de plástico | 1
29 | Trapeador | 1
30 | Cera | 1
[[PÁGINA 4]]
Página 4 de 5
ANEXO N° 2 ESTRUCTURA DE COSTOS DEL SERVICIO
Remuneración mínima vital | 1,130.00
Monto mensual por la cantidad de personal requerido | x 22
[[PÁGINA 5]]
Página 5 de 5
ANEXO N° 3 REGISTRO DE ASISTENCIA DEL PERSONAL
Nombre | Hora de ingreso | Hora de salida`;

const ctx = { regimen: 'seleccion' as const, objeto: 'servicios' as const, conPaginas: true, hoy: HOY };

console.log('── Remuneración mínima vital ──');
const de = (t: string, hoy = HOY) => rmvDesactualizada(segmentarRequerimiento(t, { conPaginas: true }), hoy);
ok(de(DOC)?.monto === 1130, 'la de S/ 1,130 ya no rige en diciembre de 2026');
ok(de(DOC, new Date('2026-09-15T12:00:00Z')) === null, 'en setiembre de 2026 sí regía');
ok(de('5.1 Costos\nLa RMV pasó de S/ 1,130.00 a S/ 1,230.00 desde octubre de 2026.') === null, 'si el texto ya trae la vigente, nada');
ok(de('5.1 Costos\nRemuneración básica | 1,500.00') === null && de('5.1 Costos\nEl operario medio tiempo percibe S/ 615.00 de remuneración básica') === null, 'un sueldo que no es una RMV anterior, nada');
ok(de('5.1 Penalidad\nPor cada ocurrencia, S/ 1,130.00 de penalidad') === null, 'el mismo monto en otra cosa, nada');
const propias = comprobarConjunto(DOC, ctx);
const rmv = propias.find((h) => h.id === 'conjunto_rmv')!;
ok(/015-2026-TR/.test(rmv.fundamento_normativo![0].norma) && /1,230\.00/.test(rmv.recomendacion), 'con el decreto y el monto vigente');
ok(/otro aumento de S\/ 70\.00/.test(rmv.descripcion) && /no hay reajuste/.test(rmv.descripcion), 'avisa del segundo aumento y de que no hay reajuste');
ok(rmv.ubicacion_detalle?.capitulo === 'Anexo N.° 2' && rmv.ubicacion_detalle.pagina === '4', 'y la ubica en su anexo');

console.log('\n── Referencias, numeración y anexos ──');
const r = revisarReferencias(DOC);
const de2 = (c: string) => r.errores.filter((e) => e.clase === c);
ok(de2('anexo_inexistente').length === 1 && /Anexo N\.° 4.*está en el Anexo N\.° 2/.test(de2('anexo_inexistente')[0].texto), 'el Anexo 4 no existe y la estructura de costos está en el 2');
ok(de2('numeracion_repetida').length === 1 && /5\.10.*Seguros.*Plan de trabajo/.test(de2('numeracion_repetida')[0].texto), 'el numeral 5.10 está dos veces');
ok(de2('item_repetido').length === 1 && /ítem 28.*Jabón.*Escobas/.test(de2('item_repetido')[0].texto), 'el ítem 28 está dos veces');
ok(r.parejas.some((p) => p.destino === 'numeral 6.14' && /anticorrupci/.test(p.titulo)), 'la remisión al 6.14 va al modelo con el título del 6.14');
ok(!r.errores.some((e) => /Reglamento/.test(e.texto)), 'el anexo de una norma no es del requerimiento');
const limpio = revisarReferencias('5.1 Objeto\nServicio conforme al Anexo N° 1.\n5.2 Plazo\nTreinta días.\nEl postor acredita su experiencia en el Anexo N° 11 de su oferta.\nANEXO N° 1 MATERIALES\n1 | Lejía\n2 | Cera\n3 | Jabón\n4 | Papel\n5 | Bolsas');
ok(limpio.errores.length === 0, 'un documento ordenado no tiene errores, y el Anexo 11 es de las bases');
ok(revisarReferencias('5.1 Objeto\nSe adjunta el Anexo N° 1.').errores.length === 0, 'si los anexos van en otro archivo, no se observa');
const lista = revisarReferencias('5.1 Vidrios\nEn el Anexo N° 4 se muestra la fachada del inmueble principal.\n5.17 Anexos\n• Anexo N° 4: Formato de control de asistencia del supervisor\n• Anexo N° 5: Panel fotográfico de la fachada\nANEXO N° 4\nDía | Firma\nANEXO N° 5\nFoto');
ok(lista.errores.length === 0 && lista.parejas.length === 1 && /asistencia/.test(lista.parejas[0].titulo), 'un anexo que existe pero trata de otra cosa también va al modelo');
const conHojas = comprobarConjunto(DOC, { ...ctx, ilegibles: [5] }).find((h) => h.id === 'conjunto_referencias')!;
ok(!/Anexo N\.° 4/.test(conHojas.descripcion) && /ítem 28/.test(conHojas.descripcion), 'con hojas sin leer no se dice que falte un anexo');
ok(segmentarRequerimiento('5.1 Anexo\nRecogedor de\n31.7 cm ancho x 76.5 cm altura', { conPaginas: false }).every((c) => c.numeral !== '31.7'), 'una medida no es un numeral');

const conLista = segmentarRequerimiento('5.8 Documentos para el contrato\nb) Del personal:\n1. Copia del documento de identidad.\n2. Certificado de salud vigente.\n6. CONDICIONES DE CONTRATACIÓN\nLas que siguen a continuación.\n6.1 Modalidad de pago\nSuma alzada para todo el servicio.', { conPaginas: false });
ok(conLista.some((c) => c.numeral === '5.8' && c.literal === 'b), ítem 2') && conLista.some((c) => c.capitulo.startsWith('6. CONDICIONES') && c.numeral === '6.1'), 'el segundo documento de una lista no es el capítulo 2');

ok(segmentarRequerimiento('5.1 Equipos\nDe acuerdo con lo respondido.\n12. (EMPRESA)\nSe acoge la consulta formulada.', { conPaginas: false }).every((c) => c.numeral === '5.1'), 'el nombre entre paréntesis de quien consultó no es un capítulo');

console.log('\n── Lo que salió con un TDR de traslado de valores ──');
const mype = { control: '6.1.2', titulo: 'Monto de experiencia para MYPE excede el tope legal del 25 % de la cuantía', descripcion: 'S/ 50,000.00 es el 50 % de la cuantía exigida.' };
ok(topeSinCuantia(mype, 'El postor acredita S/ 100,000.00 por servicios similares.'), 'sin la cuantía en el documento no se dice que la experiencia pasa el tope');
ok(!topeSinCuantia(mype, 'La cuantía de la contratación asciende a S/ 150,000.00.'), 'con la cuantía, sí se observa');
ok(!topeSinCuantia({ ...mype, titulo: 'Se restringe la experiencia con privados' }, ''), 'y lo demás de la experiencia no cambia');
ok(numeroQueSeCita('directiva0001_2025ef5401', 'Directiva N° 0001-2025-EF/54.01', 'directiva') === 'Directiva N° 0001-2025-EF/54.01', 'una directiva se cita por su número y no por su archivo');
ok(numeroQueSeCita('Texto de la Directiva N° 016-2025-OECE-CD', 'Directiva N° 016-2025-OECE-CD - Retención de Multas Impagas', 'directiva') === 'Directiva N° 016-2025-OECE-CD' && numeroQueSeCita('Directiva primera modificación', 'Directiva N° 003-2025-PERÚ COMPRAS - Gestión', 'directiva') === 'Directiva N° 003-2025-PERÚ COMPRAS', 'también las que se guardaron como «Texto de la…»');
ok(numeroQueSeCita('Opinión N° 003-2022/DTN', 'Opinión', 'opinion') === 'Opinión N° 003-2022/DTN', 'lo demás se cita igual');

console.log('\n── Lo que compara el modelo, comprobado ──');
const obs = (citas: string[], mas = {}) => ({ titulo: 'Problema concreto', citas, descripcion: 'El cuadro y la nota dicen cosas distintas y no se puede cotizar con certeza.', recomendacion: 'Consolidar los turnos en un solo cuadro.', ...mas });
const pedidos: string[] = [];
const respuestas = {
  personal: {
    puntos: [
      { id: 'turnos', estado: 'observado', hallazgos: [obs(['los días sábados el servicio se presta en un solo turno, de 06:00 a 14:00 horas', 'Sede Norte Sábados Mañana 6:00 a 10:00 horas'])] },
      { id: 'jornadas', estado: 'observado', hallazgos: [obs(['Lunes, miércoles y viernes | Mañana | 8:00 a 10:00 horas'])] },
      { id: 'reemplazos', estado: 'observado', hallazgos: [obs(['El contratista contará con personal de retén las veinticuatro horas'])] },
      { id: 'sedes', estado: 'sin_problema', hallazgos: [obs(['ANEXO N° 1 RELACIÓN DE MATERIALES'])] },
      { id: 'cambios', estado: 'observado', hallazgos: [obs(['dicha modificación no deberá generar costos adicionales para la Entidad'])] },
    ],
  },
  contrato: {
    puntos: [
      { id: 'cambios', estado: 'observado', hallazgos: [obs(['dicha modificación no deberá generar costos adicionales para la Entidad'], { descripcion: 'La cláusula traslada los mayores costos al contratista, es nula de pleno derecho y no permite cotizar.' })] },
      { id: 'otras_incoherencias', estado: 'observado', hallazgos: [obs(['El contratista presentará el plan de trabajo dentro de los cinco días siguientes'])] },
    ],
    remisiones_equivocadas: [{ n: r.parejas.findIndex((p) => p.destino === 'numeral 6.14') + 1, donde_esta: '' }, { n: 99 }],
  },
};
void (async () => {
  const { hallazgos, fallidas } = await leerEnConjunto(DOC, ctx, {
    generar: async (_s, p) => {
      pedidos.push(p);
      return JSON.stringify(/"turnos":/.test(p) ? respuestas.personal : respuestas.contrato);
    },
  });
  const h = (id: string) => hallazgos.find((x) => x.id.startsWith(`conjunto_${id}`));
  ok(pedidos.length === 2 && pedidos.every((p) => p.includes('ANEXO N° 3')), 'dos lecturas, cada una con el documento entero');
  ok(fallidas.length === 0 && h('turnos')?.control === '5.3.2' && /Se compara con: «Sede Norte Sábados.*\(pág\. 1\)/.test(h('turnos')!.descripcion), 'la contradicción sale con sus dos partes y la página');
  ok(h('turnos')?.ubicacion_detalle?.numeral === '5.2' && h('turnos')?.ubicacion_detalle?.pagina === '1', 'con su numeral y su página');
  ok(h('jornadas') && !h('reemplazos'), 'una frase que no está en el documento no sustenta nada');
  ok(!h('sedes') && !h('otras_incoherencias'), '«sin problema» no se muestra, y una contradicción con una sola parte tampoco');
  ok(hallazgos.filter((x) => x.id.startsWith('conjunto_cambios')).length === 1, 'cada lectura responde solo por sus puntos');
  ok(!/nula de pleno derecho/.test(h('cambios')!.descripcion), 'no declara nulidades');
  ok(/numeral 6\.14.*anticorrupci/i.test(h('referencias')!.descripcion) && (h('referencias')!.descripcion.match(/(?:^|[)»]\. )\d\) /g) ?? []).length === 4, 'las remisiones equivocadas se suman a los errores de numeración, en una sola observación');
  ok(hallazgos.every((x) => x.fundamento_normativo?.length && x.ubicacion_detalle && x.recomendacion), 'todas llevan norma, ubicación y qué corregir');
  const menor = await leerEnConjunto(DOC, { ...ctx, regimen: 'menor_8uit' }, { generar: async (_s, p) => JSON.stringify(/"turnos":/.test(p) ? respuestas.personal : respuestas.contrato) });
  ok(!/art[íi]culo (?:44|119)\b/.test(JSON.stringify(menor.hallazgos)), 'en un contrato menor no se citan los artículos 44 ni 119');

  const caida = await leerEnConjunto(DOC, ctx, { generar: async () => { throw new Error('sin saldo'); } });
  ok(caida.fallidas.length === 2 && caida.hallazgos.length === 2, 'si el modelo falla, quedan la RMV y las referencias');

  console.log('\n── Con las demás observaciones ──');
  const antes = { tipo_documento: 'TDR', objeto_inferido: '', stats: {}, hallazgos: [{ ...h('cambios')!, id: 'x', origen: 'tema' }], controles: [{ id: '5.3.2', estado: 'conforme', motivo: 'Cumple.', clausulas: 1 }] } as unknown as AuditoriaDeRequerimiento;
  const final = sumarConjunto(antes, hallazgos);
  ok(final.hallazgos.filter((x) => x.control === '3.4.1').length === 1, 'la misma frase en el mismo control no se repite');
  const repetida = { ...h('cambios')!, id: 'indice_2_2_13_1', control: '2.2.13', extracto_literal: 'los requisitos del personal de limpieza según el numeral 6.14' };
  ok(!sumarConjunto({ ...antes, hallazgos: [repetida] }, hallazgos).hallazgos.some((x) => x.id === repetida.id), 'la remisión equivocada que ya está en la lista no sale otra vez');
  const pago = { ...h('cambios')!, id: 'conjunto_documentos_de_pago_1', descripcion: 'Distingue lo mensual.' };
  const juez = { ...pago, id: 'indice_4_2_1_1', control: '4.2.1', descripcion: 'Otra.', fundamento_normativo: [{ norma: 'Pronunciamiento N° 1', articulo: 'Criterio' }], fuentes: [{ tipo: 'pronunciamiento', numero: 'Pronunciamiento N° 1', criterio: 'Criterio', documentId: 'd' }] } as unknown as HallazgoDeAuditoria;
  const [unida, ...resto] = juntar([juez, pago], [[0, 1]]);
  ok(resto.length === 0 && unida.descripcion === pago.descripcion && unida.fundamento_normativo!.some((f) => f.norma === 'Pronunciamiento N° 1') && unida.tambien?.includes('4.2.1'), 'al juntarse queda la de conjunto, con los precedentes de la otra');
  const dos = [h('turnos')!, { ...h('turnos')!, id: 'z', extracto_literal: 'Sede Norte Sábados Mañana 6:00 a 10:00 horas', descripcion: 'Otra.', ubicacion_detalle: { ...h('turnos')!.ubicacion_detalle!, pagina: '2' }, titulo: 'Horario distinto' }];
  ok(parejasPosibles(dos).length === 1, 'la misma contradicción vista por su otra parte se compara para no repetirla');
  ok(final.controles![0].estado === 'con_observacion', 'el control que figuraba conforme pasa a observado');
  ok(final.stats.altos === final.hallazgos.filter((x: HallazgoDeAuditoria) => x.severidad === 'alto').length && final.hallazgos.at(-1)!.severidad === 'medio', 'y se actualizan los conteos y el orden');

  console.log(fallas ? `\n${fallas} falla(s)` : '\nTodo bien');
  process.exit(fallas ? 1 : 0);
})();

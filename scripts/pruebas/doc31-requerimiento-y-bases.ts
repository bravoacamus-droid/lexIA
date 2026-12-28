/**
 * Documento 31 de César (22/12/2026): lo que faltaba en la evaluación de
 * requerimientos y de bases. Textos inventados; sin red, sin base y sin IA.
 *
 *   npx tsx scripts/pruebas/doc31-requerimiento-y-bases.ts
 */
import { comprobarConjunto, leerEnConjunto, sumarConjunto } from '../../src/lib/evaluacion/requerimiento/lectura-de-conjunto';
import { contrastarConFichas, esDelEstado, nombresDelObjeto } from '../../src/lib/evaluacion/requerimiento/fichas-del-objeto';
import { avisoDelAcuerdo, dondeDecide, puntosUnificados, quedoAtras } from '../../src/lib/ai/acuerdos-que-unifican';
import { controlPorId } from '../../src/lib/evaluacion/requerimiento/indice-maestro';
import type { AuditoriaDeRequerimiento } from '../../src/lib/evaluacion/auditoria-tdr';
import type { Candidata, ResultadoDeFuente } from '../../src/lib/generadores/fichas/tipos';

let fallos = 0;
const ok = (c: boolean, que: string, detalle?: unknown) => {
  if (!c) fallos++;
  console.log(`${c ? '✅' : '❌'} ${que}`, c || detalle === undefined ? '' : JSON.stringify(detalle));
};

const DOC = `[[PÁGINA 1]]
1. DENOMINACIÓN DE LA CONTRATACIÓN
Adquisición de escritorios de oficina de melamina para la entidad.
2. FINALIDAD PÚBLICA
Contar con bienes para el buen desempeño de la institución.
3. OBJETIVO
Adquirir cuarenta escritorios de oficina para las áreas administrativas.
[[PÁGINA 2]]
4. CARACTERÍSTICAS
El tablero será de melamina de 25 mm de espesor con tapacanto grueso.
5. PERSONAL CLAVE
El jefe de instalación será arquitecto titulado y colegiado con tres años de experiencia.
6. OTRAS PENALIDADES
Supuestos de aplicación de penalidad | Forma de cálculo | Procedimiento
1 | Por no contar con el equipo de protección en la entrega | 0.5 % de la UIT por ocurrencia | Según informe del área usuaria
2 | Por no reemplazar un bien dañado | 1 % de la UIT por día | Según informe del área usuaria
La suma de la aplicación de las penalidades no debe exceder el 10 % del monto.
`;
const ctx = { regimen: 'seleccion' as const, objeto: 'bienes' as const, conPaginas: true };
const h = (citas: string[]) => ({ titulo: 'Problema concreto', citas, descripcion: 'Lo que se pide no se explica con lo que dice el documento y eso impide saber si hace falta.', recomendacion: 'Precisar el motivo de la compra.' });

async function main() {
  console.log('── La tercera lectura ──');
  const pedidos: Array<{ s: string; p: string }> = [];
  const generar = async (s: string, p: string) => {
    pedidos.push({ s, p });
    if (!/"finalidad_y_condiciones":/.test(p)) return '{"puntos": []}';
    return JSON.stringify({
      puntos: [
        { id: 'finalidad_y_condiciones', estado: 'observado', hallazgos: [h(['Contar con bienes para el buen desempeño de la institución'])] },
        { id: 'necesidad', estado: 'observado', hallazgos: [h(['Adquirir cuarenta escritorios de oficina para las áreas administrativas'])] },
        { id: 'ciclo_de_vida', estado: 'observado', hallazgos: [h(['una frase que no está en el documento revisado'])] },
        { id: 'profesiones', estado: 'observado', hallazgos: [h(['El jefe de instalación será arquitecto titulado y colegiado'])] },
      ],
      que_se_contrata: ['escritorios de oficina', 'sillas giratorias', 'Escritorios de oficina'],
    });
  };
  const r = await leerEnConjunto(DOC, ctx, { generar });
  const de = (id: string) => r.hallazgos.find((x) => x.id.startsWith(`conjunto_${id}`));
  const suyo = pedidos.find((x) => /"finalidad_y_condiciones":/.test(x.p))!;
  ok(pedidos.length === 4 && /área técnica estratégica/.test(suyo.s) && pedidos.filter((x) => /área técnica estratégica/.test(x.s)).length === 1, 'son cuatro lecturas, y esta la hace un área técnica estratégica');
  ok(de('finalidad')?.control === '1.2.2' && /44\.1/.test(JSON.stringify(de('finalidad')!.fundamento_normativo)), 'la finalidad mal definida se observa, con el 46.1 y el 44.1');
  ok(de('necesidad')?.control === '1.3.1' && de('necesidad')!.solicitud === 'incorporar', 'la necesidad sin justificar, también');
  ok(!de('ciclo'), 'una frase que no está en el documento no sostiene una observación');
  ok(de('profesiones')?.solicitud === 'ampliar' && /72\.3/.test(JSON.stringify(de('profesiones')!.fundamento_normativo)), 'las profesiones se piden ampliar');
  ok(r.nombres.length === 1 && r.nombres[0] === 'escritorios de oficina', 'lo que se contrata sale con palabras del documento, una vez', r.nombres);
  ok(!/"software":/.test(suyo.p) && /"ciclo_de_vida":/.test(suyo.p), 'sin software en el documento, no se pregunta por él; en bienes sí por el ciclo de vida');

  pedidos.length = 0;
  await leerEnConjunto(`${DOC}\nSuscripción anual al software de gestión documental.`, { ...ctx, objeto: 'servicios' }, { generar });
  const enServicio = pedidos.find((x) => /"finalidad_y_condiciones":/.test(x.p))!.p;
  ok(/"software":/.test(enServicio) && !/"ciclo_de_vida":/.test(enServicio), 'con una suscripción se revisa si es bien o servicio; en servicios no el ciclo de vida (44.4)');

  const menor = await leerEnConjunto(DOC, { ...ctx, regimen: 'menor_8uit' }, { generar });
  ok(!/art[íi]culo (?:44|72|119)\b/.test(JSON.stringify(menor.hallazgos)), 'en un contrato menor no se citan los artículos 44, 72 ni 119');

  console.log('\n── El procedimiento de las otras penalidades ──');
  const pen = comprobarConjunto(DOC, ctx).find((x) => x.id === 'conjunto_procedimiento_de_penalidades');
  ok(!!pen && pen.control === '3.7.2' && /notifica/.test(pen.descripcion) && /descargos/.test(pen.descripcion) && pen.ubicacion_detalle?.pagina === '2', 'sin notificación, descargos ni decisión, se observa en su página', pen);
  const completo = DOC.replace('La suma de la aplicación', 'La Entidad notifica por correo al contratista para que presente sus descargos en tres (3) días hábiles. La Entidad evalúa el descargo y decide en cinco (5) días hábiles. La suma de la aplicación');
  ok(!comprobarConjunto(completo, ctx).some((x) => x.id === 'conjunto_procedimiento_de_penalidades'), 'con el procedimiento completo, no');
  ok(!comprobarConjunto(DOC, { ...ctx, regimen: 'menor_8uit' }).some((x) => /penalidades/.test(x.id)), 'en un contrato menor es facultativo');
  ok(!comprobarConjunto(DOC, { ...ctx, enBases: true }).some((x) => /penalidades|referencias/.test(x.id)), 'en las bases ya lo revisan otros controles');
  ok(/Si falta alguno, se observa/.test(controlPorId('3.7.2')!.revisar.join(' ')) && /iii\) se basa en normas internacionales/.test(controlPorId('2.2.1')!.revisar.join(' ')), 'el índice maestro lleva las reglas del documento 31');

  console.log('\n── Contra las fichas ──');
  const ficha = (mas: Partial<Candidata> = {}): Candidata => ({ id: 'FH:1', nombre: 'Escritorio de melamina', version: '02', resolucion: 'R.M. N° 001-2026', url: 'https://central.perucompras.gob.pe/ficha.pdf', vigente: true, ...mas });
  const fuente = (candidatas: Candidata[]): ResultadoDeFuente => ({ estado: candidatas.length ? 'candidatas' : 'sin_candidatas', candidatas, consultadoEn: '' });
  const FICHA = `Características del bien. El tablero será de melamina de 18 mm de espesor. ${'Texto de la ficha homologada. '.repeat(20)}`;
  const comparacion = {
    cubre: 'parcial',
    diferencias: [
      { titulo: 'El espesor del tablero no es el de la ficha', cita_requerimiento: 'El tablero será de melamina de 25 mm de espesor', cita_ficha: 'El tablero será de melamina de 18 mm de espesor', diferencia: 'El requerimiento pide 25 mm y la ficha 18 mm.', correccion: 'Consignar 18 mm.' },
      { titulo: 'Inventada', cita_requerimiento: 'El tablero será de melamina de 25 mm de espesor', cita_ficha: 'La estructura será de acero inoxidable quirúrgico', diferencia: 'No está en la ficha.', correccion: 'x' },
    ],
  };
  const fuentes = {
    homologacion: async () => fuente([ficha(), ficha({ id: 'FH:2', nombre: 'Escritorio en revisión', vigente: false })]),
    catalogo: async () => fuente([]),
    dic: () => [],
    ficha: async () => FICHA,
    comparar: async () => JSON.stringify(comparacion),
  };
  const f = await contrastarConFichas(['escritorios de oficina'], DOC, { ...ctx, fuentes });
  ok(f.hallazgos.length === 1 && /18 mm/.test(f.hallazgos[0].descripcion) && f.hallazgos[0].ubicacion_detalle?.pagina === '2', 'la diferencia con la ficha se observa si las dos frases existen, cada una en su texto', f.hallazgos);
  ok(/44\.9/.test(JSON.stringify(f.hallazgos[0].fundamento_normativo)), 'con el numeral 44.9');
  ok(f.consultas.length === 1 && f.consultas[0].tipo === 'consulta' && /Escritorio de melamina/.test(f.consultas[0].descripcion) && !/en revisión/.test(f.consultas[0].descripcion), 'y se consulta si la ficha corresponde; la que está en revisión no se nombra');
  const otra = await contrastarConFichas(['escritorios de oficina'], DOC, { ...ctx, fuentes: { ...fuentes, comparar: async () => '{"cubre": "no"}' } });
  ok(otra.hallazgos.length === 0 && otra.consultas.length === 0, 'si es otro bien, no se dice nada');
  const caida = await contrastarConFichas(['escritorios de oficina'], DOC, { ...ctx, fuentes: { ...fuentes, ficha: async () => { throw new Error('no responde'); } } });
  ok(caida.hallazgos.length === 0 && caida.consultas.length === 1, 'si la ficha no se puede abrir, queda la consulta');
  let abiertas = 0;
  await contrastarConFichas(['escritorios de oficina'], DOC, { ...ctx, fuentes: { ...fuentes, homologacion: async () => fuente([ficha({ url: 'https://gob.pe.otro.com/f.pdf' })]), ficha: async () => (abiertas++, FICHA) } });
  ok(abiertas === 0 && !esDelEstado('http://perucompras.gob.pe/x') && esDelEstado('https://cdn.www.gob.pe/x.pdf'), 'solo se abren enlaces de páginas del Estado');
  const obra = await contrastarConFichas(['escritorios de oficina'], DOC, { ...ctx, objeto: 'obras', fuentes });
  ok(obra.consultas.length === 0, 'las obras no se buscan en fichas');
  ok(nombresDelObjeto(['x', 3, null, 'tablero de acero'], DOC).length === 0, 'un nombre que no está en el documento no se busca');

  console.log('\n── El punto que la Sala Plena ya unificó (doc 30) ──');
  const p = puntosUnificados('¿Vale un certificado ISO 37001:2016 si las bases piden el 2025?');
  ok(p.length === 1 && puntosUnificados('¿Vale una licencia de funcionamiento?').length === 0, 'los ISO 37001 tienen acuerdo; la licencia de funcionamiento, no');
  ok(quedoAtras('criterio_validado', 'ISO 37001: las salas resuelven en sentidos\nopuestos', p) && !quedoAtras('resolucion_tce', 'ISO 37001: sentidos opuestos', p) && !quedoAtras('criterio_validado', 'El anexo 3: sentidos opuestos', p), 'sale el criterio que quedó atrás, y ningún otro');
  ok(dondeDecide([{ content: 'Antecedentes' }, { content: 'El presente Acuerdo constituye precedente de observancia obligatoria' }]).length === 1, 'del acuerdo entra la parte que decide');
  ok(/\[1\], \[2\]/.test(avisoDelAcuerdo(p, [1, 2])) && avisoDelAcuerdo(p, []) === '', 'sin el acuerdo delante no se le dice al modelo que existe');

  const antes = { tipo_documento: 'EETT', objeto_inferido: '', stats: {}, hallazgos: [], controles: [] } as unknown as AuditoriaDeRequerimiento;
  const suma = sumarConjunto(antes, [], f.consultas);
  ok(suma.consultas?.length === 1 && suma.hallazgos.length === 0, 'la consulta entra en su pestaña y no como observación');
  const juez = { ...pen!, id: 'indice_3_7_2_1', origen: 'tema' as const, titulo: 'Omisión de procedimiento de notificación y descargos', descripcion: 'No hay plazos.' };
  const otro = { ...juez, id: 'indice_3_7_2_2', titulo: 'Otras penalidades sin procedimiento de descargos y desproporcionadas' };
  const sinRepetir = sumarConjunto({ ...antes, hallazgos: [juez, otro] }, [pen!]).hallazgos.map((x) => x.id);
  ok(!sinRepetir.includes(juez.id) && sinRepetir.includes(otro.id), 'el procedimiento de las penalidades no se observa dos veces', sinRepetir);

  console.log(fallos ? `\n❌ ${fallos} fallos` : '\n✅ Todo bien');
  process.exit(fallos ? 1 : 0);
}
void main();

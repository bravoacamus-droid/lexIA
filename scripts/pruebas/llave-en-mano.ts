/**
 * Equipamiento médico sin «llave en mano con mantenimiento» (Reglamento,
 * artículo 129, literal b) en la evaluación de bases y del requerimiento.
 * Sin red, sin base y sin IA; los textos son inventados.
 *
 *   npx tsx scripts/pruebas/llave-en-mano.ts
 */
import type { AuditoriaDeRequerimiento, HallazgoDeAuditoria } from '../../src/lib/evaluacion/auditoria-tdr';
import type { CapituloDeLasBases } from '../../src/lib/evaluacion/bases/capitulos';
import { prepararBases } from '../../src/lib/evaluacion/bases/cotejo';
import { controlDeLlaveEnMano, sinLoQueCubrenLosControles } from '../../src/lib/evaluacion/bases/evaluar';
import { PRECEDENTES_DE_LLAVE_EN_MANO, sistemaDelEquipoMedico } from '../../src/lib/evaluacion/bases/llave-en-mano';
import type { HallazgoBases } from '../../src/lib/evaluacion/bases/tipos';
import { aplicarLlaveEnMano } from '../../src/lib/evaluacion/requerimiento/llave-en-mano';
import { topeDeContratoMenor } from '../../src/lib/generadores/rutas';
import { getClauseCatalog } from '../../src/lib/requerimientos/catalog';

let fallos = 0;
const ok = (c: unknown, t: string, extra?: unknown) => {
  console.log(`${c ? '✅' : '❌'} ${t}${c || extra === undefined ? '' : ` → ${JSON.stringify(extra).slice(0, 500)}`}`);
  if (!c) fallos++;
};

const NOMBRE = 'Adquisición de desfibrilador y monitor multiparámetro para el servicio de emergencia';
const caso = (t: string, completo = true) => sistemaDelEquipoMedico(t, completo)?.caso ?? 'bien';

async function main() {
  console.log('── Qué dice el documento ──');
  ok(caso('3.2 Sistema de entrega Llave en mano. 3.3 Plazo de entrega: 60 días.') === 'sin_mantenimiento', 'solo «llave en mano» (el caso del Pronunciamiento 234-2026)');
  for (const t of [
    'b) SISTEMA DE ENTREGA Llave en mano con mantenimiento c) PLAZO',
    'El contrato se rige por el sistema de entrega de LLAVE EN MANO CON MANTENIMIENTO.',
    'Sistema de entrega: “llave en mano” con mantenimiento.',
    'Sistema de entrega: Llave en mano + mantenimiento preventivo por 3 años.',
    'Sistema de entrega: llave en mano con operación y mantenimiento.',
    'Sistema de entrega: llave en mano con mantenimiento, que comprende: a) Llave en mano: entrega, instalación y puesta en funcionamiento. b) Mantenimiento.',
  ])
    ok(caso(t) === 'bien', `está bien: «${t.slice(0, 62)}»`, sistemaDelEquipoMedico(t, true));
  const dos = sistemaDelEquipoMedico('3.3 Condiciones. Sistema de entrega: LLAVE EN MANO, de conformidad con el artículo 129. 12.4 El sistema de entrega es LLAVE EN MANO CON MANTENIMIENTO.', true);
  ok(dos?.caso === 'contradictorio' && /CON MANTENIMIENTO$/.test(dos.conMantenimiento!) && !/MANTENIMIENTO/.test(dos.frase), 'un numeral dice una cosa y otro, otra (el del 509-2025)', dos);
  ok(caso('Sistema de entrega: No corresponde. Plazo: 30 días.') === 'otro' && caso('SISTEMA DE ENTREGA No aplica') === 'otro', '«No corresponde» o «No aplica»');
  ok(caso('Plazo de entrega: 30 días. Garantía: 24 meses.') === 'omitido', 'no dice nada');
  ok(caso('Plazo de entrega: 30 días. Garantía: 24 meses.', false) === 'bien', 'con páginas sin leer no se afirma que falte');
  ok(caso('Sistema de entrega: No corresponde.', false) === 'otro', 'pero lo que sí se leyó se observa');
  const NOTA = 'En el caso del sistema de entrega llave en mano, la entidad contratante puede evaluar el plazo correspondiente a la entrega del bien. En el caso de llave en mano con mantenimiento no puede evaluarse el plazo de prestación del servicio de mantenimiento.';
  ok(caso(`Sistema de entrega: llave en mano con mantenimiento. ${NOTA}`) === 'bien', 'la nota de las bases estándar sobre los factores no contradice nada');
  ok(caso(`Sistema de entrega: llave en mano. ${NOTA}`) === 'sin_mantenimiento', 'ni salva a quien solo puso «llave en mano»');
  ok(caso('El sistema llave en mano con mantenimiento es obligatorio para adquirir equipamiento médico, y así se contrata.') === 'bien', 'si lo nombra al explicar la norma, no se dice que falta');
  ok(caso('Sistema de entrega: llave en mano con mantenimiento. Experiencia: venta de bienes iguales bajo la modalidad llave en mano.') === 'bien', 'la experiencia del postor no es el sistema del contrato');

  console.log('\n── Evaluación de bases ──');
  const relleno = 'Los bienes se entregan embalados y rotulados. '.repeat(12);
  const bases = (sistema: string) => prepararBases(`CAPÍTULO III REQUERIMIENTO 3.1 Finalidad pública ${relleno} 3.2 ${sistema} 3.3 Plazo de entrega: 60 días. El contratista cumple el programa de mantenimiento preventivo. Proforma: el contrato se rige por el ${sistema}`);
  const capitulos = (b: ReturnType<typeof prepararBases>) => [{ rotulo: 'CAPÍTULO III', titulo: 'REQUERIMIENTO', bases: b.texto, desde: 0, estandar: '' }] as unknown as CapituloDeLasBases[];
  const biblioteca = (numeros: string[]) =>
    ({ from: () => ({ select: () => ({ in: async (_: string, n: string[]) => ({ data: n.filter((x) => numeros.includes(x)).map((x) => ({ id: `id-${x}`, number: x })), error: null }) }) }) }) as never;
  const todos = biblioteca(PRECEDENTES_DE_LLAVE_EN_MANO.map((p) => p.numero));
  const b = bases('Sistema de entrega Llave en mano.');
  const r = await controlDeLlaveEnMano(b, capitulos(b), undefined, todos, NOMBRE);
  const o = r.hallazgos[0];
  ok(r.hallazgos.length === 1 && o.numeral === '3.2' && b.texto.includes(o.enLasBases), 'una sola observación, en su numeral y con la cita literal', o);
  ok(/129/.test(o.norma) && /234-2026/.test(o.analisis) && /509-2025/.test(o.analisis) && /313-2026/.test(o.analisis) && o.fuentes?.length === 3, 'con la norma y los tres pronunciamientos');
  ok(/Sí mencionan el mantenimiento en otra parte/.test(o.analisis), 'reconoce que el mantenimiento está descrito en otra parte');
  ok(o.paraElProveedor.tipo === 'observacion' && /Llave en mano con mantenimiento/.test(o.paraElProveedor.solicitud) && /proforma/.test(o.paraElProveedor.solicitud), 'la solicitud dice qué cambiar y dónde');
  const [sinLibros] = (await controlDeLlaveEnMano(b, capitulos(b), undefined, biblioteca([]), NOMBRE)).hallazgos;
  ok(!/Pronunciamiento/.test(sinLibros.analisis) && !sinLibros.fuentes?.length, 'solo cita lo que está en la biblioteca');
  const bien = bases('Sistema de entrega Llave en mano con mantenimiento.');
  ok((await controlDeLlaveEnMano(bien, capitulos(bien), undefined, todos, NOMBRE)).hallazgos.length === 0, 'unas bases correctas no se observan');
  for (const n of ['Adquisición de camionetas', 'Adquisición de repuestos para el tomógrafo', 'Servicio de mantenimiento de equipos médicos', null])
    ok((await controlDeLlaveEnMano(b, capitulos(b), undefined, todos, n)).hallazgos.length === 0, `no salta con «${n ?? 'sin nombre'}»`);
  const nada = bases('Lugar: el almacén.');
  const falta = await controlDeLlaveEnMano(nada, capitulos(nada), undefined, todos, NOMBRE);
  ok(falta.hallazgos[0]?.tipo === 'omision' && falta.hallazgos[0].enLasBases === '', 'si no dice nada, es una omisión');
  ok((await controlDeLlaveEnMano(nada, capitulos(nada), undefined, todos, NOMBRE, [4])).hallazgos.length === 0, 'salvo que haya páginas sin leer');
  const del = (extra: Partial<HallazgoBases>) => ({ id: 'x', titulo: '', analisis: '', enLasBases: '', norma: '', ...extra }) as HallazgoBases;
  const cita = 'Sistema de entrega Llave en mano. 3.3 Plazo de entrega: 60 días.';
  const quedan = sinLoQueCubrenLosControles(
    [
      del({ id: 'a', titulo: 'Sistema de entrega incorrecto', enLasBases: cita }),
      del({ id: 'b', titulo: 'Confunde el sistema de entrega con la modalidad de pago', enLasBases: cita }),
      del({ id: 'c', titulo: 'El plazo no dice desde cuándo corre', enLasBases: 'Plazo de entrega: 60 días.' }),
    ],
    r.controles,
    b.texto,
  ).map((x) => x.id);
  ok(quedan.join() === 'b,c', 'lo que el modelo dice de lo mismo no se repite; lo demás se conserva', quedan);

  console.log('\n── Evaluación del requerimiento ──');
  const texto = (sistema: string) => `[[PÁGINA 1]]\n1. FINALIDAD PÚBLICA\nAtender emergencias.\n[[PÁGINA 2]]\n5.2 Sistema de entrega\n${sistema}\n5.3 Plazo\nSesenta días calendario.`;
  const delModelo = { id: 'i1', control: '3.2.1', categoria: 'especificaciones_ambiguas', severidad: 'medio', titulo: 'El sistema de entrega no incluye el mantenimiento', ubicacion: '', extracto_literal: 'Llave en mano.', descripcion: 'Falta el mantenimiento.', recomendacion: 'Precisarlo.' } as HallazgoDeAuditoria;
  const plazo = { ...delModelo, id: 'i2', control: '3.3.1', titulo: 'El plazo no dice desde cuándo corre', descripcion: 'No lo dice.' } as HallazgoDeAuditoria;
  const aud = (regimen: AuditoriaDeRequerimiento['regimen'], objeto: AuditoriaDeRequerimiento['objeto_contratacion'] = 'bienes', extra: Partial<AuditoriaDeRequerimiento> = {}) =>
    ({ tipo_documento: 'EETT', objeto_inferido: '', regimen, objeto_contratacion: objeto, stats: {}, hallazgos: [plazo, delModelo], controles: [{ id: '3.2.1', estado: 'conforme', motivo: 'Cumple.', clausulas: 1 }], ...extra }) as unknown as AuditoriaDeRequerimiento;
  const prec = PRECEDENTES_DE_LLAVE_EN_MANO.map((p, i) => ({ ...p, documentId: `p${i}` }));
  const a1 = aplicarLlaveEnMano(aud('seleccion'), texto('Llave en mano.'), NOMBRE, prec);
  const x = a1.hallazgos[0];
  ok(a1.hallazgos.map((y) => y.id).join() === 'llave_en_mano_1,i2', 'reemplaza lo que dijo el modelo y va primero', a1.hallazgos.map((y) => y.id));
  ok(x.severidad === 'alto' && x.ubicacion_detalle?.pagina === '2' && x.ubicacion_detalle.numeral === '5.2', 'con su página y su numeral', x.ubicacion_detalle);
  ok(a1.controles![0].estado === 'con_observacion' && a1.stats.altos === 1 && a1.stats.medios === 1, 'el control «Sistema de entrega» pasa a observado y se rehacen los conteos');
  ok(!/postor/.test(x.recomendacion) && /cada cuánto/.test(x.recomendacion) && x.solicitud === 'modificar', 'la recomendación dice qué debe quedar escrito');
  const a2 = aplicarLlaveEnMano(aud('seleccion'), '1. FINALIDAD\nAtender emergencias.\n5.3 Plazo\nSesenta días.', NOMBRE, prec);
  ok(a2.hallazgos[0].omision && a2.hallazgos[0].solicitud === 'incorporar' && a2.controles![0].estado === 'omitido', 'si no lo indica, sale «Omitido»');
  const menor = aud('menor_8uit');
  ok(aplicarLlaveEnMano(menor, texto('Llave en mano.'), NOMBRE, prec) === menor, 'en un contrato menor no se exige');
  const servicio = aud('seleccion', 'servicios');
  ok(aplicarLlaveEnMano(servicio, texto('Llave en mano.'), NOMBRE, prec) === servicio, 'ni si lo que se contrata es un servicio');
  const correcto = aud('seleccion');
  ok(aplicarLlaveEnMano(correcto, texto('Llave en mano con mantenimiento.'), NOMBRE, prec) === correcto, 'uno correcto queda igual');
  const a3 = aplicarLlaveEnMano(aud(null), texto('Llave en mano.'), NOMBRE, prec);
  ok(!a3.hallazgos.some((y) => y.id === 'llave_en_mano_1') && a3.consultas?.length === 1 && a3.controles![0].estado === 'no_verificable', 'sin saber el régimen, sale como consulta');

  console.log('\n── La UIT del año en la redacción de cláusulas ──');
  const pistas = (['bien', 'servicio', 'obra', 'consultoria_obra'] as const).flatMap((o) => getClauseCatalog(o)).map((c) => c.aiHint).filter((t) => /contratación es ≤ 8 UIT/.test(t));
  const tope = topeDeContratoMenor();
  ok(pistas.length > 0 && pistas.every((t) => !/42,800|5,350/.test(t) && (tope ? t.includes(`S/ ${tope.toLocaleString('en-US')}`) : !/S\/ \d/.test(t.split('→')[0]))), 'la del año en curso, o ninguna si aún no está cargada');

  console.log(fallos ? `\n${fallos} falla(s)` : '\nTodo bien');
  process.exit(fallos ? 1 : 0);
}
void main();

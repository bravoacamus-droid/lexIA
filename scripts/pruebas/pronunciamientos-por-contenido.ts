/**
 * Los pronunciamientos se leen y se cuentan por código, y el chat los elige por
 * cuántas observaciones tienen. Textos inventados. Sin red, sin base y sin IA.
 *
 *   npx tsx scripts/pruebas/pronunciamientos-por-contenido.ts
 */
import { avisoPorContenido, pedidoPorContenido, pronunciamientosPorContenido } from '../../src/lib/ai/pronunciamientos-por-contenido';
import { contenidoDelPronunciamiento, fichaDeContenido, objetoDeLaReferencia } from '../../src/lib/normativa/contenido-del-pronunciamiento';

let fallas = 0;
const ok = (c: unknown, t: string, extra?: unknown) => {
  console.log(`${c ? '✅' : '❌'} ${t}${c || extra === undefined ? '' : ` → ${JSON.stringify(extra).slice(0, 500)}`}`);
  if (!c) fallas++;
};

const cab = (ref: string) =>
  `PRONUNCIAMIENTO N.º 900-2026/OECE-DSAT Entidad : Municipalidad de Villa Ejemplo Referencia : ${ref} 1. ANTECEDENTES Mediante el formulario, bajo los alcances de la Ley N.° 32069, Ley General de Contrataciones Públicas, conforme al siguiente detalle: `;
const TEXTO = `${cab('Concurso Público de Servicios N.° 1-2026-MVE-1, convocado para la contratación del “Servicio de limpieza de la sede”')}
● Cuestionamiento N.° 1 : Respecto a la absolución de la consulta y/u observación N.° 3, referida a la “Experiencia del postor”.
● Cuestionamiento N.° 2 : Respecto a la absolución de la consulta y/u observación N.° 9, referida a las “Otras penalidades”.
2. CUESTIONAMIENTOS De manera previa, cabe señalar lo siguiente. ● Cuestionamiento N.° 3 : Respecto a la absolución de la consulta y/u observación N.° 12, referida al “Personal clave”.
Cuestionamiento N.° 1 Respecto a la “Experiencia del postor” El participante señaló que en el cuestionamiento N.° 157: no se absolvió. Cuestionamiento N.° 2 Respecto a las “Otras penalidades”. Cuestionamiento N.° 3 Respecto al “Personal clave”.
3. ASPECTOS REVISADOS DE OFICIO 3.1. Forma de pago De la revisión del numeral 2.5 se aprecia: “3.2 DESCRIPCIÓN GENERAL Nombre del servicio”. 3.2. Otras penalidades 72 De la revisión del numeral 3.2 se advierte. 3.3. Anexo N.° 6 Al respecto, cabe precisar. 4. CONCLUSIONES 3.4 Texto De la revisión.`;

async function main() {
  console.log('── Lo que se lee ──');
  const c = contenidoDelPronunciamiento(TEXTO)!;
  ok(c.entidad === 'Municipalidad de Villa Ejemplo' && c.procedimiento === 'Concurso Público de Servicios N.° 1-2026-MVE-1' && /limpieza de la sede/.test(c.contratacion), 'entidad, procedimiento y lo que se contrata', c);
  ok(c.objeto === 'servicios' && c.ley === '32069', 'el objeto y la ley');
  ok(c.cuestionamientos.join('|') === 'Experiencia del postor|Otras penalidades|Personal clave', 'los tres cuestionamientos, también el que quedó tras el título, y no el «157» que cita el participante', c.cuestionamientos);
  ok(c.deOficio.join('|') === 'Forma de pago|Otras penalidades|Anexo N.° 6', 'lo revisado de oficio, sin la nota al pie, sin las bases transcritas y hasta las conclusiones', c.deOficio);
  const unico = contenidoDelPronunciamiento(`${cab('Licitación Pública N° 2-2026-MVE-1, convocada para la “Adquisición de camiones”')}Cuestionamiento Único: Respecto a la absolución de la consulta N.° 1, referida a la “Capacidad de carga”. 2. CUESTIONAMIENTO`)!;
  ok(unico.cuestionamientos.length === 1 && unico.objeto === 'bienes' && unico.deOficio.length === 0, 'cuestionamiento único');
  const transitoria = contenidoDelPronunciamiento(TEXTO.replace('bajo los alcances de la Ley N.° 32069, Ley General de Contrataciones Públicas', 'en cumplimiento de lo dispuesto por el artículo 21 de la Ley N° 30225, Ley de Contrataciones del Estado, y conforme lo dispuesto en la Cuarta Disposición Complementaria Transitoria de la Ley N° 32069'))!;
  ok(transitoria.ley === '30225', 'el que empezó con la Ley 30225 y nombra la 32069 por la disposición transitoria es de la 30225', transitoria.ley);
  ok(contenidoDelPronunciamiento(TEXTO.replace('bajo los alcances de la Ley N.° 32069', 'conforme lo dispuesto en la Cuarta Disposición Complementaria Transitoria de la Ley N° 32069'))!.ley === '30225', 'también el que solo cita la transitoria');
  const ivn = fichaDeContenido('informe_vicio_nulidad', 'INFORME IVN N° 900-2026/DSAT Entidad contratante: Hospital Ejemplo Procedimiento: Licitación Pública de Obras N° 1-2026-HE, convocada para la ejecución de la obra: “Mejoramiento del servicio de salud” Referencia: a) Expediente N° 1 Mediante el formulario, la Ley N° 32069')!;
  ok(ivn.objeto === 'obras' && ivn.entidad === 'Hospital Ejemplo' && ivn.total === 0, 'el informe IVN: objeto y entidad, sin inventar una cuenta', ivn);
  ok(fichaDeContenido('pronunciamiento', 'GAMA DE EQUIPOS Las características (…)') === undefined && fichaDeContenido('opinion', TEXTO) === undefined, 'un texto roto u otro tipo no lleva ficha');

  console.log('\n── El objeto ──');
  for (const [p, t, o] of [
    ['Licitación Pública N° 1-2024-X', '“Adquisición de tubería para la obra Mejoramiento del canal”', 'bienes'],
    ['Licitación Pública N° 1-2024-X', 'contratación de la ejecución de la obra: “Mejoramiento del camino vecinal”', 'obras'],
    ['Licitación Pública N° 1-2024-X', '“Mejoramiento del servicio de agua potable”', 'obras'],
    ['Concurso Público N° 1-2024-X', 'contratación del servicio de consultoría de obra para la supervisión de la obra', 'consultoria_obra'],
    ['Concurso Público N° 1-2024-X', '“Elaboración del expediente técnico del proyecto”', 'consultoria_obra'],
    ['Concurso Público N° 1-2024-X', '“Servicio de consultoría para el estudio de preinversión a nivel de perfil”', 'consultoria'],
    ['Concurso Público para Consultoría N° 1-2026-X', 'supervisión de la obra “Mejoramiento”', 'consultoria_obra'],
    ['Concurso Público N° 1-2024-X', '“Servicio de seguridad y vigilancia”', 'servicios'],
  ] as const)
    ok(objetoDeLaReferencia(p, t) === o, `${o}: ${t.slice(0, 60)}`, objetoDeLaReferencia(p, t));

  console.log('\n── Qué preguntas lo piden ──');
  const larga =
    'Quiero revisar un pronunciamiento o un informe de vicio de nulidad donde desarrollaron sobre una contratación de bienes, servicios en general, consultoría en general, consultoría de obras y ejecución de obras, por lo que quiero que me indiques un pronunciamiento o un informe de vicio de nulidad distinto de cada objeto de contratación antes señalado. Debe ser el que tenga mayor observaciones';
  const p = pedidoPorContenido(larga);
  ok(p?.objetos.length === 5 && p.informes && p.pronunciamientos && p.ley === '32069' && p.porObjeto === 2, 'la pregunta del 23/12/2026: los cinco objetos, con informes', p);
  ok(pedidoPorContenido('Quiero revisar un pronunciamiento sobre bienes y servicios donde haya desarrollado varios aspectos interesantes de las bases')?.objetos.join() === 'bienes,servicios', '«varios aspectos interesantes de las bases»');
  ok(pedidoPorContenido('¿Qué pronunciamiento de obras tiene más cuestionamientos?')?.objetos.join() === 'obras', 'solo obras');
  ok(pedidoPorContenido('pronunciamiento de consultoría de obra con más observaciones')?.objetos.join() === 'consultoria_obra', 'consultoría de obra no es ni obra ni consultoría en general');
  ok(pedidoPorContenido('un pronunciamiento de cada tipo de contratación')?.objetos.length === 5, 'de cada tipo, sin nombrarlos: los cinco');
  ok(pedidoPorContenido('el pronunciamiento de 2024 con más observaciones')?.ley === '30225', 'los de 2024 son de la ley anterior');
  for (const q of [
    '¿Qué dice el Pronunciamiento N° 451-2026/OECE-DSAT sobre más observaciones?',
    'Dame pronunciamientos con más observaciones sobre penalidades',
    '¿Qué pronunciamientos tratan la carta del fabricante?',
    'Dame 10 pronunciamientos sobre “experiencia del postor”',
    '¿En qué plazo se emite un pronunciamiento?',
    '¿Cuántas observaciones puede formular un participante?',
    '¿Qué pasa si las bases tienen más de un vicio?',
  ])
    ok(pedidoPorContenido(q) === null, `no lo pide: «${q}»`, pedidoPorContenido(q));

  console.log('\n── Lo que se elige ──');
  const doc = (n: number, tipo: string, objeto: string, ley: string, total: number, proc = `LP ${n}`) => ({
    id: `d${n}`, title: `Doc ${n}`, number: `N° ${n}`, type: tipo, date: `2026-01-${String(n).padStart(2, '0')}`,
    metadata: { anio: '2026', contenido: { objeto, ley, total, cuestionamientos: total, de_oficio: 0, entidad: 'Entidad', procedimiento: proc, contratacion: 'Cosa', temas: ['Tema'] } },
  });
  const base = [
    doc(1, 'pronunciamiento', 'bienes', '32069', 9), doc(2, 'pronunciamiento', 'bienes', '32069', 30, 'LP 2'), doc(3, 'pronunciamiento', 'bienes', '32069', 28, 'L.P. 2'),
    doc(4, 'pronunciamiento', 'obras', '32069', 12), doc(5, 'pronunciamiento', 'consultoria', '30225', 7), doc(6, 'informe_vicio_nulidad', 'obras', '32069', 0),
  ];
  const valor = (d: Record<string, unknown>, campo: string) => campo.split(/->>?/).reduce<unknown>((v, k) => (v as Record<string, unknown> | undefined)?.[k], d);
  const db = {
    from: (tabla: string) => {
      let f: Record<string, unknown>[] = tabla === 'normative_chunks' ? base.map((d) => ({ id: `c-${d.id}`, document_id: d.id, chunk_index: 0, content: `inicio de ${d.id}` })) : base.map((d) => ({ ...d, oculto: false, contenido: d.metadata.contenido }));
      const orden: [string, boolean][] = [];
      const q: Record<string, unknown> = {
        select: () => q, eq: (k: string, v: unknown) => ((f = f.filter((d) => valor(d, k) === v)), q), in: (k: string, v: unknown[]) => ((f = f.filter((d) => v.includes(d[k]))), q),
        order: (k: string, o: { ascending: boolean }) => (orden.push([k, o.ascending]), q), limit: () => q,
        then: (r: (x: unknown) => unknown) => {
          f.sort((a, b) => { for (const [k] of orden) { const [x, y] = [valor(a, k) as never, valor(b, k) as never]; if (x !== y) return x < y ? 1 : -1; } return 0; });
          return Promise.resolve({ data: f, error: null }).then(r);
        },
      };
      return q;
    },
  };
  const docs = await pronunciamientosPorContenido(db as never, { objetos: ['bienes', 'obras', 'consultoria'], pronunciamientos: true, informes: true, porObjeto: 2, ley: '32069', anio: null });
  ok(docs.map((d) => d.document_id).join() === 'd2,d1,d4,d6,d5', 'por objeto, de más a menos, cada procedimiento una vez; de consultoría, el de la ley anterior', docs.map((d) => d.document_id));
  const aviso = avisoPorContenido(docs, 3);
  ok(aviso.includes('[3] N° 2') && aviso.includes('30 observaciones') && aviso.includes('no está contado') && aviso.includes('[7] N° 5') && /30225/.test(aviso), 'el aviso numera como las fuentes y no inventa la cuenta del informe', aviso);
  ok(/informes de vicio de nulidad: menciona/.test(aviso) && !/informes de vicio de nulidad: menciona/.test(avisoPorContenido(docs.filter((d) => d.type === 'pronunciamiento'), 1)), 'si pidió informes, que los mencione; si no, no');
  ok(avisoPorContenido([], 1) === '', 'sin fichas cargadas, no se agrega nada');

  console.log(fallas ? `\n${fallas} falla(s)` : '\nTodo bien');
  process.exit(fallas ? 1 : 0);
}
void main();

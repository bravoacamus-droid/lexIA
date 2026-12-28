/**
 * «Dame el pronunciamiento con más observaciones de cada objeto»: se responde
 * contando, no buscando por parecido.
 *
 * POR QUÉ
 *
 * El 23/12/2026 se pidió eso dos veces y el chat contestó que «no aparece» y
 * que se buscara en el SEACE, con todos los pronunciamientos en la biblioteca.
 * Ninguno dice de sí mismo que sea el que más observaciones tiene. La ficha de
 * cada uno (`normativa/contenido-del-pronunciamiento.ts`) se guarda en
 * `metadata.contenido`; aquí se ordena y se ponen delante los que tocan. Si
 * las fichas no están cargadas, se responde como antes.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { NOMBRE_DEL_OBJETO, type FichaDeContenido, type ObjetoDelPronunciamiento } from '@/lib/normativa/contenido-del-pronunciamiento';

export interface PedidoPorContenido {
  /** Vacío: de cualquier objeto. */
  objetos: ObjetoDelPronunciamiento[];
  pronunciamientos: boolean;
  informes: boolean;
  porObjeto: number;
  ley: '32069' | '30225';
  anio: string | null;
}

export interface DocumentoPorContenido {
  id: string;
  document_id: string;
  title: string;
  number: string | null;
  type: string;
  content: string;
  ficha: FichaDeContenido;
}

const plano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ');

const COSAS = '(?:observacion(?:es)?|cuestionamientos?|consultas?|aspectos?|temas?|puntos?|vicios?|deficiencias?)';
const MAS_CONTENIDO = [
  new RegExp(`\\b(?:mayor(?:es)?|mas|muchas?|muchos?|vari[ao]s|divers[ao]s|numeros[ao]s)\\b (?:\\S+ ){0,4}?${COSAS}\\b`),
  new RegExp(`\\b${COSAS}\\b (?:\\S+ ){0,3}?(?:mas numeros[ao]s|en mayor numero)\\b`),
  /\bmas (?:complet|extens|desarrollad|observad|cuestionad)\w+/,
];
const DE_CADA_OBJETO = /\b(?:de|por|para) cada (?:uno de los )?(?:objetos?|tipos?)\b|\bdistintos? (?:de|por|para) cada\b/;

const OBJETOS: [ObjetoDelPronunciamiento, RegExp][] = [
  ['bienes', /\bbienes\b/],
  ['servicios', /\bservicios?\b/],
  ['consultoria', /\bconsultorias? en general\b|\bconsultorias?\b(?! (?:de|para) (?:la )?(?:ejecucion de )?obras?)(?! en general)/],
  ['consultoria_obra', /\bconsultorias? (?:de|para) obras?\b|\bsupervision de (?:la )?obras?\b/],
  ['obras', /\b(?:ejecucion|contratacion) de (?:la )?obras?\b|(?<!(?:consultorias?|supervision) (?:de|para) (?:la )?)\bobras?\b/],
];

export function pedidoPorContenido(pregunta: string): PedidoPorContenido | null {
  const t = plano(pregunta);
  const pronunciamientos = /\bpronunciamientos?\b/.test(t);
  const informes = /\binformes? (?:de |ivn|sobre )?(?:los |el )?(?:vicios?|ivn|nulidad)?/.test(t) && /\bivn\b|\bvicios? de nulidad\b/.test(t);
  if (!pronunciamientos && !informes) return null;
  // Con un número o con comillas piden otra cosa: ese documento, o un tema exacto.
  if (/\bn[.°º ]*\s?\d{2,4}\s?-\s?20\d\d\b|[«“"][^»”"]{6,}[»”"]/.test(t)) return null;
  if (!MAS_CONTENIDO.some((r) => r.test(t)) && !DE_CADA_OBJETO.test(t)) return null;
  // «Pronunciamientos con más observaciones sobre penalidades» es una búsqueda
  // por tema: contar no la responde.
  if (/\b(?:observaciones|cuestionamientos|consultas|aspectos)\b (?:\S+ )?(?:sobre|respecto|referid\w+|relacionad\w+|vinculad\w+|acerca)\b(?! (?:de )?(?:las )?(?:bases|cada|contratacion))/.test(t)) return null;
  const objetos = OBJETOS.filter(([, r]) => r.test(t)).map(([o]) => o);
  const anio = t.match(/\b(202[3-9])\b/)?.[1] ?? null;
  return {
    objetos: objetos.length || !DE_CADA_OBJETO.test(t) ? objetos : (Object.keys(NOMBRE_DEL_OBJETO) as ObjetoDelPronunciamiento[]),
    pronunciamientos,
    informes,
    porObjeto: objetos.length === 1 || (!objetos.length && !DE_CADA_OBJETO.test(t)) ? 5 : 2,
    ley: /\b30225\b/.test(t) || (anio !== null && Number(anio) < 2025) ? '30225' : '32069',
    anio,
  };
}

interface Fila {
  id: string;
  title: string;
  number: string | null;
  type: string;
  date: string | null;
  contenido: FichaDeContenido | null;
}

/** Los que tocan, por objeto y de más a menos observaciones; cada procedimiento una vez. */
export async function pronunciamientosPorContenido(db: SupabaseClient, p: PedidoPorContenido): Promise<DocumentoPorContenido[]> {
  const buscar = async (tipo: string, objeto: ObjetoDelPronunciamiento | null, ley: string, cuantos: number): Promise<Fila[]> => {
    let q = db
      .from('normative_documents')
      .select('id, title, number, type, date, contenido:metadata->contenido')
      .eq('type', tipo)
      .eq('oculto', false)
      .eq('metadata->contenido->>ley', ley);
    if (objeto) q = q.eq('metadata->contenido->>objeto', objeto);
    if (p.anio) q = q.eq('metadata->>anio', p.anio);
    // Los informes IVN no numeran sus observaciones: van los más recientes.
    if (tipo === 'pronunciamiento') q = q.order('metadata->contenido->total', { ascending: false });
    const { data, error } = await q.order('date', { ascending: false, nullsFirst: false }).limit(cuantos * 3);
    if (error) return [];
    const vistos = new Set<string>();
    return ((data ?? []) as unknown as Fila[])
      .filter((f) => {
        const clave = f.contenido ? plano(f.contenido.procedimiento).replace(/[^a-z0-9]/g, '') : '';
        return clave && !vistos.has(clave) && vistos.add(clave);
      })
      .slice(0, cuantos);
  };
  const otra = p.ley === '32069' ? '30225' : '32069';
  const grupos = await Promise.all(
    (p.objetos.length ? p.objetos : [null]).flatMap((o) => [
      ...(p.pronunciamientos
        ? [
            buscar('pronunciamiento', o, p.ley, p.porObjeto).then((f) =>
              // De consultoría en general casi no hay con la Ley vigente: se completa con la anterior.
              f.length || p.anio ? f : buscar('pronunciamiento', o, otra, p.porObjeto),
            ),
          ]
        : []),
      ...(p.informes ? [buscar('informe_vicio_nulidad', o, p.ley, p.pronunciamientos ? 1 : p.porObjeto)] : []),
    ]),
  );
  const filas = grupos.flat();
  if (!filas.length) return [];
  const { data } = await db.from('normative_chunks').select('id, document_id, content').in('document_id', filas.map((f) => f.id)).eq('chunk_index', 0);
  const inicio = new Map(((data ?? []) as { id: string; document_id: string; content: string }[]).map((c) => [c.document_id, c]));
  return filas.flatMap((f) => {
    const c = inicio.get(f.id);
    return c && f.contenido ? [{ id: c.id, document_id: f.id, title: f.title, number: f.number, type: f.type, content: c.content, ficha: f.contenido }] : [];
  });
}

/** Lo que se le dice al modelo. `primera` es el [N] del primero. */
export function avisoPorContenido(docs: DocumentoPorContenido[], primera: number): string {
  if (!docs.length) return '';
  const lineas = docs.map((d, i) => {
    const f = d.ficha;
    const cuenta =
      d.type === 'pronunciamiento'
        ? `${f.total} observaciones: ${f.cuestionamientos} cuestionamiento(s) de los participantes y ${f.de_oficio} aspecto(s) revisado(s) de oficio`
        : 'informe de vicio de nulidad (no enumera observaciones: no está contado)';
    const temas = f.temas.length ? ` Temas: ${f.temas.slice(0, 8).join('; ')}.` : '';
    return `[${primera + i}] ${d.number ?? d.title} · ${f.objeto ? NOMBRE_DEL_OBJETO[f.objeto] : 'objeto no identificado'} · Ley N° ${f.ley} · ${f.entidad} · ${f.procedimiento} · ${f.contratacion.slice(0, 160)} · ${cuenta}.${temas}`;
  });
  return `\n\nDOCUMENTOS YA ELEGIDOS PARA ESTA PREGUNTA. El usuario pide documentos según cuánto desarrollan. Se contaron las observaciones de todos los pronunciamientos de la biblioteca, y por objeto de contratación estos son los que más tienen, de mayor a menor:\n${lineas.join('\n')}\nResponde con estos, agrupados por objeto en el orden en que los pidió el usuario: primero el recomendado de cada objeto y después la alternativa, si la hay. De cada uno di el número, la entidad, el procedimiento, qué se contrató, cuántas observaciones tiene y sus temas principales, y cita su [N]. No digas que no aparecen ni mandes a buscarlos a otro portal. Los números de observaciones son estos: no los cambies. Si uno es de la Ley N° 30225, adviértelo.${docs.some((d) => d.type !== 'pronunciamiento') ? ' También pidió informes de vicio de nulidad: menciona el de cada objeto y aclara que esos informes no enumeran sus observaciones, así que no están contados y se muestra el más reciente.' : ''}`;
}

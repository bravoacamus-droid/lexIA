/**
 * Los factores de evaluación y requisitos de calificación, por su nombre.
 *
 * Entre el 2 y el 10/12/2026 se preguntó al chat por cada factor, en las bases
 * y en las ofertas («todos los casos respecto de ENTREVISTA…»). Con la
 * entrevista, la planificación detallada, las condiciones de procesamiento,
 * los componentes nacionales, la preferencia de los consumidores y las
 * certificaciones adicionales respondió que no aparecían, y las bases estándar
 * los regulan con ese mismo título. La búsqueda por parecido se perdía en una
 * pregunta larga y la del tema necesita dos expresiones.
 *
 * Son una lista cerrada, la de las bases estándar: **agrega ahí cada uno
 * nuevo**. El código los reconoce, dice en qué bases están y trae su texto.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

export interface Requisito {
  /** Como lo escriben los documentos: con esto se buscan los casos. */
  termino: string;
  /** Los títulos que lleva en las bases estándar. */
  titulos: string[];
  /** Nombre que también es de uso común: solo cuenta si se habla de evaluar o calificar. */
  comun?: boolean;
  si?: RegExp;
}

const REQUISITOS: Requisito[] = [
  { termino: 'entrevista', titulos: ['ENTREVISTA'] },
  { termino: 'planificación detallada', titulos: ['PLANIFICACIÓN DETALLADA'] },
  { termino: 'condiciones de procesamiento', titulos: ['CONDICIONES DE PROCESAMIENTO'] },
  { termino: 'componentes nacionales', titulos: ['PORCENTAJES DE COMPONENTES NACIONALES'], si: /componentes? \[?nacional/ },
  { termino: 'preferencia de los consumidores', titulos: ['PREFERENCIA DE LOS CONSUMIDORES BENEFICIARIOS'], si: /preferencias? de (?:los )?(?:consumidores|beneficiarios)/ },
  { termino: 'valores nutricionales', titulos: ['VALORES NUTRICIONALES'] },
  { termino: 'certificaciones adicionales', titulos: ['CERTIFICACIONES ADICIONALES DEL POSTOR'], si: /certificaciones adicionales/ },
  { termino: 'calificaciones adicionales del postor', titulos: ['CALIFICACIONES ADICIONALES DEL POSTOR'] },
  { termino: 'capacitaciones del postor', titulos: ['CAPACITACIONES DEL POSTOR'] },
  { termino: 'calificaciones adicionales del personal clave', titulos: ['CALIFICACIONES ADICIONALES DEL PERSONAL CLAVE'] },
  { termino: 'capacitación del personal clave', titulos: ['CAPACITACIÓN DEL PERSONAL CLAVE'] },
  { termino: 'capacitación al personal de la entidad', titulos: ['CAPACITACIÓN AL PERSONAL DE LA ENTIDAD CONTRATANTE'], si: /capacitacion (?:al|del) personal de la entidad/ },
  { termino: 'resolución de casos prácticos', titulos: ['RESOLUCIÓN DE CASOS PRÁCTICOS POR ESCRITO'], si: /resolucion de casos practicos/ },
  { termino: 'propuesta arquitectónica', titulos: ['PROPUESTA ARQUITECTÓNICA'] },
  { termino: 'metodología propuesta', titulos: ['METODOLOGÍA PROPUESTA'] },
  { termino: 'tecnología y métodos innovadores', titulos: ['TECNOLOGÍA Y MÉTODOS INNOVADORES'] },
  { termino: 'plan de ejecución bim', titulos: ['PLAN DE EJECUCIÓN BIM'] },
  { termino: 'gestión de procura', titulos: ['GESTIÓN DE PROCURA'] },
  { termino: 'monitoreo y control', titulos: ['MONITOREO Y CONTROL'], comun: true },
  { termino: 'gestión de riesgos', titulos: ['GESTIÓN DE RIESGOS'], comun: true },
  { termino: 'seguridad y salud', titulos: ['SEGURIDAD Y SALUD'], comun: true },
  { termino: 'sistema de gestión de la calidad', titulos: ['SISTEMA DE GESTIÓN DE LA CALIDAD', 'GESTIÓN DE CALIDAD'], comun: true, si: /gestion de (?:la )?calidad/ },
  { termino: 'sostenibilidad ambiental', titulos: ['SOSTENIBILIDAD AMBIENTAL'] },
  { termino: 'sostenibilidad social', titulos: ['SOSTENIBILIDAD SOCIAL'] },
  { termino: 'integridad en la contratación pública', titulos: ['INTEGRIDAD EN LA CONTRATACIÓN PÚBLICA', 'INTEGRIDAD EN LA CONTRATACION PÚBLICA'] },
  { termino: 'garantía comercial', titulos: ['GARANTÍA COMERCIAL DEL POSTOR'], comun: true, si: /garantia comercial/ },
  { termino: 'disponibilidad de servicios y repuestos', titulos: ['DISPONIBILIDAD DE SERVICIOS Y REPUESTOS', 'DISPONIBILIDAD DE SERVICIOS Y RESPUESTOS'] },
  {
    termino: 'mejoras',
    titulos: ['MEJORAS A LAS ESPECIFICACIONES TÉCNICAS', 'MEJORAS A LOS TÉRMINOS DE REFERENCIA', 'MEJORAS AL REQUERIMIENTO', 'MEJORA AL REQUERIMIENTO'],
    si: /mejoras? (?:a las especificaciones|a los terminos|al requerimiento)/,
  },
  { termino: 'participación en consorcio', titulos: ['PARTICIPACIÓN EN CONSORCIO'], comun: true },
  { termino: 'plazo de entrega', titulos: ['PLAZO DE ENTREGA'], comun: true },
  { termino: 'plazo de prestación del servicio', titulos: ['PLAZO DE PRESTACIÓN DEL SERVICIO'], comun: true },
  { termino: 'experiencia adicional del personal clave', titulos: ['EXPERIENCIA ADICIONAL DEL PERSONAL CLAVE', 'EXPERIENCIA ESPECÍFICA ADICIONAL DEL PERSONAL CLAVE'], si: /experiencia (?:especifica )?adicional del personal clave/ },
  { termino: 'experiencia adicional del postor', titulos: ['EXPERIENCIA ADICIONAL DEL POSTOR EN LA ESPECIALIDAD'], si: /experiencia adicional del postor/ },
  { termino: 'infraestructura estratégica', titulos: ['INFRAESTRUCTURA ESTRATÉGICA'] },
  { termino: 'equipamiento estratégico', titulos: ['EQUIPAMIENTO ESTRATÉGICO'] },
];

const llano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ');

/** El factor o requisito por el que preguntan, o null. Si nombran varios, el primero. */
export function requisitoDeLaPregunta(pregunta: string): Requisito | null {
  const t = llano(pregunta);
  const evalua = /factor|puntaje|puntua|requisitos? de calificacion|evaluacion tecnica|etapa de (?:evaluacion|calificacion)/.test(t);
  const halladas = REQUISITOS.filter((r) => evalua || !r.comun)
    .map((r) => ({ r, i: r.si ? t.search(r.si) : t.search(new RegExp(`\\b${llano(r.titulos[0])}\\b`)) }))
    .filter((x) => x.i >= 0)
    .sort((a, b) => a.i - b.i);
  return halladas[0]?.r ?? null;
}

/** «Todos los casos de…», «qué aspectos se evalúan»: pregunta por el factor entero, no por un caso suyo. */
export const pideElRequisitoEntero = (pregunta: string) =>
  /todos los casos|que aspectos|que se (?:debe )?evalua|como se (?:evalua|acredita|califica|puntua)|en que consiste|que es (?:el|la|un|una) factor|factor(?:es)? de evaluacion ?[-–:"«]/.test(llano(pregunta));

export interface TextoEnLasBases {
  requisito: string;
  /** Bases estándar que lo regulan con ese título. */
  bases: string[];
  /** Una por redacción distinta: el fragmento que lo trae y a qué bases corresponde. */
  textos: Array<{ id: string; document_id: string; content: string; titulo: string; bases: string[]; seccion: string }>;
}

interface Fragmento {
  id: string;
  document_id: string;
  chunk_index: number;
  content: string;
}

const escapar = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+');
const corto = (titulo: string) => titulo.replace(/^Bases Est[áa]ndar\s+/i, '').replace(/\bDel\b/g, 'del').replace(/\bPara\b/g, 'para').replace('Consultor a', 'Consultoría');

/**
 * El apartado, desde su título hasta el del siguiente. Los cuadros de resumen
 * repiten el título sin su contenido: el apartado es el que sigue con
 * «Evaluación:», «Requisitos:» o la advertencia que los precede.
 */
export function apartadoDelRequisito(texto: string, titulos: string[]): string | null {
  const cabeza = new RegExp(`(?:^|\\n|[ \\t]{3})[ \\t]*(?:[A-Z](?:\\.\\d+)*\\.?[ \\t\\n]*)?(?:${titulos.map(escapar).join('|')})[ \\t]*(?:\\([^)]{0,40}\\))?\\s*\\n[^]{0,90}?(?:(?:Evaluaci[óo]n|Requisitos?)\\s*:|Advertencia|Opci[óo]n N|Se eval[úu]a)`);
  const m = texto.match(cabeza);
  if (!m || m.index === undefined) return null;
  const desde = texto.slice(m.index).trimStart();
  const largo = m[0].trimStart().length;
  const fin = desde.slice(largo).search(/\n[ \t]*[A-Z](?:\.\d+)*\.?[ \t\n]+[A-ZÁÉÍÓÚÑ]{4}[A-ZÁÉÍÓÚÑ /,()]{4,}\s*\n|\n[A-ZÁÉÍÓÚÑ]{4}[A-ZÁÉÍÓÚÑ /,()]{6,}\s*\n[^\n]{0,60}\n*(?:METODOLOG|PUNTAJE|Evaluaci[óo]n:|Requisitos?:)|\nPUNTAJE TOTAL|\nCAP[ÍI]TULO/);
  return (fin >= 0 ? desde.slice(0, largo + fin) : desde).replace(/\n{3,}/g, '\n\n').trim();
}

const TOPE = 3;

export async function requisitoEnLasBases(db: SupabaseClient, r: Requisito, pregunta: string): Promise<TextoEnLasBases | null> {
  const { data: docs, error: e1 } = await db.from('normative_documents').select('id, title').eq('type', 'bases_estandar').eq('oculto', false);
  if (e1) throw new Error(e1.message);
  const titulo = new Map(((docs ?? []) as Array<{ id: string; title: string }>).map((d) => [d.id, d.title]));
  if (!titulo.size) return null;
  const { data, error } = await db
    .from('normative_chunks')
    .select('id, document_id, chunk_index, content')
    .in('document_id', [...titulo.keys()])
    .or(r.titulos.map((t) => `content.like.%${t.replace(/ /g, '%')}%`).join(','))
    .order('chunk_index');
  if (error) throw new Error(error.message);

  // De cada bases, el fragmento donde el apartado sale más completo: se solapan.
  const porBases = new Map<string, { f: Fragmento; seccion: string }>();
  for (const f of (data ?? []) as Fragmento[]) {
    const seccion = apartadoDelRequisito(f.content, r.titulos);
    if (seccion && seccion.length > (porBases.get(f.document_id)?.seccion.length ?? 0)) porBases.set(f.document_id, { f, seccion });
  }
  if (!porBases.size) return null;
  // El cuadro de puntajes también dice que esas bases lo tienen, aunque el
  // apartado haya quedado partido entre dos fragmentos.
  const enElCuadro = new RegExp(`\\n[ \\t]*(?:[A-Z](?:\\.\\d+)*\\.?[ \\t]*)?(?:${r.titulos.map(escapar).join('|')})[ \\t]*(?:\\([^)]{0,40}\\))?\\s*\\n\\s*\\[[^\\]\\n]{1,14}\\] ?puntos`);
  const lasDelCuadro = ((data ?? []) as Fragmento[]).filter((f) => enElCuadro.test(`\n${f.content}`)).map((f) => f.document_id);

  // La misma redacción se repite entre bases: se lee una vez. Con los
  // corchetes y puntos suspensivos fuera, que cambian sin decir nada.
  const p = llano(pregunta);
  const grupos: Array<{ palabras: Set<string>; ids: string[] }> = [];
  for (const [id, { seccion }] of porBases) {
    const palabras = new Set(llano(seccion).match(/[a-z]{4,}/g) ?? []);
    const igual = grupos.find((g) => {
      const comunes = [...palabras].filter((x) => g.palabras.has(x)).length;
      return comunes / Math.max(1, Math.min(palabras.size, g.palabras.size)) > 0.85;
    });
    if (igual) igual.ids.push(id);
    else grupos.push({ palabras, ids: [id] });
  }
  // Primero lo que se contrata, si lo dicen; luego lo que más bases comparten.
  const objetos = ['bienes', 'servicios', 'consultoria de obra', 'consultoria en general', 'obras', 'vaso de leche', 'mantenimiento vial', 'arquitectonic', 'expertos'].filter((o) => p.includes(o));
  const delObjeto = (id: string) => objetos.some((o) => llano(corto(titulo.get(id)!)).includes(o));
  const textos = grupos
    .sort((a, b) => Number(b.ids.some(delObjeto)) - Number(a.ids.some(delObjeto)) || b.ids.length - a.ids.length)
    .slice(0, TOPE)
    .map((g) => {
      const id = [...g.ids].sort((a, b) => Number(delObjeto(b)) - Number(delObjeto(a)) || porBases.get(b)!.seccion.length - porBases.get(a)!.seccion.length)[0];
      const { f, seccion } = porBases.get(id)!;
      return { id: f.id, document_id: id, content: f.content, titulo: titulo.get(id)!, bases: g.ids.map((x) => corto(titulo.get(x)!)).sort(), seccion };
    });
  return { requisito: r.titulos[0], bases: [...new Set([...porBases.keys(), ...lasDelCuadro])].map((id) => corto(titulo.get(id)!)).sort(), textos };
}

/** Lo que dicen las bases del factor, con el [N] de cada texto. */
export function avisoDelRequisito(t: TextoEnLasBases, fuente: (idDelDocumento: string, idDelFragmento: string) => number[]): string {
  const textos = t.textos
    .map((x) => {
      const n = fuente(x.document_id, x.id).slice(0, 1).map((i) => `[${i}]`).join('');
      return `  - ${n} ${x.bases.join('; ')}:\n«${x.seccion.slice(0, 1800)}»`;
    })
    .join('\n');
  return `\n\nLA PREGUNTA ES POR «${t.requisito}», Y LAS BASES ESTÁNDAR LO REGULAN CON ESE TÍTULO (leído por código en la biblioteca).\nLo traen: ${t.bases.join('; ')}.\n${textos}\nNo digas que no aparece ni que no está regulado. Empieza por lo que dicen las bases —en qué procedimientos se usa, qué se evalúa o exige, cómo se acredita y cómo se puntúa si lo dicen— con su [N], y sigue con lo que resolvieron el Tribunal y el OECE sobre él. Lo que va entre corchetes lo completa cada entidad: no lo presentes como regla. Si no figura en las bases de alguno de los objetos por los que preguntan, dilo.`;
}

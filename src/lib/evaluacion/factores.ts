/**
 * Los factores de evaluación cuya acreditación pide VARIOS documentos: el
 * puntaje de cada sub-factor solo si están todos.
 *
 * POR QUÉ
 *
 * César, 18/10/2026, LP Abreviada N° 005-2026-MDK/OC-2: la Mejora 1 se
 * acredita con una declaración jurada «y adicionalmente» el informe de
 * ensayo de granulometría de un laboratorio acreditado por INACAL. AGUILAR
 * HUAYLLA solo presentó la declaración: «al no haber presentado el informe
 * no cumpliría con la mejora 1, por lo que solo le correspondería [el
 * puntaje] por la mejora 2». El modelo le daba los 20 puntos en unas
 * corridas y 10 en otras.
 *
 * CÓMO
 *
 * El modelo lee de las Bases los sub-factores con su puntaje, sus
 * documentos y las palabras con que se reconocen. El código busca esas
 * palabras en la oferta y le da al modelo solo esas páginas para que diga si
 * cada documento está. El puntaje lo suma el código. Solo se BAJA el
 * puntaje: lo que el modelo no encuentre en esas páginas no puede inventar
 * puntos que la ficha no dio.
 *
 * 14/12/2026, oferta del Vaso de Leche: el factor de componentes nacionales
 * tiene tramos (10 o 5 puntos) y se restaron los dos —15 de un factor de
 * 10—, por una constancia de siembra que sí estaba en la oferta y la propia
 * ficha citaba. Desde entonces los tramos no se suman, y si la ficha cita el
 * documento que esta lectura no encuentra, decide el comité.
 */
import { generateText } from 'ai';
import { chatModel } from '@/lib/ai/gemini';
import { parseJsonLoose } from '@/lib/ai/json-suelto';
import type { FichaRequisito } from './etapas';

const plano = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');

/** El texto del factor en las Bases: desde su título, con su acreditación y su puntaje. */
export function textoDelFactor(textoBases: string, requisito: string): string {
  const titulo = requisito.replace(/^[A-Z]\.\s*/, '').trim();
  const palabras = plano(titulo).split(' ').filter((w) => w.length > 3).slice(0, 4);
  if (palabras.length === 0) return '';
  const rx = new RegExp(palabras.map((w) => w.replace(/[^a-z0-9]/g, '')).join('[^\\n]{0,40}'), 'gi');
  const t = plano(textoBases);
  let elegido = '';
  for (const m of t.matchAll(rx)) {
    const trozo = textoBases.slice(m.index!, m.index! + 3500);
    // El de la metodología (con su acreditación y puntaje), no el del índice.
    if (/acreditaci[óo]n/i.test(trozo) && /puntos/i.test(trozo)) elegido = trozo;
  }
  return elegido;
}

/** Si la acreditación pide más de un documento: «adicionalmente deberá adjuntar…». */
export function pideVariosDocumentos(texto: string): boolean {
  const acreditacion = texto.slice(Math.max(0, texto.search(/acreditaci[óo]n/i)));
  return /adicionalmente|ademas|además|asimismo|conjuntamente|acompa[ñn]ad|deber[áa] adjuntar|junto con/i.test(acreditacion);
}

interface SubFactor {
  nombre: string;
  puntaje: number;
  documentos: Array<{ documento: string; claves: string[] }>;
}

const LEER_FACTOR = `Lees un factor de evaluación de unas Bases de contratación pública del Perú. Lista sus sub-factores (cada mejora, cada práctica que da puntaje por separado; si no tiene sub-factores, uno solo con el factor entero), con el puntaje que otorga cada uno y TODOS los documentos que exige su «Acreditación» para otorgarlo. Para cada documento, 2 a 4 palabras o frases cortas con que se reconoce en una oferta («informe de ensayo», «granulometría», «laboratorio»; «licencia de funcionamiento»).
Devuelve SOLO JSON: {"subfactores": [{"nombre": "", "puntaje": 0, "documentos": [{"documento": "", "claves": [""]}]}]}`;

const VERIFICAR = `Verificas si una oferta trae los documentos que exige un factor de evaluación. Te dan las páginas de la oferta donde aparecen las palabras de cada documento. Para cada documento exigido: "presente" true solo si ese documento está en la oferta (no basta que se lo mencione, se prometa o se comprometa a presentarlo después: una declaración jurada que promete un informe NO es el informe), con su página; false si no está.
Si el documento está pero no reúne una condición que el requisito exige —quién debe emitirlo, de qué año, a qué producto corresponde—, "presente" es true y lo dices en "reparo"; si la reúne, deja "reparo" vacío.
Una constancia de la Gerencia o Dirección Regional de Agricultura de un gobierno regional vale como emitida por el Ministerio de Agricultura o sus dependencias: no es un reparo. Si el postor declara varios insumos nacionales y la constancia de siembra solo cubre algunos, dilo en "reparo" con los que faltan. Un insumo que no se siembra (fosfato tricálcico, vitaminas, minerales, leche) no lleva esa constancia: no lo cuentes como faltante, su origen se acredita con la declaración jurada.
Responde por el NÚMERO de cada documento exigido.
Devuelve SOLO JSON: {"documentos": [{"n": 1, "presente": false, "pagina": "", "cita": "", "reparo": ""}]}`;

/**
 * Los sub-factores que de verdad se sumaron. Si entre todos pasan del máximo
 * son tramos de lo mismo («de 95.01 % a 100 %: 10; de 90.01 % a 95 %: 5») y
 * solo cuenta el que se otorgó.
 */
export function losQueSuman<T extends { puntaje: number }>(subs: T[], otorgado: number, maximo?: number): T[] {
  const suma = subs.reduce((t, x) => t + x.puntaje, 0);
  if (typeof maximo !== 'number' || suma <= maximo) return subs;
  const tramo = subs.find((x) => x.puntaje === otorgado);
  return tramo ? [tramo] : subs.slice(0, 1);
}

const GENERICAS = /^(?:certificad[oa]s?|constancias?|declaracion|jurada|documentos?|copia|simple|informe|emitid[oa]|ministerio|anexo|oferta|postor)$/;
const propias = (t: string) => plano(t).split(/[^a-z0-9]+/).filter((w) => w.length >= 5 && !GENERICAS.test(w));

/** La evidencia de la ficha que corresponde a un documento y cuya cita está, literal, en la oferta. */
export function evidenciaDelDocumento(f: FichaRequisito, documento: string, textoOferta: string): FichaRequisito['evidencia'][number] | null {
  const buscadas = new Set(propias(documento));
  const oferta = plano(textoOferta);
  return (
    (f.evidencia ?? []).find((e) => {
      const cita = plano(e.cita ?? '').replace(/^[^a-z0-9]+/, '').slice(0, 60).trim();
      return propias(e.documento ?? '').some((w) => buscadas.has(w)) && cita.length >= 25 && oferta.includes(cita);
    }) ?? null
  );
}

export async function revisarFactor(ficha: FichaRequisito, textoOferta: string, textoBases: string): Promise<FichaRequisito> {
  if (ficha.verificada || !(typeof ficha.puntaje === 'number' && ficha.puntaje > 0)) return ficha;
  const texto = textoDelFactor(textoBases, ficha.requisito);
  if (!texto || !pideVariosDocumentos(texto)) return ficha;

  const { text } = await generateText({
    model: chatModel,
    system: LEER_FACTOR,
    prompt: `FACTOR: ${ficha.requisito}\n\n${texto}`,
    temperature: 0,
    maxTokens: 1500,
    abortSignal: AbortSignal.timeout(60_000),
  });
  const o = parseJsonLoose(text) as { subfactores?: Array<Record<string, unknown>> } | null;
  const subs: SubFactor[] = (o?.subfactores ?? [])
    .map((x) => ({
      nombre: String(x.nombre ?? '').trim(),
      puntaje: Number(x.puntaje) || 0,
      documentos: (Array.isArray(x.documentos) ? (x.documentos as Array<Record<string, unknown>>) : []).map((d) => ({
        documento: String(d.documento ?? '').trim(),
        claves: (Array.isArray(d.claves) ? d.claves : []).map((c) => String(c).trim()).filter((c) => c.length >= 4),
      })),
    }))
    .filter((x) => x.nombre && x.puntaje > 0 && x.documentos.length > 0);
  // Solo los sub-factores con más de un documento: los de uno solo ya los
  // resuelve bien la lectura general.
  const conVarios = losQueSuman(subs, ficha.puntaje, ficha.puntajeMaximo).filter((x) => x.documentos.length > 1);
  if (conVarios.length === 0) return ficha;

  // Las páginas de la oferta donde aparecen las palabras de cada documento.
  const paginas = textoOferta.split(/(?==== P[áa]gina \d+ ===)/);
  // Las que traen más palabras primero: con las seis primeras de la oferta,
  // la constancia de la página 75 no llegaba a leerse.
  const deLasClaves = (claves: string[]) =>
    paginas
      .map((p) => ({ p, n: claves.filter((c) => plano(p).includes(plano(c))).length }))
      .filter((x) => x.n > 0)
      .sort((a, b) => b.n - a.n)
      .slice(0, 6)
      .map((x) => x.p);
  const deLaCita = (cita?: string) => {
    const c = plano(cita ?? '').slice(0, 60).trim();
    return c.length >= 25 ? paginas.filter((p) => plano(p).includes(c)).slice(0, 1) : [];
  };

  const faltan: string[] = [];
  const vistos: string[] = [];
  const dudas: string[] = [];
  let perdido = 0;
  for (const sub of conVarios) {
    const trozos = [...new Set([...(ficha.evidencia ?? []).flatMap((e) => deLaCita(e.cita)), ...sub.documentos.flatMap((d) => deLasClaves(d.claves))])].slice(0, 10);
    let presentes: Array<Record<string, unknown>> = [];
    if (trozos.length > 0) {
      const { text: t2 } = await generateText({
        model: chatModel,
        system: VERIFICAR,
        prompt: `SUB-FACTOR: ${sub.nombre}\nDOCUMENTOS EXIGIDOS:\n${sub.documentos.map((d, k) => `${k + 1}. ${d.documento}`).join('\n')}\n\nPÁGINAS DE LA OFERTA:\n${trozos.join('\n').slice(0, 60_000)}`,
        temperature: 0,
        maxTokens: 1500,
        abortSignal: AbortSignal.timeout(90_000),
      });
      presentes = ((parseJsonLoose(t2) as { documentos?: Array<Record<string, unknown>> } | null)?.documentos ?? []);
    }
    // Sin respuesta legible no se quita nada: no saber no es «no está».
    if (trozos.length > 0 && presentes.length === 0) continue;
    const estado = (k: number) => presentes.find((p) => Number(p.n) === k + 1);
    const noVistos = sub.documentos.filter((_, k) => estado(k)?.presente !== true);
    // Dos lecturas que se contradicen no quitan puntos: deciden las páginas.
    const citados = noVistos.map((d) => ({ d, e: evidenciaDelDocumento(ficha, d.documento, textoOferta) })).filter((x) => x.e);
    const ausentes = noVistos.filter((d) => !citados.some((x) => x.d === d));
    const reparos = sub.documentos
      .map((d, k) => ({ d, r: estado(k)?.presente === true ? String(estado(k)?.reparo ?? '').trim() : '', pagina: String(estado(k)?.pagina ?? '') }))
      .filter((x) => x.r.length > 8);
    if (ausentes.length === 0 && (citados.length > 0 || reparos.length > 0)) {
      dudas.push(
        ...citados.map(({ d, e }) => `la oferta trae «${e!.documento}»${e!.ubicacion ? ` (${e!.ubicacion})` : ''}, y una segunda lectura no la reconoce como ${d.documento}`),
        ...reparos.map((x) => `${x.d.documento}${x.pagina ? ` (página ${x.pagina})` : ''}: ${x.r}`),
      );
    } else if (ausentes.length > 0) {
      perdido += sub.puntaje;
      faltan.push(`${sub.nombre}: no presenta ${ausentes.map((d) => d.documento).join(' ni ')}`);
    } else {
      vistos.push(`${sub.nombre}: presenta ${sub.documentos.map((d, k) => `${d.documento}${estado(k)?.pagina ? ` (página ${String(estado(k)!.pagina)})` : ''}`).join('; ')}`);
    }
  }
  if (perdido === 0 && dudas.length > 0) {
    return {
      ...ficha,
      puntaje: 0,
      resultado: 'revision_humana',
      subsanable: false,
      verificada: true,
      confianza: 'media',
      hallazgo:
        `Los documentos que exigen las Bases para este factor están en la oferta, pero hay que comprobar si uno reúne lo que piden: ${dudas.join('; ')}. ` +
        `Si lo reúne, corresponden ${ficha.puntaje} puntos; si no, 0, porque un factor de evaluación no se subsana con un documento nuevo. Mientras no se decida, el factor va sin puntaje y el total es provisional. ` +
        `Lo demás que se leyó: ${ficha.hallazgo}`,
    };
  }
  if (perdido === 0) return ficha;
  const puntaje = Math.max(0, (ficha.puntaje ?? 0) - perdido);
  if (puntaje >= (ficha.puntaje ?? 0)) return ficha;
  return {
    ...ficha,
    puntaje,
    resultado: puntaje > 0 ? 'cumple' : 'no_cumple',
    subsanable: false,
    verificada: true,
    confianza: 'alta',
    hallazgo:
      `${faltan.join('. ')}. Las Bases exigen todos esos documentos para otorgar el puntaje de ${faltan.length === 1 ? 'esa mejora' : 'esas mejoras'}, y un factor de evaluación no se subsana: no corresponde el puntaje (${perdido} puntos). ` +
      `${vistos.length ? `${vistos.join('. ')}. ` : ''}${dudas.length ? `Además: ${dudas.join('; ')}. ` : ''}Puntaje del factor: ${puntaje} de ${ficha.puntajeMaximo ?? '—'}.`,
  };
}

/**
 * «Desempeño del proveedor»: hoy no se evalúa ni se asigna puntaje. Solo
 * vale la clasificación trimestral del OECE en la Ficha Única del
 * Proveedor (art. 38 del Reglamento), y la Sexta Disposición
 * Complementaria Transitoria la aplica desde que el OECE comunique que
 * culminó su implementación. César, respuesta a la pregunta 13
 * (11/12/2026): «NO SE PUEDE EVALUAR NI ASIGNAR PUNTAJE HOY». A nadie: el
 * factor queda en cero para todos los postores.
 */
export function sinPuntajePorDesempeno(f: FichaRequisito): FichaRequisito {
  if (!/desempe[ñn]o\s+del\s+proveedor/i.test(f.requisito)) return f;
  return {
    ...f,
    puntaje: 0,
    resultado: 'cumple',
    naturalezaDefecto: 'ninguno',
    subsanable: undefined,
    confianza: 'alta',
    verificada: true,
    hallazgo:
      'No se asigna puntaje a ningún postor en este factor: el puntaje por desempeño se otorga solo con la clasificación trimestral que el OECE determina en la Ficha Única del Proveedor (art. 38 del Reglamento), y la Sexta Disposición Complementaria Transitoria lo aplica desde que el OECE comunique la culminación de su implementación. Las Bases no debieron incluirlo.',
  };
}

/** «No presentó», «ninguno», «no obra en la oferta»: el documento no está. */
const NO_ESTA = /^\W*(?:ningun[oa]?\b|sin (?:documento|certificad|acreditaci)|no\s+(?:se\s+)?(?:present|adjunt|acompan|obra|consta|aport|inclu|ubic|encontr)|omiti)/;
/** Lo mismo en el análisis. «No presenta firma» o «fecha» es un defecto de un documento que sí está. */
const OMITIO =
  /(?:omiti\w*|omision\s+de)\s+(?:fisicamente\s+)?(?:adjuntar|presentar|incluir|acompanar|incorporar)|no\s+(?:se\s+)?(?:present|adjunt|acompan|aport|inclu)\w*\s+(?:fisicamente\s+)?(?:(?:el|la|los|las|una?|ningun[oa]?|dich[oa]|su|copia(?:\s+simple)?(?:\s+del?)?(?:\s+la)?)\s+)*(?:certificad|certificacion|constancia|documento|titulo|diploma|copia|declaracion|iso\b)/;

/**
 * El documento que acredita un factor y que no está en la oferta no se
 * subsana: «no procede otorgarle plazo para incorporar un documento nuevo
 * post-apertura, pues ello vulneraría el Principio de Igualdad de Trato y el
 * carácter preclusivo de la presentación de ofertas» (César, 11/12/2026,
 * pregunta 16). Su guía de agosto decía lo contrario. El defecto formal de un
 * documento que sí obra en la oferta se sigue subsanando.
 */
export function sinSubsanarLoOmitido(f: FichaRequisito): FichaRequisito {
  if (f.resultado !== 'subsanable') return f;
  const plano = (t?: string) => (t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!NO_ESTA.test(plano(f.documentoPresentado)) && !OMITIO.test(plano(f.hallazgo))) return f;
  const puntaje = f.puntaje ?? 0;
  return {
    ...f,
    puntaje,
    resultado: puntaje > 0 ? 'cumple' : 'no_cumple',
    naturalezaDefecto: 'sustancial',
    subsanable: false,
    verificada: true,
    // La conclusión anterior pedía subsanar: no puede quedar junto a esta.
    hallazgo:
      `El postor no adjuntó en su oferta el documento que acredita ${puntaje > 0 ? 'todo el puntaje de este factor' : 'este factor'}. La omisión no se subsana, aunque el documento ya existiera: la subsanación del artículo 78 del Reglamento corrige defectos formales de lo que ya obra en la oferta, y dar plazo para incorporar un documento nuevo que otorga puntaje vulnera la igualdad de trato y el carácter preclusivo de la presentación de ofertas. ` +
      `Puntaje del factor: ${puntaje} de ${f.puntajeMaximo ?? '—'}.`,
  };
}

/**
 * La entrevista no está en la oferta: la rinde el postor ante el órgano
 * evaluador, que pone la nota con la escala de las Bases (art. 134 del
 * Reglamento; documento 22 de César, 12/2026). El modelo, que solo ve la
 * oferta, le ponía 0 o un puntaje inventado. Queda sin puntuar y para el
 * comité, diciendo que el total está incompleto.
 */
export function entrevistaParaElComite(f: FichaRequisito): FichaRequisito {
  if (!/entrevista/i.test(f.requisito)) return f;
  return {
    ...f,
    puntaje: 0,
    resultado: 'revision_humana',
    naturalezaDefecto: 'ninguno',
    subsanable: undefined,
    confianza: 'alta',
    verificada: true,
    documentoPresentado: 'No corresponde: se acredita con la actuación del postor en la entrevista.',
    evidencia: [],
    hallazgo: `El puntaje de la entrevista lo asigna el órgano evaluador con la escala de las Bases, según lo que el postor demuestre en la sesión; no puede obtenerse de la oferta. Falta sumar ${f.puntajeMaximo ? `hasta ${f.puntajeMaximo} puntos` : 'ese puntaje'}: el puntaje técnico y el orden de prelación son provisionales hasta entonces. Si el postor no asistió pese a una citación regular, aplica la consecuencia que fijen las Bases.`,
  };
}

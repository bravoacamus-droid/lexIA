/**
 * Qué bonificaciones solicita cada postor y con qué las acredita.
 *
 * POR QUÉ
 *
 * César, «PROCEDIMIENTOS DE EVALUACIÓN» (17/10/2026), paso 7: bonificación
 * MYPE del 5 % en la modalidad abreviada (art. 75.5 del Reglamento) y del
 * 10 % por domicilio en la provincia o colindante (art. 75.6). En la LP
 * Abreviada N° 005-2026-MDK/OC-2 los tres postores presentaron el Anexo N°
 * 16 «Solicitud de bonificación del cinco por ciento» y el evaluador no lo
 * miraba: el acta tenía la columna «Puntaje total + bonificación» y ponía
 * el total sin bonificar.
 *
 * Se busca la solicitud LLENADA («solicito la asignación de la bonificación
 * del cinco por ciento»), no el título del anexo, que también aparece en el
 * índice de la oferta. Las bases piden verificar la condición MYPE en el
 * portal del REMYPE; la oferta a veces trae la constancia y a veces no: se
 * anota para el comité.
 */
import { generateText } from 'ai';
import { fastModel } from '@/lib/ai/gemini';
import { parseJsonLoose } from '@/lib/ai/json-suelto';
import type { SolicitudesDeBonificacion } from './etapas';
import { constanciaDe, domiciliosDelRnp } from './limites-y-bonificaciones';

const plano = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');

const PIDE_MYPE = /solicit\w*\s+(?:la\s+)?(?:asignacion\s+de\s+la\s+)?bonificacion\s+del?\s+(?:cinco\s+por\s+ciento|5\s*%)/;
const PIDE_PROVINCIA = /solicit\w*\s+(?:la\s+)?(?:asignacion\s+de\s+la\s+)?bonificacion\s+del?\s+(?:diez\s+por\s+ciento|10\s*%)/;
// No «condición de micro y pequeña empresa»: la dice la propia solicitud.
const REMYPE = /remype|registro nacional de la micro y pequena empresa|acreditad\w+ (?:en el registro|como micro)/;

export async function solicitudesDeBonificacion(
  textoOferta: string,
  textoBases: string,
  /** Los integrantes, si es consorcio: la colindancia se mira para cada uno. */
  integrantes: string[] = [],
): Promise<SolicitudesDeBonificacion> {
  const t = plano(textoOferta);
  const s: SolicitudesDeBonificacion = {
    mype: PIDE_MYPE.test(t),
    remype: REMYPE.test(t),
    provincia: PIDE_PROVINCIA.test(t),
  };
  if (s.provincia) {
    const lugar = await provincias(textoOferta, textoBases, integrantes).catch(() => null);
    if (lugar) Object.assign(s, lugar);
  }
  return s;
}

/** Trozos de texto alrededor de lo buscado. */
function trozos(texto: string, rx: RegExp, ancho: number, maximo: number): string {
  const out: string[] = [];
  for (const m of texto.matchAll(new RegExp(rx.source, 'gi'))) {
    out.push(texto.slice(Math.max(0, m.index! - ancho), m.index! + ancho));
    if (out.length >= maximo) break;
  }
  return out.join('\n[…]\n');
}

/**
 * La provincia del domicilio de cada sujeto y la de ejecución (Bases).
 * Solo se pregunta si pidió el 10 %. La colindancia no la decide el
 * sistema: si son distintas, va al comité.
 *
 * Doc 22 de César (10/12/2026): vale el domicilio de la constancia del
 * RNP; la ficha RUC, el DNI o la declaración jurada no lo sustituyen. En
 * consorcio, el de cada integrante: «si uno se encuentra fuera de la
 * provincia de prestación y de sus colindantes, no otorgues la
 * bonificación» (Res. N° 01163-2026-TCP-S3).
 */
async function provincias(textoOferta: string, textoBases: string, integrantes: string[]) {
  const sujetos = integrantes.length ? `El postor es un CONSORCIO de: ${integrantes.join('; ')}. Da un domicilio por cada integrante, en ese orden.` : 'El postor es uno solo: da un domicilio.';
  const { text } = await generateText({
    model: fastModel,
    system:
      'Lees fragmentos de una oferta y de las bases de un procedimiento de selección del Perú. Devuelve SOLO JSON: {"domicilios": [{"nombre": "", "provincia": "", "fuente": "rnp" | "otro"}], "provinciaEjecucion": ""}. "provincia" es la PROVINCIA del domicilio de ese sujeto. "fuente" es "rnp" solo si sale de su constancia de inscripción en el Registro Nacional de Proveedores (RNP); "otro" si sale de la declaración jurada de datos, la ficha RUC, el DNI u otro documento. "provinciaEjecucion" es la provincia donde se presta el servicio o se ejecuta la obra según las bases; vacía si son varias o no consta. Solo el nombre de la provincia; vacío si no consta.',
    prompt: `${sujetos}\n\nOFERTA:\n${trozos(textoOferta, /domicilio|constancia de inscripci|RNP/, 600, integrantes.length ? 12 : 6).slice(0, 18_000)}\n\nBASES:\n${trozos(textoBases, /lugar de (?:ejecuci|prestaci|entrega)|provincia de|distrito de/, 500, 6).slice(0, 10_000)}`,
    temperature: 0,
    maxTokens: 400,
    abortSignal: AbortSignal.timeout(45_000),
  });
  const o = parseJsonLoose(text) as { domicilios?: Array<{ nombre?: string; provincia?: string; fuente?: string }>; provinciaEjecucion?: string } | null;
  const limpio = (v?: string) => (v ? v.replace(/^provincia\s+(?:constitucional\s+)?de(?:l)?\s+/i, '').trim() || undefined : undefined);
  const leidos = (Array.isArray(o?.domicilios) ? o!.domicilios : []).map((d, i) => ({
    nombre: String(d?.nombre ?? '').trim() || integrantes[i] || 'Postor',
    provincia: limpio(d?.provincia),
    deRnp: d?.fuente === 'rnp',
  }));
  // La constancia del RNP, leída por código, manda sobre lo que lea el
  // modelo (`domiciliosDelRnp`). Sin consorcio, si hay una sola, es la
  // del postor.
  const constancias = domiciliosDelRnp(textoOferta);
  const sujetosDeLaOferta = integrantes.length ? integrantes : [leidos[0]?.nombre ?? 'Postor'];
  const domicilios = sujetosDeLaOferta.map((nombre, i) => {
    const c = constanciaDe(nombre, constancias) ?? (!integrantes.length && constancias.length === 1 ? constancias[0] : undefined);
    return c ? { nombre, provincia: c.provincia, deRnp: true } : (leidos[i] ?? { nombre, provincia: undefined, deRnp: false });
  });
  return { provinciaDomicilio: domicilios[0]?.provincia, provinciaEjecucion: limpio(o?.provinciaEjecucion), domicilios };
}

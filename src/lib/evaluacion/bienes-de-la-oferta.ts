/**
 * ¿El Anexo N° 6 trae todos los bienes del requerimiento?
 *
 * POR QUÉ (14/12/2026)
 *
 * En el caso de medicamentos que mandó César, el requerimiento tiene 35
 * productos y el anexo del precio de un postor lista 34: falta la
 * prednisolona oftálmica (40 unidades) y las filas suman S/ 1 400.00 menos
 * que el total. La oferta salió «Cumple» porque nadie comparó las listas.
 *
 * César (14/12/2026, respuesta 8): la oferta no se admite. Omitir un bien
 * «afecta el contenido esencial de la propuesta, lo cual es insubsanable»,
 * y rectificar la suma no la salva.
 *
 * César (14/12/2026) pidió citar resoluciones de la biblioteca que traten de
 * esto. Las dos que hay, leídas ese día:
 *   · 8242-2026-TCP-S2: confirmó el rechazo de una oferta cuya estructura de
 *     costos omitía una de las prestaciones requeridas (oferta muy por debajo
 *     de la cuantía, art. 132 del Reglamento). Apoya la regla, no es el mismo
 *     caso, y así se dice.
 *   · 6965-2025-TCP-S2: el límite. La fila estaba, con cantidad y precio, y
 *     solo faltaba la descripción: error material, la oferta se admite.
 *
 * El modelo solo copia la lista del requerimiento y compara el código. Solo
 * se aplica esa regla cuando las dos listas cuadran salvo por lo que falta
 * (`omisionComprobada`): los nombres comerciales y las denominaciones
 * cambian de un documento a otro, y si queda alguna duda lo ve el comité.
 */
import { generateText } from 'ai';
import { fastModel } from '@/lib/ai/gemini';
import { parseJsonLoose } from '@/lib/ai/json-suelto';
import { sonDistintas, type UnidadDistinta } from './hallazgos-de-la-oferta';

export interface Bien {
  nombre: string;
  cantidad: number | null;
  /** La unidad de medida, como la escribe el documento. */
  unidad?: string;
}

const normal = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** La palabra que nombra el bien: «YODO POVIDONA (ESPUMA)» → povidona. */
const cabeza = (nombre: string) => normal(nombre).match(/[a-z]{5,}/g)?.find((w) => !GENERICAS.has(w)) ?? '';
const GENERICAS = new Set(['solucion', 'suspension', 'crema', 'jarabe', 'unguento', 'unidad', 'adquisicion', 'compra', 'suministro', 'acido', 'juego', 'tipo', 'marca']);

/** Las páginas de las Bases donde está la lista: las que nombran varios de los bienes ofertados. */
export function paginasDeLaLista(textoBases: string, ofertados: Bien[]): string {
  const cabezas = [...new Set(ofertados.map((b) => cabeza(b.nombre)).filter(Boolean))];
  const trozos = textoBases.split(/(?==== P[áa]gina \d+ ===)/);
  const cuantas = trozos.map((t) => {
    const n = normal(t);
    return cabezas.filter((c) => n.includes(c)).length;
  });
  const minimo = Math.min(3, cabezas.length);
  const sirven = trozos.map((_, i) => cuantas[i] >= minimo);
  return trozos.filter((_, i) => sirven[i]).join('\n').slice(0, 40_000);
}

/**
 * Lo que el requerimiento pide y el anexo no trae. Un nombre que no está
 * puede ser el mismo bien con otro nombre («MUPIROCINA» y «MUPIROTRIM»): si
 * queda una fila sin pareja con la misma cantidad, se toma por ese.
 * Vacío también cuando las dos listas no se parecen: no son comparables.
 */
export function bienesSinOfertar(pedidos: Bien[], ofertados: Bien[], textoAnexo: string): { faltan: Bien[]; conOtraCantidad: Array<Bien & { ofertada: number }> } {
  const nada = { faltan: [], conOtraCantidad: [] };
  const anexo = normal(textoAnexo);
  const conNombre = pedidos.filter((b) => cabeza(b.nombre));
  if (conNombre.length < 3 || ofertados.length < 3) return nada;
  const pedidas = new Set(conNombre.map((b) => cabeza(b.nombre)));
  // Filas cuyo nombre no es el de ningún bien pedido.
  const sueltas = ofertados.filter((o) => ![...pedidas].some((c) => normal(o.nombre).includes(c)));
  const faltan: Bien[] = [];
  for (const b of conNombre) {
    if (anexo.includes(cabeza(b.nombre))) continue;
    const k = sueltas.findIndex((o) => o.cantidad !== null && o.cantidad === b.cantidad);
    if (k >= 0) sueltas.splice(k, 1);
    else faltan.push(b);
  }
  if (faltan.length > conNombre.length * 0.3) return nada;
  const solo = (lista: Bien[], c: string) => lista.filter((x) => normal(x.nombre).includes(c));
  const conOtraCantidad = conNombre.flatMap((b) => {
    const c = cabeza(b.nombre);
    const suyas = solo(ofertados, c);
    if (solo(conNombre, c).length !== 1 || suyas.length !== 1) return [];
    const ofertada = suyas[0].cantidad;
    return b.cantidad !== null && ofertada !== null && ofertada !== b.cantidad ? [{ ...b, ofertada }] : [];
  });
  return { faltan, conOtraCantidad };
}

/**
 * La convocatoria es por ítems: el postor puede ofertar solo algunos. Las
 * notas de las bases estándar («En caso de procedimientos según relación de
 * ítems…») están en todas y no cuentan.
 */
export function esPorItems(textoBases: string): boolean {
  const t = textoBases.replace(/\s+/g, ' ');
  if (/[íi]tem\s*(?:paquete\s*)?N[°º.]*\s*0?[2-9]\b/i.test(t)) return true;
  return [...t.matchAll(/(?:por|seg[úu]n)\s+(?:relaci[óo]n\s+de\s+)?[íi]tems/gi)].some(
    (m) => !/en caso de|derivados|procedimientos? de selecci[óo]n|cuando/i.test(t.slice(Math.max(0, m.index! - 90), m.index!)),
  );
}

/** Las dos listas cuadran salvo por lo que falta: no es otro nombre ni una fila mal leída. */
export function omisionComprobada(pedidos: Bien[], ofertados: Bien[], r: ReturnType<typeof bienesSinOfertar>, textoBases: string): boolean {
  return (
    r.faltan.length > 0 &&
    r.conOtraCantidad.length === 0 &&
    pedidos.every((b) => b.cantidad !== null && cabeza(b.nombre)) &&
    pedidos.length - ofertados.length === r.faltan.length &&
    !esPorItems(textoBases)
  );
}

/**
 * Los bienes que el anexo ofrece en otra unidad (César, doc 32, 28/12/2026).
 * Solo si el nombre está una vez en cada lista: con dos presentaciones del
 * mismo producto no se sabe cuál es cuál.
 */
export function conOtraUnidad(pedidos: Bien[], ofertados: Bien[]): UnidadDistinta[] {
  return pedidos.flatMap((b) => {
    const c = cabeza(b.nombre);
    if (!c || !b.unidad) return [];
    const suyas = ofertados.filter((o) => normal(o.nombre).includes(c));
    if (suyas.length !== 1 || pedidos.filter((x) => normal(x.nombre).includes(c)).length !== 1) return [];
    return sonDistintas(b.unidad, suyas[0].unidad) ? [{ bien: b.nombre, pedida: b.unidad, ofertada: suyas[0].unidad! }] : [];
  });
}

const LEER_LISTA = `Lees el requerimiento de una contratación de bienes del Estado peruano. Copia la lista de bienes que se contratan, uno por elemento, en el orden del documento, con su cantidad total requerida y su unidad de medida.
· Copia el nombre tal como está escrito, sin corregirlo ni resumirlo.
· Si una fila está partida entre dos líneas o dos páginas, es un solo bien.
· No incluyas bienes de ejemplos, formatos vacíos ni accesorios que no tengan cantidad propia.
Devuelve SOLO JSON: {"bienes": [{"nombre": "", "cantidad": 0, "unidad": ""}]}. Si no hay una lista de bienes, {"bienes": []}.`;

export async function leerListaDeBienes(textoBases: string, ofertados: Bien[]): Promise<Bien[]> {
  const paginas = paginasDeLaLista(textoBases, ofertados);
  if (!paginas) return [];
  const { text } = await generateText({
    model: fastModel,
    system: LEER_LISTA,
    prompt: paginas,
    temperature: 0,
    maxTokens: 8000,
    abortSignal: AbortSignal.timeout(60_000),
  });
  const o = parseJsonLoose(text) as Record<string, unknown> | null;
  const enBases = normal(paginas);
  return (Array.isArray(o?.bienes) ? (o!.bienes as Array<Record<string, unknown>>) : [])
    .map((b) => {
      const n = Number(String(b.cantidad ?? '').replace(/[,\s]/g, ''));
      return { nombre: String(b.nombre ?? '').replace(/\s+/g, ' ').trim(), cantidad: Number.isFinite(n) && n > 0 ? n : null, unidad: String(b.unidad ?? '').trim() || undefined };
    })
    // Un bien que las Bases no nombran no puede faltar en la oferta.
    .filter((b) => b.nombre && enBases.includes(cabeza(b.nombre)));
}

/** Lo que se le dice al comité; null si la lista está completa. */
export function avisoDeBienes(r: ReturnType<typeof bienesSinOfertar>, pagina?: number, comprobada = false): string | null {
  if (!r.faltan.length && !r.conOtraCantidad.length) return null;
  const cantidad = (n: number) => n.toLocaleString('es-PE');
  const partes = [
    r.faltan.length
      ? `no aparece${r.faltan.length === 1 ? '' : 'n'} ${r.faltan.map((b) => `«${b.nombre}»${b.cantidad !== null ? ` (cantidad requerida: ${cantidad(b.cantidad)})` : ''}`).join('; ')}`
      : '',
    r.conOtraCantidad.length ? `cambia la cantidad de ${r.conOtraCantidad.map((b) => `«${b.nombre}» (se piden ${cantidad(b.cantidad!)} y ofrece ${cantidad(b.ofertada)})`).join('; ')}` : '',
  ].filter(Boolean);
  if (comprobada) {
    return `En la lista de bienes del Anexo N° 6${pagina ? ` (página ${pagina})` : ''} ${partes.join(', y ')}; los demás bienes del requerimiento sí están. La oferta no comprende todo lo requerido: incumple las especificaciones técnicas en su contenido esencial, que no se puede subsanar (artículo 78 del Reglamento). La oferta no se admite. En un caso cercano, la Resolución N° 8242-2026-TCP-S2 confirmó el rechazo de una oferta que omitía una de las prestaciones requeridas. Sería distinto si la fila estuviera y solo le faltara la descripción (Resolución N° 6965-2025-TCP-S2).`;
  }
  return `En la lista de bienes del Anexo N° 6${pagina ? ` (página ${pagina})` : ''} ${partes.join(', y ')}. El comité lo coteja con el requerimiento: si la convocatoria no es por ítems, una oferta que no comprende todo lo requerido no cumple con él.`;
}

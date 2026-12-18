/**
 * La condición de pequeña empresa integrada por personas con discapacidad,
 * que decide un empate (art. 81 del Reglamento), con lo que debe presentar
 * el postor para acreditarla (César, doc 26, 18/12/2026; Resolución N°
 * 10183-2026-TCP-S4 y Opinión N° 216-2019/DTN):
 *   · la constancia de la Autoridad Administrativa de Trabajo que la
 *     acredita como empresa promocional de personas con discapacidad;
 *   · la copia de la planilla de pago del mes anterior a la fecha de
 *     postulación;
 *   · el Registro Nacional de la Micro y Pequeña Empresa (REMYPE).
 *
 * Hasta ahora quien evalúa elegía el criterio en el desempate sin que nada
 * le dijera si el postor lo había acreditado. Lo busca el código en el
 * texto de la oferta; que la planilla sea la del mes anterior lo comprueba
 * el comité, porque depende de la fecha de presentación.
 */

export interface CondicionDeDiscapacidad {
  /** La oferta dice tener la condición. */
  invoca: boolean;
  /** Páginas donde está cada documento; vacío si no se encontró. */
  constancia: string[];
  planilla: string[];
  remype: string[];
  /** Están los tres. */
  completa: boolean;
  /** Para la pantalla y el acta, en una oración. */
  texto: string;
}

const plano = (t: string) =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');

const INVOCA = /empresa promocional (?:de|para) (?:las )?personas con discapacidad|integrada por personas con discapacidad|(?:mype|empresa) (?:\w+ ){0,3}con discapacidad/;
const CONSTANCIA = /(?:autoridad administrativa de trabajo|direccion regional de trabajo|ministerio de trabajo|gerencia regional de trabajo)/;
const PROMOCIONAL = /empresa promocional|personas con discapacidad/;
const PLANILLA = /planilla (?:electronica|de pagos?|de remuneraciones|de trabajadores)|\bplame\b|\bt-registro\b|\bpdt 601\b/;
const REMYPE = /\bremype\b|registro nacional de (?:la )?micro y pequena empresa/;

function paginas(texto: string): Array<{ numero: string; t: string }> {
  const partes = texto.split(/(?==== P[áa]gina \d+ ===)/);
  return partes.map((p, i) => ({ numero: p.match(/=== P[áa]gina (\d+) ===/)?.[1] ?? String(i + 1), t: plano(p) }));
}

const DOCUMENTOS = [
  ['constancia', 'la constancia de la Autoridad Administrativa de Trabajo como empresa promocional de personas con discapacidad'],
  ['planilla', 'la copia de la planilla de pago del mes anterior a la postulación'],
  ['remype', 'el registro en el REMYPE'],
] as const;

const folios = (l: string[]) => (l.length === 1 ? `pág. ${l[0]}` : `págs. ${l.slice(0, 4).join(', ')}`);

export function condicionDeDiscapacidad(textoOferta: string): CondicionDeDiscapacidad {
  const hojas = paginas(textoOferta);
  const donde = (si: (t: string) => boolean) => hojas.filter((h) => si(h.t)).map((h) => h.numero);
  const constancia = donde((t) => CONSTANCIA.test(t) && PROMOCIONAL.test(t) && /constancia|certificado|resolucion|registro/.test(t));
  const planilla = donde((t) => PLANILLA.test(t));
  const remype = donde((t) => REMYPE.test(t));
  const invoca = constancia.length > 0 || hojas.some((h) => INVOCA.test(h.t));
  const hallados = { constancia, planilla, remype };
  const faltan = DOCUMENTOS.filter(([k]) => hallados[k].length === 0).map(([, nombre]) => nombre);
  const completa = invoca && faltan.length === 0;
  const fuente = '(Resolución N° 10183-2026-TCP-S4 y Opinión N° 216-2019/DTN)';
  const texto = !invoca
    ? 'La oferta no invoca la condición de pequeña empresa integrada por personas con discapacidad.'
    : completa
      ? `Presenta la constancia de empresa promocional (${folios(constancia)}), la planilla (${folios(planilla)}) y el REMYPE (${folios(remype)}). El comité comprueba que la planilla sea la del mes anterior a la postulación ${fuente}.`
      : `Invoca la condición, pero no se encontró ${faltan.join(', ni ')}: sin los tres documentos no la acredita ${fuente}.`;
  return { invoca, ...hallados, completa, texto };
}

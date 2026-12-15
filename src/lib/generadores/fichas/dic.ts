/** Propone el rubro del DIC por el nombre del bien. Es una pista, no decide. */
import { RUBROS_DIC, type RubroDic } from './rubros-dic';

// El orden importa: lo específico antes que lo general («alimento para
// animales» no es alimento; «guante quirúrgico» no es vestimenta).
const PISTAS: Array<[number, RegExp]> = [
  [10, /semilla|fertilizante|\burea\b|abono|alimento (?:balanceado|para (?:animal|ganado|perro|canino))|planton|veterinari/],
  [12, /medicament|tableta|vacuna|ampolla|paracetamol|amoxicilina|ibuprofeno|jarabe|capsula|farmaceutic|anticonceptiv|suero/],
  [8, /jeringa|\bgasa\b|mascarilla|cateter|sutura|termometro|quirurgic|\bmedic[oa]s?\b|hospital|venda|guantes? de (?:examen|latex|nitrilo)/],
  [3, /gasolina|diesel|petroleo|combustible|lubricante|aceite (?:de|para) motor|gasohol|\bglp\b|anticorrosiv|\bgrasa\b/],
  [16, /detergente|lejia|escoba|papel higienico|papel toalla|trapeador|desinfectante|bolsas? (?:de|para) basura|(?:insumos|materiales|productos|utiles) (?:de|para) limpieza/],
  [2, /leche|\baceite\b|arroz|azucar|fideo|conserva|alimento|hojuela|quinua|avena|harina|menestra|frejol|lenteja|pollo|carne|huevo|agua de mesa|bebida|galleta|\bsal\b|\batun\b|vivere/],
  [4, /cemento|fierro|ladrillo|concreto|tuberia|agregado|arena|piedra|acero|madera|triplay|alambre|calamina|\bteja|asfalto|geomembrana/],
  [17, /cable|luminaria|\bfoco|fluorescente|\bled\b|interruptor|tomacorriente|conductor electrico/],
  [9, /generador|grupo electrogeno|transformador|panel(?:es)? solar/],
  [6, /aire acondicionado|ventilador|extractor|electrobomba|bomba de agua/],
  [7, /frazada|sabana|colchon|toalla|electrodomestic|refrigeradora|televisor|cocina a gas|almohada/],
  [13, /uniforme|calzado|zapat|\bbotas?\b|borcegui|camisa|pantalon|chaleco|casaca|\bpolos?\b|jabon|champu|vestimenta|mochila|maletin/],
  [14, /\bcloro\b|hipoclorito|sulfato|oxigeno|\bgases?\b|reactivo|quimico|\bacido\b/],
  [15, /\bseguros?\b|\bsoat\b|poliza|financier/],
  [11, /\btela\b|algodon|\blana\b|cuero/],
  [5, /\bperno|tornillo|soldadura|rodamiento|plancha de/],
];

export function rubroProbable(nombre: string): RubroDic | null {
  const s = nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const n = PISTAS.find(([, re]) => re.test(s))?.[0];
  return RUBROS_DIC.find((r) => r.numero === n) ?? null;
}

// Lo que sigue lo usan los controles, que también corren en el navegador:
// por eso vive aquí y no en `dic-texto.ts`, que carga el texto de los 16 rubros.

/** De qué parte del DIC es un pasaje ya elegido (va en su id: `dic-<rubro>-<parte>-<página>`). */
export const parteDeCandidata = (id: string): 'requisitos' | 'calidad' | 'otros' | null =>
  (/^dic-\d+-(requisitos|calidad|otros)-\d+$/.exec(id)?.[1] as 'requisitos' | 'calidad' | 'otros' | undefined) ?? null;

/**
 * Si el pasaje dice que el bien no necesita documentos para venderse. En el
 * PDF la frase sale a veces partida por otra fila del cuadro («no requiere /
 * 12. Tubo estructural… / documentación específica»): se admite ese corte.
 */
export const sinRequisitoEspecifico = (texto: string) => /no\s+requiere\b.{0,140}?documentaci[oó]n\s+espec[ií]fica/i.test(texto.replace(/\s+/g, ' '));

/**
 * Dónde aparece un bien en el documento de información complementaria (DIC).
 * Solo servidor: el texto de los 16 rubros pesa más de medio mega.
 *
 * POR QUÉ ASÍ (propuesta v4 de César, 14/12/2026, sprint 3)
 *
 * El DIC tiene, por rubro, los requisitos del proveedor (habilitación o
 * calificación), cómo se comprueba la calidad del bien y otras condiciones.
 * Los cuadros cambian de un rubro a otro: en unos la celda del requisito va
 * arriba de su grupo de bienes y en otros al medio, así que leer «este
 * requisito es de esta fila» por código saldría mal justo cuando importa.
 * Se hace lo que pide el LEEME de César: candidatos textuales sin efecto
 * jurídico. Se muestra el pasaje donde aparece el bien, con su página y su
 * versión, y la persona confirma cuál es el de su bien. El rubro sale de
 * dónde aparece el bien, no de adivinarlo por el nombre.
 *
 * El texto lo genera `scripts/generar-dic-texto.ts` desde los PDF.
 */
import { palabrasClave } from './homologacion';
import { RUBROS_DIC } from './rubros-dic';
import { TEXTO_DIC, type ParteDic } from './dic-texto.generado';
import type { Candidata } from './tipos';

export const NOMBRE_DE_PARTE: Record<ParteDic, string> = {
  requisitos: 'Requisitos del proveedor',
  calidad: 'Calidad del bien',
  otros: 'Otras condiciones',
};

export interface PasajeDic {
  rubro: number;
  parte: ParteDic;
  pagina: number;
  /** El pasaje, línea por línea, tal como está en el PDF. */
  texto: string;
  /** Cuánto del nombre del bien está en el pasaje, de 0 a 1. */
  cubre: number;
}

/** Las líneas de cada rubro ya en palabras clave, una sola vez por proceso. */
let indice: Array<{ rubro: number; lineas: Array<{ pagina: number; parte: ParteDic; texto: string; claves: Set<string> }> }> | null = null;
let peso: Map<string, number> | null = null;

function preparar() {
  if (indice && peso) return { indice, peso };
  indice = TEXTO_DIC.map((t) => ({
    rubro: t.numero,
    lineas: t.lineas.map(([pagina, parte, texto]) => ({ pagina, parte, texto, claves: new Set(palabrasClave(texto)) })),
  }));
  // Cada palabra pesa según lo rara que es en el DIC: «copia» o «simple»
  // salen en todas las páginas y «hipoclorito» en una.
  const cuantas = new Map<string, number>();
  let total = 0;
  for (const r of indice) for (const l of r.lineas) {
    total++;
    for (const c of l.claves) cuantas.set(c, (cuantas.get(c) ?? 0) + 1);
  }
  peso = new Map([...cuantas].map(([c, n]) => [c, Math.log((total + 1) / (n + 1)) + 0.2]));
  return { indice, peso };
}

/** Las denominaciones partidas en dos líneas se leen juntas: se mira la línea con sus vecinas. */
const VENTANA = 1;
/** Lo que se enseña alrededor de la línea hallada. */
const ANTES = 2;
const DESPUES = 4;

/**
 * Los pasajes donde aparece el bien, el mejor de cada parte en los rubros
 * donde aparece con más fuerza. Vacío si no está en ninguno.
 */
export function buscarEnDic(nombre: string, max = 3): PasajeDic[] {
  const buscadas = palabrasClave(nombre);
  if (buscadas.length === 0) return [];
  const { indice, peso } = preparar();
  const pesoDe = (c: string) => peso.get(c) ?? Math.log(1e5);
  const total = buscadas.reduce((s, c) => s + pesoDe(c), 0);

  const hallados: PasajeDic[] = [];
  for (const r of indice) {
    const mejorPorParte = new Map<ParteDic, PasajeDic>();
    r.lineas.forEach((l, i) => {
      if (!buscadas.some((c) => l.claves.has(c))) return;
      const cerca = r.lineas.slice(Math.max(0, i - VENTANA), i + VENTANA + 1).filter((x) => x.parte === l.parte && x.pagina === l.pagina);
      const halladas = buscadas.filter((c) => cerca.some((x) => x.claves.has(c)));
      const cubre = halladas.reduce((s, c) => s + pesoDe(c), 0) / total;
      if (cubre < 0.6) return;
      const previo = mejorPorParte.get(l.parte);
      if (previo && previo.cubre >= cubre) return;
      const texto = r.lineas
        .slice(Math.max(0, i - ANTES), i + DESPUES + 1)
        .filter((x) => x.parte === l.parte && x.pagina === l.pagina)
        .map((x) => x.texto)
        .join('\n');
      mejorPorParte.set(l.parte, { rubro: r.rubro, parte: l.parte, pagina: l.pagina, texto, cubre });
    });
    hallados.push(...mejorPorParte.values());
  }
  if (hallados.length === 0) return [];
  // Los rubros donde mejor aparece; dentro de cada uno, requisitos primero.
  const fuerza = new Map<number, number>();
  for (const h of hallados) fuerza.set(h.rubro, Math.max(fuerza.get(h.rubro) ?? 0, h.cubre));
  const orden: ParteDic[] = ['requisitos', 'calidad', 'otros'];
  const mejores = [...fuerza].sort((a, b) => b[1] - a[1]);
  const tope = mejores[0][1];
  const rubros = mejores.filter(([, f]) => f >= tope - 0.05).slice(0, 2).map(([n]) => n);
  return hallados
    .filter((h) => rubros.includes(h.rubro))
    .sort((a, b) => rubros.indexOf(a.rubro) - rubros.indexOf(b.rubro) || orden.indexOf(a.parte) - orden.indexOf(b.parte))
    .slice(0, max);
}

/** El pasaje como candidata de la pantalla de verificación. */
export function pasajeACandidata(p: PasajeDic): Candidata {
  const r = RUBROS_DIC.find((x) => x.numero === p.rubro)!;
  const texto = p.texto.replace(/ {3,}/g, ' · ');
  return {
    id: `dic-${p.rubro}-${p.parte}-${p.pagina}`,
    nombre: `${r.rubro}: ${NOMBRE_DE_PARTE[p.parte].toLowerCase()}, página ${p.pagina}`,
    detalle: texto.length > 880 ? `${texto.slice(0, 879).replace(/\s+\S*$/, '')}…` : texto,
    version: r.version ? String(r.version) : undefined,
    resolucion: r.resolucion,
    url: `${r.pdf}#page=${p.pagina}`,
    vigente: true,
  };
}

/** Los rubros que se guardaron sin texto (escaneados): se cotejan a mano. */
export const RUBROS_SIN_TEXTO = TEXTO_DIC.filter((t) => t.lineas.length === 0).map((t) => t.numero);

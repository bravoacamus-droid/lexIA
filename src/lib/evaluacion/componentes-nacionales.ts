/**
 * El factor «Porcentajes de componentes nacionales» del Vaso de Leche,
 * cuando las Bases piden además la constancia de siembra.
 *
 * POR QUÉ (César, 14/12/2026, pregunta 6)
 *
 * Una oferta declaró 99.72 % de insumos nacionales —siete insumos— y adjuntó
 * una constancia de siembra de la Gerencia Regional de Agricultura que solo
 * habla de la avena. César respondió:
 *   · esa constancia vale: es la autoridad agraria descentralizada, y
 *     rechazarla porque las Bases dicen «Ministerio de Agricultura o sus
 *     dependencias adscritas» sería un formalismo;
 *   · cada insumo nacional declarado se respalda con su propia constancia;
 *   · con una acreditación parcial solo cuenta la proporción del insumo
 *     acreditado, y si el porcentaje baja del tramo declarado, o del mínimo
 *     de 90 %, el puntaje se reduce o se pierde.
 *
 * La cuenta la hace el código con el cuadro de la declaración jurada. Si el
 * cuadro no se lee o no suma 100 %, no se calcula nada y sigue la revisión
 * general del factor (`factores.ts`).
 *
 * Un insumo que no se siembra (el fosfato, las vitaminas, la leche) no puede
 * traer constancia de siembra. César no habló de ese caso: no se descuenta,
 * se avisa, y si de él depende el puntaje decide el comité.
 *
 * Prueba sin red: `scripts/pruebas/lo-que-dice-el-documento.ts`.
 */
import type { FichaRequisito } from './etapas';

const plano = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');

export interface Insumo {
  nombre: string;
  porcentaje: number;
  nacional: boolean;
}

/** «Avena hojuela cruda | 6.50 | 15.39% | Nacional». */
const FILA = /^\s*\|?\s*([^|]{3,60}?)\s*\|[^\n]*?(\d{1,3}(?:[.,]\d{1,3})?)\s*%\s*\|\s*(nacional|importad[oa]|extranjer[oa])\b/i;

/** El cuadro de composición; vacío si no suma 100 %. */
export function insumosDeclarados(hoja: string): Insumo[] {
  const filas = hoja.split('\n').flatMap((l) => {
    const m = FILA.exec(l);
    return m ? [{ nombre: m[1].trim(), porcentaje: Number(m[2].replace(',', '.')), nacional: /^nacional/i.test(m[3]) }] : [];
  });
  const suma = filas.reduce((s, f) => s + f.porcentaje, 0);
  return filas.length >= 2 && Math.abs(suma - 100) <= 0.6 ? filas : [];
}

export interface TramoDePorcentaje {
  desde: number;
  hasta: number;
  puntos: number;
}

/** «De 95.01% hasta 100%: 10 puntos; De 90.01% hasta 95.00%: 5 puntos». */
export function tramosDePorcentaje(regla: string): TramoDePorcentaje[] {
  const re = /(\d{1,3}(?:[.,]\d{1,2})?)\s*%?\s*(?:hasta|a|al|-|–)\s*(?:el\s+)?(\d{1,3}(?:[.,]\d{1,2})?)\s*%[^;\n]{0,30}?\[?(\d{1,2})\]?\s*puntos/gi;
  const n = (t: string) => Number(t.replace(',', '.'));
  return [...regla.matchAll(re)].map((m) => ({ desde: n(m[1]), hasta: n(m[2]), puntos: Number(m[3]) })).filter((t) => t.desde < t.hasta && t.hasta <= 100);
}

const NO_SE_SIEMBRA = /fosfato|carbonato|citrato|vitamin|mineral|premix|\bsal\b|yodo|hierro|calcio|leche|suero|lactosa|agua|lecitina|saborizante|aditivo|colageno|huevo/;
const FORMAS = new Set(['harina', 'hojuela', 'hojuelas', 'grano', 'granos', 'polvo', 'extracto', 'concentrado', 'aceite', 'almidon', 'semilla', 'semillas', 'pulpa', 'precocida', 'precocido', 'cruda', 'crudo', 'entera', 'entero', 'tostada', 'insumo']);
const cultivo = (nombre: string) => (plano(nombre).match(/[a-zñ]{4,}/g) ?? []).find((w) => !FORMAS.has(w)) ?? '';
/** El azúcar se siembra como caña. */
const OTRO_NOMBRE: Record<string, string[]> = { azucar: ['cana de azucar'], panela: ['cana de azucar'], quinua: ['quinoa'], kiwicha: ['amaranto'], ajonjoli: ['sesamo'] };

const cifra = (n: number) => `${(Math.round(n * 100) / 100).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`;
const enlistar = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}` : l[0] ?? '');

export function revisarComponentesNacionales(f: FichaRequisito, textoOferta: string): FichaRequisito {
  if (f.verificada || !(typeof f.puntaje === 'number' && f.puntaje > 0)) return f;
  if (!/componentes?\s+(?:de\s+origen\s+)?nacional/i.test(`${f.id ?? ''} ${f.requisito}`.replace(/_/g, ' '))) return f;
  const regla = `${f.reglaBases ?? ''}`;
  if (!/siembra/i.test(regla)) return f;

  const hojas = textoOferta
    .split(/(?==== P[áa]gina \d+ ===)/)
    .map((texto) => ({ n: Number(/^=== P[áa]gina (\d+)/.exec(texto)?.[1]), texto, p: plano(texto) }))
    .filter((h) => Number.isFinite(h.n));
  const conCuadro = hojas.filter((h) => /declar/.test(h.p) && /nacional/.test(h.p) && insumosDeclarados(h.texto).length > 0);
  const constancias = hojas.filter((h) => /siembra|sembrad/.test(h.p) && /agricultura|agrari|midagri/.test(h.p) && !/declaro bajo juramento|factores de evaluacion/.test(h.p));
  // Con dos cuadros hay dos productos: cada uno tiene su porcentaje.
  if (conCuadro.length !== 1 || constancias.length === 0) return f;

  const insumos = insumosDeclarados(conCuadro[0].texto);
  const nacionales = insumos.filter((i) => i.nacional);
  const paginaDe = (i: Insumo) => {
    const c = cultivo(i.nombre);
    const nombres = [c, ...(OTRO_NOMBRE[c] ?? [])].filter(Boolean);
    return constancias.find((h) => nombres.some((x) => new RegExp(`\\b${x}`).test(h.p)))?.n;
  };
  const sinSiembra = nacionales.filter((i) => NO_SE_SIEMBRA.test(plano(i.nombre)));
  const cultivables = nacionales.filter((i) => !sinSiembra.includes(i));
  const acreditados = cultivables.filter((i) => paginaDe(i) !== undefined);
  const faltan = cultivables.filter((i) => paginaDe(i) === undefined);
  const suma = (l: Insumo[]) => l.reduce((s, i) => s + i.porcentaje, 0);
  const declarado = suma(nacionales);
  const seguro = suma(acreditados);
  const posible = seguro + suma(sinSiembra);

  const tramos = tramosDePorcentaje(regla);
  if (tramos.length === 0) return f;
  const puntosCon = (p: number) => tramos.find((t) => p >= t.desde - 0.005 && p <= t.hasta + 0.005)?.puntos ?? 0;
  const [alto, bajo] = [puntosCon(posible), puntosCon(seguro)];
  const tope = f.puntaje;
  const puntaje = Math.min(tope, alto);

  const lista = (l: Insumo[]) => enlistar(l.map((i) => `${i.nombre} (${cifra(i.porcentaje)})`));
  const paginas = [...new Set(constancias.map((h) => h.n))];
  const cuenta = [
    `La declaración jurada (página ${conCuadro[0].n}) ofrece ${cifra(declarado)} de componentes nacionales, y las Bases piden además la constancia de siembra. Cada insumo nacional declarado se respalda con la suya.`,
    acreditados.length ? `Está acreditado: ${enlistar(acreditados.map((i) => `${i.nombre} (${cifra(i.porcentaje)}, página ${paginaDe(i)})`))}.` : `La constancia (${paginas.length > 1 ? 'páginas' : 'página'} ${paginas.join(', ')}) no nombra ninguno de los insumos declarados.`,
    faltan.length ? `No tienen constancia: ${lista(faltan)}.` : 'Ningún insumo que se siembra queda sin constancia.',
    sinSiembra.length ? `${lista(sinSiembra)} no ${sinSiembra.length > 1 ? 'se siembran' : 'se siembra'}: no se descuenta, y el comité comprueba su origen con la declaración.` : '',
    constancias.some((h) => /(?:gerencia|direccion) regional|gobierno regional/.test(h.p)) ? 'La constancia de la autoridad agraria regional es válida: es la dependencia descentralizada del sector.' : '',
  ].filter(Boolean);

  const comun = { ...f, verificada: true, subsanable: false, confianza: 'alta' as const };
  // Solo se baja: lo que la ficha no dio no lo inventa el código.
  if (Math.min(tope, bajo) !== puntaje) {
    return {
      ...comun,
      puntaje: 0,
      resultado: 'revision_humana',
      confianza: 'media',
      hallazgo: `${cuenta.join(' ')} Contando solo lo acreditado con constancia, el porcentaje es ${cifra(seguro)} y corresponden ${bajo} puntos; sumando lo que no se siembra, ${cifra(posible)} y ${puntaje} puntos. El comité decide cuál corresponde. Mientras tanto, el factor va sin puntaje y el total es provisional.`,
    };
  }
  const minimo = posible < 90 ? ' Queda además por debajo del 90 % que la Ley N° 27470 fija como mínimo: el comité verifica si el producto cumple esa condición.' : '';
  return {
    ...comun,
    puntaje,
    resultado: puntaje > 0 ? 'cumple' : 'no_cumple',
    hallazgo:
      puntaje === tope
        ? `${cuenta.join(' ')} El porcentaje acreditado es ${cifra(posible)} y corresponden ${puntaje} puntos.`
        : `${cuenta.join(' ')} Solo cuenta como nacional la proporción acreditada${sinSiembra.length ? ' (con lo que no se siembra)' : ''}: ${cifra(posible)}, y no ${cifra(declarado)}. Corresponden ${puntaje} de ${f.puntajeMaximo ?? tope} puntos, y una constancia que no se adjuntó no se subsana en un factor de evaluación.${minimo}`,
  };
}

/**
 * Los casos de la guía de César para las etapas 4 a 7: rechazo,
 * bonificaciones, negociación y buena pro (secciones 4.1 a 7.3 de
 * `casos-tribunal.generado.ts`).
 *
 * POR QUÉ
 *
 * Esas etapas se calculan sin IA (`economica.ts`) y el contraste
 * jurisprudencial (`jurisprudencia.ts`) solo revisa fichas de admisión,
 * calificación y evaluación técnica: los 26 casos de esas secciones nunca
 * se consultaban. El doc 22 de César (10/12/2026) los usa como alcance de
 * cada regla (p. ej. Res. N° 09981-2026-TCP-S2 para la negociación cuando
 * cambia la prelación).
 *
 * Se eligen por parecido de palabras con lo que se decidió en la etapa, sin
 * IA. Por eso no entran al acta: se muestran al comité como casos de la
 * guía sobre ese tema, para que confirme si son comparables.
 */
import { CASOS_DEL_TRIBUNAL } from './casos-tribunal.generado';

export type EtapaFinal = 'rechazo' | 'bonificaciones' | 'negociacion' | 'buenaPro';

export interface Antecedente {
  etapa: EtapaFinal;
  resolucion: string;
  recordar: string;
}

const PALABRAS_VACIAS = new Set(
  'para como sobre entre desde hasta donde cuando porque segun esta este esto estas estos dicha dicho cual cuales tiene tienen debe deben puede pueden fueron siendo sido fue del los las una uno unos unas que con por sin mas ante tras bases postor oferta ofertas tribunal resolucion'.split(' '),
);
const palabras = (t: string) =>
  new Set((t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').match(/[a-z0-9]{4,}/g) ?? []).filter((w) => !PALABRAS_VACIAS.has(w)));

/** Los casos de esas secciones que más se parecen al texto, como mucho `tope`. */
export function antecedentesDe(etapa: EtapaFinal, secciones: string[], texto: string, tope = 2): Antecedente[] {
  const objetivo = palabras(texto);
  return CASOS_DEL_TRIBUNAL.filter((c) => secciones.includes(c.seccion))
    .map((c) => {
      const p = palabras(`${c.cuestionamiento} ${c.resolvio}`);
      let comunes = 0;
      for (const w of p) if (objetivo.has(w)) comunes++;
      return { c, puntos: comunes / Math.sqrt(p.size + 10) };
    })
    .filter((x) => x.puntos > 0)
    .sort((a, b) => b.puntos - a.puntos)
    .slice(0, tope)
    .map(({ c }) => ({ etapa, resolucion: c.resolucion, recordar: c.recordar || c.resolvio }));
}

/** Qué secciones de la guía tocan a cada etapa final. */
export const SECCIONES_FINALES: Record<EtapaFinal, string[]> = {
  rechazo: ['4.1'],
  bonificaciones: ['5.1', '5.2'],
  negociacion: ['6.1', '6.2', '6.3', '6.4'],
  buenaPro: ['7.1', '7.3'],
};

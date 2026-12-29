/**
 * El requisito de calificación y el factor de evaluación, lado a lado.
 *
 * POR QUÉ (César, documento 32, fase 7, 28/12/2026)
 *
 * La experiencia se mira dos veces: con el mínimo, para calificar, y con lo
 * adicional, para puntuar. «No alcanzar el puntaje máximo no significa que el
 * postor deba ser descalificado» y «cumplir un requisito mínimo no implica
 * obtener automáticamente puntaje adicional». Este cuadro usa una sola
 * cuenta —la de la calificación— y muestra qué da en cada lado.
 *
 * Es puro y se arma con lo guardado: también sale en evaluaciones anteriores.
 */
import type { FichaRequisito, ResultadoPostor } from './etapas';
import { reglaDePorcentaje, tramosDeMonto, tramosDeTiempo } from './puntajes-por-cuenta';

export interface FilaCruzada {
  concepto: string;
  /** La persona, si es del personal clave. */
  de?: string;
  minimo: string;
  acreditado: string;
  calificacion: 'cumple' | 'no_cumple' | 'por_verificar';
  /** Lo que pide el factor para dar puntaje. */
  adicional: string;
  /** `null` si el factor no se aplica por persona o no se pudo saber. */
  supera: boolean | null;
}
export interface CuadroCruzado {
  filas: FilaCruzada[];
  /** «2 de 4 profesionales (50 %) superan…: 40 de 40 puntos». */
  puntajes: Array<{ factor: string; detalle: string; puntaje: number; maximo: number | null; porDecidir: boolean }>;
}

const soles = (n: number) => `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const meses = (n: number) => `${n.toLocaleString('es-PE', { maximumFractionDigits: 1 })} ${n === 1 ? 'mes' : 'meses'}`;

export function cuadroCruzado(p: Pick<ResultadoPostor, 'etapas'>): CuadroCruzado | null {
  const fichas = (e: 'calificacion' | 'evaluacion'): FichaRequisito[] => {
    const x = p.etapas.find((y) => y.etapa === e);
    return x && !x.omitida ? x.fichas : [];
  };
  const calificacion = fichas('calificacion');
  const evaluacion = fichas('evaluacion');
  const filas: FilaCruzada[] = [];
  const puntajes: CuadroCruzado['puntajes'] = [];
  const puntos = (f: FichaRequisito, detalle: string) =>
    puntajes.push({ factor: f.requisito, detalle, puntaje: f.puntaje ?? 0, maximo: f.puntajeMaximo ?? null, porDecidir: f.resultado === 'revision_humana' });

  const delPostor = evaluacion.find((f) => /experiencia/i.test(f.requisito) && /postor/i.test(f.requisito) && !/personal/i.test(f.requisito));
  const conMontos = calificacion.filter((f) => f.montosDeLaExperiencia);
  if (delPostor && conMontos.length === 1) {
    const f = conMontos[0];
    const m = f.montosDeLaExperiencia!;
    const tramos = tramosDeMonto(delPostor.reglaBases).sort((a, b) => a.desde - b.desde);
    const con = tramos.filter((t) => t.puntos > 0);
    filas.push({
      concepto: 'Experiencia del postor',
      minimo: m.exigido ? soles(m.exigido) : 'No se leyó',
      acreditado: soles(m.computable),
      calificacion: f.resultado === 'cumple' ? 'cumple' : f.resultado === 'no_cumple' ? 'no_cumple' : 'por_verificar',
      adicional: con.length ? `Desde ${soles(con[0].desde)}` : 'Según la escala de las Bases',
      supera: con.length ? (con[0].incluye ? m.computable >= con[0].desde - 0.005 : m.computable > con[0].desde + 0.005) : null,
    });
    puntos(delPostor, `Con ${soles(m.computable)}, el mismo monto que se computó en la calificación.`);
  }

  const delPersonal = evaluacion.find((f) => /experiencia/i.test(f.requisito) && /personal/i.test(f.requisito));
  const personas = [...new Map(calificacion.flatMap((f) => f.personalVerificado ?? []).map((x) => [`${x.cargo}|${x.profesional}`.toLowerCase(), x])).values()];
  if (delPersonal && personas.length) {
    const regla = delPersonal.condicionAdicional ?? reglaDePorcentaje(delPersonal.reglaBases);
    const escala = regla ? [] : tramosDeTiempo(delPersonal.reglaBases).sort((a, b) => a.desde - b.desde);
    const pide = regla ? null : escala[0]?.desde ?? null;
    let superan = 0;
    for (const x of personas) {
      const umbral = regla ? x.exigidos + regla.mesesAdicionales : pide;
      const supera = umbral === null || x.acreditados === null ? null : regla ? x.acreditados >= umbral - 0.05 : x.acreditados > umbral;
      if (supera) superan++;
      filas.push({
        concepto: x.cargo,
        ...(x.profesional ? { de: x.profesional } : {}),
        minimo: meses(x.exigidos),
        acreditado: x.acreditados === null ? 'Por contar' : meses(x.acreditados),
        calificacion: x.acreditados === null ? 'por_verificar' : x.acreditados >= x.exigidos - 0.05 ? 'cumple' : 'no_cumple',
        adicional: umbral === null ? 'Según la escala de las Bases' : regla ? `${meses(umbral)} (${meses(regla.mesesAdicionales)} más)` : `Más de ${meses(umbral)}`,
        supera,
      });
    }
    const sinContar = personas.some((x) => x.acreditados === null);
    puntos(
      delPersonal,
      regla ? `${superan} de ${personas.length} ${personas.length === 1 ? 'profesional supera' : 'profesionales superan'} lo exigido en ${meses(regla.mesesAdicionales)} o más (${Math.round((superan / personas.length) * 10000) / 100} %)${sinContar ? ', sin contar a quien falta verificar' : ''}. Las Bases piden el ${regla.umbral} %.` : 'Según la escala de las Bases.',
    );
  }
  return filas.length ? { filas, puntajes } : null;
}

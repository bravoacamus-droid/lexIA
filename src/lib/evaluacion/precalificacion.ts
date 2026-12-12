/**
 * La evaluación con precalificación (art. 70.3 del Reglamento, con el DS
 * 001-2026-EF), que el prototipo de César (12/12/2026) lleva en dos
 * subetapas:
 *
 *   · inicial: admisión y calificación de las ofertas iniciales. No hay
 *     evaluación técnica ni económica: el resultado es la lista de
 *     precalificados que se publica en la Pladicop;
 *   · final: las ofertas definitivas de esos postores. La admisión y la
 *     calificación ya se revisaron; solo se comprueba que el postor sea uno
 *     de los precalificados y se sigue con la técnica y la económica.
 *
 * Son dos evaluaciones: entre una y otra pasan la publicación de la lista
 * y, si las Bases las prevén, las rondas de negociación o de diálogo. La
 * segunda nace de la primera y toma de ella la lista y las Bases leídas.
 *
 * Es puro: lo usan el ejecutor, el acta y la pantalla.
 */
import type { EtapasFinales } from './economica';
import { resultadoDeFichas, type Etapa, type FichaRequisito, type ResultadoEtapa, type ResultadoPostor } from './etapas';
import type { PerfilProcedimiento } from './procedimiento';

export const ID_PRECALIFICADO = 'lista_de_precalificados';
const ESPERA = 'Se evalúa con las ofertas definitivas, en la segunda subetapa (art. 70.3 del Reglamento).';

export interface PostorPrecalificado {
  postor: string;
  integrantes?: string[];
}

/** En la subetapa inicial la evaluación técnica no se hace todavía. */
export const esperaLasDefinitivas = (): ResultadoEtapa => ({
  etapa: 'evaluacion',
  omitida: true,
  motivoOmision: ESPERA,
  fichas: [],
  resultado: 'no_cumple',
  subsanaciones: [],
  fundamento: ESPERA,
});

export type EstadoDePrecalificacion = 'precalificado' | 'no_precalificado' | 'por_definir';
export function estadoDePrecalificacion(p: ResultadoPostor): EstadoDePrecalificacion {
  const revisadas = p.etapas.filter((e) => e.etapa !== 'evaluacion');
  if (revisadas.some((e) => !e.omitida && e.resultado === 'no_cumple')) return 'no_precalificado';
  // Lo que falta subsanar o decidir todavía puede cambiar la lista.
  return revisadas.length === 2 && revisadas.every((e) => !e.omitida && e.resultado === 'cumple') ? 'precalificado' : 'por_definir';
}

/** Las etapas finales de la subetapa inicial: la lista, sin puntajes ni buena pro. Modifica los postores. */
export function finalesDePrecalificacion(postores: ResultadoPostor[], perfil?: PerfilProcedimiento): EtapasFinales {
  for (const p of postores) {
    p.accedeEconomica = false;
    p.prelacion = undefined;
    p.puntajeTotal = undefined;
    p.puntajeEconomico = undefined;
  }
  const con = (e: EstadoDePrecalificacion) => postores.filter((p) => estadoDePrecalificacion(p) === e).map((p) => p.postor);
  const precalificacion = { precalificados: con('precalificado'), noPrecalificados: con('no_precalificado'), porDefinir: con('por_definir') };
  const n = precalificacion.precalificados.length;
  const desierto = n + precalificacion.porDefinir.length === 0 ? 'Ningún postor quedó precalificado: no hay a quién invitar a presentar su oferta definitiva.' : undefined;
  return {
    metodo: ESPERA,
    rechazo: [],
    negociacion: null,
    buenaPro: {
      postor: null,
      fundamento:
        desierto ??
        (precalificacion.porDefinir.length
          ? `${n} ${n === 1 ? 'postor precalificado' : 'postores precalificados'} y ${precalificacion.porDefinir.length} por definir.`
          : `${n} ${n === 1 ? 'postor pasa' : 'postores pasan'} a la segunda subetapa. La lista se publica en la Pladicop y se les invita a presentar sus ofertas definitivas (arts. 70.3 y 70.4 del Reglamento).`),
    },
    perfil,
    precalificacion,
    ...(desierto ? { desierto } : {}),
  };
}

/** «Constructora Andes S.A.C.» y «CONSTRUCTORA ANDES SAC» son la misma. */
const clave = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\./g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/ (?:sociedad anonima cerrada|s ?a ?c|e ?i ?r ?l|s ?r ?l(?: ?t ?d ?a)?|s ?a ?a?|empresa individual de responsabilidad limitada|sociedad comercial de responsabilidad limitada)$/, '')
    .trim();

export const mismoPostor = (a: string, b: string) => clave(a) === clave(b);

/**
 * La admisión y la calificación de una oferta definitiva: vienen de la
 * primera subetapa. Quien no figura en la lista no se descarta solo —el
 * nombre pudo leerse mal—: lo decide quien evalúa.
 */
export function etapasDelPrecalificado(nombre: string, integrantes: string[], lista: PostorPrecalificado[]): ResultadoEtapa[] {
  const suyos = integrantes.map(clave).sort().join('|');
  const mismo =
    lista.find((x) => mismoPostor(x.postor, nombre)) ?? (suyos ? lista.find((x) => x.integrantes?.length && x.integrantes.map(clave).sort().join('|') === suyos) : undefined);
  const otrosIntegrantes = !!mismo && (mismo.integrantes ?? []).map(clave).sort().join('|') !== suyos;
  const lee = (xs?: string[]) => (xs?.length ? xs.join(', ') : 'sin consorcio');
  const ficha = (etapa: Etapa, requisito: string, hallazgo: string, resultado: FichaRequisito['resultado']): ResultadoEtapa => {
    const fichas: FichaRequisito[] = [
      {
        id: `${ID_PRECALIFICADO}_${etapa}`,
        requisito,
        reglaBases: 'Solo los postores precalificados presentan ofertas definitivas.',
        norma: 'Reglamento de la Ley N.º 32069, artículo 70, numeral 70.3, literal b)',
        documentoPresentado: 'Lista de precalificados de la subetapa inicial',
        evidencia: [],
        hallazgo,
        naturalezaDefecto: resultado === 'cumple' ? 'ninguno' : 'sustancial',
        subsanable: false,
        jurisprudencia: [],
        resultado,
        confianza: 'alta',
        verificada: true,
        contrastada: true,
      },
    ];
    return { etapa, fichas, resultado: resultadoDeFichas(fichas), subsanaciones: [], fundamento: hallazgo };
  };
  const admision = !mismo
    ? ficha('admision', 'Figurar en la lista de postores precalificados', `«${nombre}» no figura en la lista de precalificados (${lista.map((x) => x.postor).join('; ')}). Comprueba si es el mismo postor con otro nombre.`, 'revision_humana')
    : otrosIntegrantes
      ? ficha('admision', 'Figurar en la lista de postores precalificados', `${mismo.postor} figura en la lista, pero sus integrantes no coinciden: se precalificó con ${lee(mismo.integrantes)} y la oferta definitiva indica ${lee(integrantes)}.`, 'revision_humana')
      : ficha('admision', 'Figurar en la lista de postores precalificados', `${mismo.postor} figura en la lista de postores precalificados.`, 'cumple');
  return [admision, ficha('calificacion', 'Requisitos de calificación', 'Se revisaron en la subetapa inicial de precalificación, con las ofertas iniciales.', 'cumple')];
}

/**
 * El postor con una inhabilitación o suspensión vigente no es admitido.
 *
 * César (11/12/2026, pregunta 15): «debe figurar como NO ADMITIDO
 * directamente por el sistema, indicando el fundamento legal»: impedimento
 * Tipo 4.A (Ley 32069, art. 30, numeral 30.1, inciso 4). El comité o la DEC
 * lo ratifica en la Pladicop. En un consorcio basta con un integrante.
 *
 * César (13/12/2026, pregunta 17) añadió dos casos:
 *   · la inhabilitación judicial o de otra autoridad (Contraloría): «sí,
 *     debe ser marcado como no admitido directamente por el sistema»;
 *   · la multa impaga con el periodo de suspensión en curso (sin efecto desde
 *     el 14/12/2026; ver abajo).
 * César (14/12/2026, respuesta 6): la judicial es el Tipo 4.B y la de la
 * Contraloría (RNSSC), el 4.D; el 4.A es solo del Tribunal.
 *
 * LA MULTA IMPAGA YA NO CUENTA AQUÍ
 *
 * César (14/12/2026, dos respuestas) dejó sin efecto lo del 13/12: la Ley
 * 32069 no prevé la suspensión por multa impaga, sino la retención de hasta
 * el 10 % del contrato (art. 365 del Reglamento y Directiva
 * N° 016-2025-OECE-CD). Y no lo decide el comité: «evalúa y admite la oferta
 * normalmente; no puede descalificar al postor por tener multas impagas».
 * Ni excluye ni abre una duda, aunque el buscador muestre una suspensión en
 * curso: queda el aviso para el contrato (`avisoDeMulta`).
 *
 * EL TIPO 4.D ES DE PERSONAS NATURALES
 *
 * César (14/12/2026): la inscripción en el RNSSC «recae sobre el individuo y
 * no convierte automáticamente a la empresa en una entidad inhabilitada»; lo
 * que impide es que esa persona la represente, y si firmó la oferta, los
 * anexos o el contrato, la propuesta no vale. Lo mismo dice la Opinión
 * N° D000011-2025-OECE-DTN: personas naturales, y solo por infracciones
 * vinculadas con su actuación en contrataciones. Por eso deja fuera de plano
 * a la persona natural que postula; si el registro es de una empresa, el
 * comité ve quién es el inscrito y si firma.
 *
 * CUÁNDO NO SE DECIDE SOLO
 *
 * La que coincide con una medida cautelar vigente —que puede haberla
 * suspendido— y la que el buscador marca vigente con la fecha ya cumplida
 * quedan en revisión del comité: dejar fuera a quien no corresponde es peor
 * que preguntar.
 *
 * ES REVERSIBLE
 *
 * Lo evaluado se guarda en `antesDelImpedimento`. Si al repetir la consulta
 * la inhabilitación ya no figura, el postor recupera su evaluación.
 */
import { etapasFinales, type EtapasFinales } from './economica';
import { ordenarPorPuntaje, type FichaRequisito, type ResultadoEtapa, type ResultadoPostor } from './etapas';
import { cerrarEtapa, type LecturaBases } from './motor';
import { finalesDePrecalificacion } from './precalificacion';
import { ofertaRectificada } from './precio';
import type { ConsultaDeProveedor, HallazgoDelProveedor } from './proveedores-oece';

export const ID_IMPEDIMENTO = 'impedimento_oece';

/** «31/12/2026» ya pasó, en la fecha de Lima. Sin fecha legible, no. */
export function yaVencio(hasta: string | undefined, ahora = new Date()): boolean {
  const m = hasta?.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return false;
  return `${m[3]}-${m[2]}-${m[1]}` < ahora.toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
}

interface Motivo {
  consulta: ConsultaDeProveedor;
  hallazgo: HallazgoDelProveedor;
  /** Por qué no se decide solo; vacío si no hay dudas. */
  duda: string;
}

function motivosDe(consultas: ConsultaDeProveedor[], ahora: Date): Motivo[] {
  return consultas.flatMap((consulta) => {
    // Solo lo que se comprobó que es de esta empresa.
    if (consulta.estado !== 'consultado') return [];
    const cautelar = consulta.hallazgos.some((h) => h.clase === 'medida_cautelar' && h.vigente !== false);
    return consulta.hallazgos.flatMap((hallazgo): Motivo[] => {
      if (hallazgo.vigente === false) return [];
      if (hallazgo.clase !== 'sancion' && hallazgo.clase !== 'inhabilitacion') return [];
      if (hallazgo.sancion === 'multa') return [];
      if (hallazgo.clase === 'sancion' && !hallazgo.sancion) return [{ consulta, hallazgo, duda: 'el buscador no precisa si la sanción es una inhabilitación' }];
      if (hallazgo.vigente === null) return [{ consulta, hallazgo, duda: 'el buscador no indica si sigue vigente' }];
      if (yaVencio(hallazgo.hasta, ahora)) return [{ consulta, hallazgo, duda: `el buscador la muestra vigente, pero su plazo terminó el ${hallazgo.hasta}` }];
      if (cautelar) return [{ consulta, hallazgo, duda: 'el buscador también registra una medida cautelar, que puede haberla suspendido' }];
      if (hallazgo.clase === 'inhabilitacion' && !esJudicial(hallazgo) && !esPersonaNatural(consulta.ruc)) return [{ consulta, hallazgo, duda: DUDA_DEL_4D }];
      return [{ consulta, hallazgo, duda: '' }];
    });
  });
}

const esJudicial = (h: HallazgoDelProveedor) => /mandato judicial/i.test(h.texto);

/** El RUC de una empresa empieza por 20; el de una persona, por 10, 15, 16 o 17. */
const esPersonaNatural = (ruc: string | undefined) => /^1[0567]/.test(ruc ?? '');

/** Lo que el comité comprueba cuando el inscrito no es la empresa sino quien la representa. */
const DUDA_DEL_4D =
  'el impedimento Tipo 4.D alcanza a las personas naturales inscritas en el RNSSC por infracciones vinculadas con contrataciones, y no a la empresa por sí misma (Opinión N.º D000011-2025-OECE-DTN). Si la persona inscrita firmó la oferta o sus anexos, la oferta no es válida; si no los firmó, la empresa sigue en el procedimiento, con otro representante para firmar el contrato';

function normaDe(motivos: Motivo[]): string {
  const hay = (f: (h: HallazgoDelProveedor) => boolean) => motivos.some((m) => f(m.hallazgo));
  const tipos = [
    hay((h) => h.clase === 'sancion') ? 'Tipo 4.A' : '',
    hay((h) => h.clase === 'inhabilitacion' && esJudicial(h)) ? 'Tipo 4.B' : '',
    hay((h) => h.clase === 'inhabilitacion' && !esJudicial(h)) ? 'Tipo 4.D' : '',
  ].filter(Boolean);
  return `Ley N.º 32069, artículo 30, numeral 30.1, inciso 4 (${tipos.join(', ')})`;
}

/** Por qué quedó fuera, en pocas palabras, para los cuadros del acta. */
export function motivoDeExclusion(p: ResultadoPostor): string {
  const f = p.etapas.flatMap((e) => e.fichas).find((x) => x.id === ID_IMPEDIMENTO && x.resultado === 'no_cumple');
  if (!f) return '';
  const tipo = f.hallazgo.match(/Impedimento Tipo (4\.[ABD])/)?.[1];
  return tipo ? `impedimento Tipo ${tipo}` : 'inhabilitación vigente';
}

/** La ficha de admisión por lo que dice el buscador, o null si no hay nada que la impida. */
export function fichaDeImpedimento(p: ResultadoPostor, ahora = new Date()): FichaRequisito | null {
  const motivos = motivosDe(p.proveedores ?? [], ahora);
  if (!motivos.length) return null;
  const firmes = motivos.filter((m) => !m.duda);
  const usados = firmes.length ? firmes : motivos;
  const quien = (m: Motivo) => (p.consorcio?.length ? `${m.consulta.nombre}, integrante del consorcio` : m.consulta.nombre);
  const decir = (m: Motivo) => {
    const h = m.hallazgo;
    if (m.duda) return `${quien(m)}: ${h.texto}. Corresponde que el comité lo verifique, porque ${m.duda}.`;
    if (h.clase === 'inhabilitacion') {
      return `${quien(m)}: Impedimento Tipo ${esJudicial(h) ? '4.B por inhabilitación judicial' : '4.D por inhabilitación administrativa'} vigente (art. 30 de la Ley N.º 32069). ${h.texto}.`;
    }
    const definitiva = h.sancion === 'inhabilitacion_definitiva';
    return (
      `${quien(m)}: Impedimento Tipo 4.A por inhabilitación ${definitiva ? 'definitiva' : 'temporal'} vigente dictada por el Tribunal de Contrataciones Públicas` +
      `${h.resolucion ? ` mediante Resolución N.º ${h.resolucion}` : ''}${h.hasta ? `, con vigencia hasta el ${h.hasta}` : definitiva ? ', sin fecha de término' : ''}.`
    );
  };
  return {
    id: ID_IMPEDIMENTO,
    requisito: 'No estar impedido para contratar con el Estado (Buscador de Proveedores del OECE)',
    reglaBases: 'El postor, y cada integrante si es consorcio, no debe estar impedido para contratar con el Estado.',
    norma: normaDe(usados),
    documentoPresentado: 'Consulta en el Buscador de Proveedores del OECE',
    evidencia: usados.map((m) => ({ documento: 'Buscador de Proveedores del OECE', ubicacion: m.consulta.ruc ? `RUC ${m.consulta.ruc}` : undefined, cita: m.hallazgo.texto })),
    hallazgo: usados.map(decir).join(' ') + (firmes.length ? ' El impedimento no es subsanable. El comité o la DEC ratifica esta decisión en la Pladicop.' : ''),
    naturalezaDefecto: 'sustancial',
    subsanable: false,
    jurisprudencia: [],
    resultado: firmes.length ? 'no_cumple' : 'revision_humana',
    confianza: 'alta',
    verificada: true,
    contrastada: true,
  };
}

/** El postor como quedó evaluado antes de aplicarle el impedimento. */
export function sinImpedimento(p: ResultadoPostor): ResultadoPostor {
  const { antesDelImpedimento: antes, ...resto } = p;
  return antes ? { ...resto, ...antes } : p;
}

/**
 * Aplica lo que dice la última consulta. Parte siempre de lo evaluado, así
 * que se puede repetir. El puntaje económico y la prelación, que dependen
 * de todos, los rehace `recalcular`.
 */
export function aplicarImpedimento(postor: ResultadoPostor, ahora = new Date()): ResultadoPostor {
  const p = sinImpedimento(postor);
  const ficha = fichaDeImpedimento(p, ahora);
  if (!ficha || !p.etapas.some((e) => e.etapa === 'admision' && !e.omitida)) return p;
  const fuera = ficha.resultado === 'no_cumple';
  const motivo = 'No se evalúa: el postor está impedido para contratar con el Estado.';
  const etapas = p.etapas.map((e): ResultadoEtapa => {
    if (e.etapa === 'admision') return cerrarEtapa({ ...e, fichas: [ficha, ...e.fichas] });
    if (!fuera || e.omitida) return e;
    return { etapa: e.etapa, omitida: true, motivoOmision: motivo, fichas: [], resultado: 'no_cumple', subsanaciones: [], fundamento: motivo };
  });
  return {
    ...p,
    etapas,
    ...(fuera ? { puntajeTecnico: undefined, puntajeEconomico: undefined, puntajeTotal: undefined, prelacion: undefined, resultadoFinal: 'No admitido en admision' } : {}),
    antesDelImpedimento: { etapas: p.etapas, puntajeTecnico: p.puntajeTecnico, resultadoFinal: p.resultadoFinal },
  };
}

/** Si el postor quedó fuera por el impedimento. */
export const excluidoPorImpedimento = (p: ResultadoPostor): boolean =>
  p.etapas.some((e) => !e.omitida && e.fichas.some((f) => f.id === ID_IMPEDIMENTO && f.resultado === 'no_cumple'));

/** Puntajes económicos, prelación y buena pro de todos con sus etapas ya cerradas. Modifica los postores. */
export function recalcular(postores: ResultadoPostor[], bases: LecturaBases, previas?: EtapasFinales): EtapasFinales {
  // En la subetapa inicial no hay puntajes: lo que se rehace es la lista.
  if (previas?.precalificacion) return finalesDePrecalificacion(postores, previas.perfil);
  ordenarPorPuntaje(postores);
  const montos = new Map(postores.map((x) => [x.postor, ofertaRectificada(x, x.ofertaEconomica ?? null)] as const));
  return etapasFinales(postores, montos, bases, previas?.perfil);
}

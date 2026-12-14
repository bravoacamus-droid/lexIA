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
 *   · la multa impaga con el periodo de suspensión en curso: «queda fuera de
 *     la evaluación […] no es un simple antecedente». Con el periodo ya
 *     vencido sigue siendo solo un antecedente.
 * César (14/12/2026, respuesta 6): la judicial es el Tipo 4.B y la de la
 * Contraloría (RNSSC), el 4.D; el 4.A es solo del Tribunal.
 *
 * César (14/12/2026, respuesta 7) cambió lo de la multa: la Ley 32069 no
 * prevé la suspensión por multa impaga, sino la retención de hasta el 10 %
 * del contrato (art. 365 del Reglamento y Directiva N° 016-2025-OECE-CD), y
 * no se debe fundar la actuación en la suspensión del régimen derogado. Ya
 * no excluye. Como el buscador todavía muestra suspensiones con fecha —las
 * que el Tribunal impuso con la Ley 30225—, esas las ve el comité.
 *
 * CUÁNDO NO SE DECIDE SOLO
 *
 * La que coincide con una medida cautelar vigente —que puede haberla
 * suspendido—, la que el buscador marca vigente con la fecha ya cumplida y
 * la multa de la que no se sabe si está pagada o hasta cuándo rige la
 * suspensión quedan en revisión del comité: dejar fuera a quien no
 * corresponde es peor que preguntar.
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
      const multa = hallazgo.sancion === 'multa';
      if (multa && hallazgo.pagada) return [];
      if (hallazgo.clase === 'sancion' && !hallazgo.sancion) return [{ consulta, hallazgo, duda: 'el buscador no precisa si la sanción es una inhabilitación' }];
      if (hallazgo.vigente === null) return [{ consulta, hallazgo, duda: 'el buscador no indica si sigue vigente' }];
      if (yaVencio(hallazgo.hasta, ahora)) return [{ consulta, hallazgo, duda: `el buscador la muestra vigente, pero su plazo terminó el ${hallazgo.hasta}` }];
      if (multa && !hallazgo.impaga) return [{ consulta, hallazgo, duda: 'el buscador no precisa si la multa está pagada' }];
      if (multa && !hallazgo.hasta) return [{ consulta, hallazgo, duda: 'el buscador no indica hasta cuándo rige la suspensión por la multa impaga' }];
      if (multa) {
        return [{
          consulta,
          hallazgo,
          duda: `el buscador muestra hasta el ${hallazgo.hasta} un periodo de suspensión por multa impaga, que la Ley N.º 32069 no prevé: la multa impaga se cobra con la retención de hasta el 10 % del contrato, con la Cláusula de Compromiso de Pago de Multa, y por sí sola no impide participar. Solo cabría si la resolución se dictó con la Ley N.º 30225 y esa medida sigue surtiendo efectos`,
        }];
      }
      if (cautelar) return [{ consulta, hallazgo, duda: 'el buscador también registra una medida cautelar, que puede haberla suspendido' }];
      return [{ consulta, hallazgo, duda: '' }];
    });
  });
}

const esJudicial = (h: HallazgoDelProveedor) => /mandato judicial/i.test(h.texto);

function normaDe(motivos: Motivo[]): string {
  const hay = (f: (h: HallazgoDelProveedor) => boolean) => motivos.some((m) => f(m.hallazgo));
  const delTribunal = hay((h) => h.clase === 'sancion' && h.sancion !== 'multa');
  const deOtra = hay((h) => h.clase === 'inhabilitacion');
  return [
    delTribunal || deOtra
      ? `Ley N.º 32069, artículo 30, numeral 30.1, inciso 4 (${[delTribunal ? 'Tipo 4.A' : '', hay((h) => h.clase === 'inhabilitacion' && esJudicial(h)) ? 'Tipo 4.B' : '', hay((h) => h.clase === 'inhabilitacion' && !esJudicial(h)) ? 'Tipo 4.D' : ''].filter(Boolean).join(', ')})`
      : '',
    hay((h) => h.sancion === 'multa') ? 'artículo 365 del Reglamento de la Ley N.º 32069 y Directiva N.º 016-2025-OECE-CD (retención de multas impagas)' : '',
  ]
    .filter(Boolean)
    .join('; ');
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

/**
 * El expediente de una evaluación de ofertas: quién evalúa, con qué
 * cuantía y qué falta para cerrar.
 *
 * Prototipo de César «alexia-evaluacion-ofertas» (12/12/2026): antes de
 * subir las ofertas se confirman los datos del procedimiento y del órgano
 * evaluador, y la evaluación se recorre por pestañas hasta la buena pro,
 * con una lista de lo pendiente. Los datos son opcionales: lo que no se
 * escribe sigue saliendo en rojo en el acta, como antes.
 *
 * Es puro (sin IA, sin red, sin Word): lo usan la pantalla y el servidor.
 * Se guarda dentro del resultado (`result.expediente`); mientras se evalúa,
 * dentro del progreso.
 */
import { z } from 'zod';
import type { EtapasFinales } from './economica';
import type { Etapa, FichaRequisito, ResultadoPostor } from './etapas';
import { fichasSinMotivo } from './motivacion';
import type { LecturaBases } from './motor';
import { loObservado, tieneQueSubsanar } from './observados';

/** El buscador del OECE se resuelve en su propia tarjeta, no con una decisión sobre la ficha. */
const ID_IMPEDIMENTO = 'impedimento_oece';
/** Las muestras físicas las evalúa una persona y registra el resultado: no salen de la oferta. */
export const ID_MUESTRAS = 'muestras_fisicas';

const texto = (n: number) => z.string().trim().max(n).optional();

export const EsquemaExpediente = z.object({
  organo: z.enum(['comite', 'oficial', 'jurado', 'dec']).optional(),
  /** La ruta que confirmó el usuario (`rutas-de-evaluacion.ts`). */
  ruta: texto(40),
  objeto: z.enum(['bienes', 'servicios', 'consultoria', 'consultoria_obra', 'obras']).optional(),
  nomenclatura: texto(200),
  /** En soles. Las Bases no siempre la publican (art. 53.4): la escribe quien evalúa. */
  cuantia: z.number().positive().max(1e12).optional(),
  designacion: z.object({ documento: texto(200), fecha: texto(40) }).optional(),
  integrantes: z.array(z.object({ nombre: texto(200), cargo: texto(120), condicion: texto(160) })).max(7).optional(),
  sesion: z.object({ numeroActa: texto(80), ciudad: texto(80), fecha: texto(40), hora: texto(20), modalidad: z.enum(['presencial', 'virtual', 'mixta']).optional() }).optional(),
  /** Desde qué parte de las Bases empieza el pliego de absolución, si se subió. */
  pliegoDesde: z.number().int().min(1).max(40).optional(),
  /** Si las Bases exigen muestras físicas (prototipo de César, paso de las ofertas). */
  muestras: z.boolean().optional(),
  /** Con precalificación: qué ofertas son. La fija el servidor al crear la evaluación. */
  subetapa: z.enum(['inicial', 'final']).optional(),
  /** De qué evaluación viene la lista de precalificados, en la subetapa final. La fija el servidor. */
  precalificacion: z.object({ evaluacion: z.string().uuid(), postores: z.array(z.object({ postor: z.string(), integrantes: z.array(z.string()).optional() })) }).optional(),
});
export type DatosDelExpediente = z.infer<typeof EsquemaExpediente>;
export type OrganoEvaluador = NonNullable<DatosDelExpediente['organo']>;

export const ORGANO: Record<OrganoEvaluador, { nombre: string; conArticulo: string; miembros: number; cargos: string[] }> = {
  comite: { nombre: 'Comité de selección', conArticulo: 'el comité de selección', miembros: 3, cargos: ['Presidente', 'Integrante', 'Integrante'] },
  oficial: { nombre: 'Oficial de compra', conArticulo: 'el oficial de compra', miembros: 1, cargos: ['Oficial de compra'] },
  jurado: { nombre: 'Jurado', conArticulo: 'el jurado', miembros: 3, cargos: ['Presidente', 'Integrante', 'Integrante'] },
  dec: { nombre: 'Dependencia encargada de las contrataciones', conArticulo: 'la Dependencia Encargada de las Contrataciones', miembros: 1, cargos: ['Responsable'] },
};

export const OBJETO: Record<NonNullable<DatosDelExpediente['objeto']>, string> = {
  bienes: 'Bienes',
  servicios: 'Servicios',
  consultoria: 'Consultoría en general',
  consultoria_obra: 'Consultoría de obra',
  obras: 'Obras',
};

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
/** «2026-12-12» → «12 de diciembre de 2026». Lo que no sea una fecha ISO se deja igual. */
export function fechaLarga(iso?: string): string | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '');
  return m ? `${Number(m[3])} de ${MESES[Number(m[2]) - 1]} de ${m[1]}` : iso || undefined;
}

/** «S/ 1,234.50», siempre con dos decimales. */
export const enSoles = (n: number) => `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/**
 * Las Bases con lo que confirmó quien evalúa. La cuantía escrita a mano
 * manda sobre la leída: sin ella no se puede comprobar el rango de la
 * oferta (arts. 133, 165 y 166), el rechazo (132.5) ni la negociación.
 */
export function basesDelExpediente(bases: LecturaBases, datos?: DatosDelExpediente | null): LecturaBases {
  if (!datos) return bases;
  const procedimiento = { ...bases.procedimiento };
  if (datos.cuantia) procedimiento.cuantiaMonto = datos.cuantia;
  if (datos.nomenclatura) procedimiento.numero = datos.nomenclatura;
  return { ...bases, procedimiento };
}

/** Los integrantes con nombre: una fila a medio llenar no va al acta. */
export const integrantesConNombre = (d?: DatosDelExpediente | null) => (d?.integrantes ?? []).filter((i) => i.nombre);

export type Pestana = 'resumen' | 'admision' | 'calificacion' | 'tecnica' | 'economica' | 'consolidado' | 'actuaciones' | 'buena-pro';
export const PESTANA_DE_ETAPA: Record<Etapa, Pestana> = { admision: 'admision', calificacion: 'calificacion', evaluacion: 'tecnica' };

export interface Pendiente {
  id: string;
  /** «decide»: sin esto la buena pro no está firme. «verifica»: conviene hacerlo antes de firmar. */
  clase: 'decide' | 'verifica';
  titulo: string;
  detalle: string;
  postor?: string;
  pestana: Pestana;
}

const quedoFuera = (p: ResultadoPostor) => p.etapas.some((e) => !e.omitida && e.resultado === 'no_cumple' && e.etapa !== 'evaluacion');

/** Si las Bases piden muestras y todavía no se registró su resultado. A quien ya quedó fuera no se le evalúan. */
export const faltanMuestras = (p: ResultadoPostor, datos?: DatosDelExpediente | null) =>
  !!datos?.muestras && !quedoFuera(p) && !p.etapas.some((e) => e.fichas.some((f) => f.id === ID_MUESTRAS));

/** Falta consultar al postor o a un integrante en el OECE, o se consultó con el nombre sin corregir. */
export function faltaConsultar(p: ResultadoPostor): boolean {
  const c = p.proveedores ?? [];
  const sujetos = p.consorcio?.length ? p.consorcio.map((x) => x.nombre) : [p.postor];
  return c.length < sujetos.length || c.some((x) => x.estado !== 'consultado' || (!!p.correccion && x.consultado < p.correccion.fecha));
}

/** Las fichas que el análisis dejó al comité y todavía no tienen su decisión. */
export function fichasPorDecidir(p: ResultadoPostor): Array<{ etapa: Etapa; ficha: FichaRequisito }> {
  // A quien ya quedó fuera por otra causa no le cambia nada decidirlas.
  if (quedoFuera(p)) return [];
  return p.etapas.flatMap((e) =>
    e.omitida ? [] : e.fichas.filter((f) => f.resultado === 'revision_humana' && f.id !== ID_IMPEDIMENTO).map((ficha) => ({ etapa: e.etapa, ficha })),
  );
}

/** No presentó, o lo hizo fuera de plazo o por otro medio que el SEACE. */
export const noSubsano = (p: ResultadoPostor) => p.subsanacion?.respuesta === 'no_presento' || (p.subsanacion?.respuesta === 'presento' && (p.subsanacion.enPlazo === false || p.subsanacion.porSeace === false));

/** Por qué se tiene por no subsanado, para el acta. */
export function motivoDeNoSubsanar(p: ResultadoPostor): string {
  const s = p.subsanacion;
  if (s?.respuesta === 'presento') {
    const fallas = [s.enPlazo === false ? 'fuera del plazo otorgado' : '', s.porSeace === false ? 'por un medio distinto del SEACE' : ''].filter(Boolean);
    if (fallas.length) return `El postor presentó la subsanación ${fallas.join(' y ')}, por lo que se tiene por no presentada.`;
  }
  return 'El postor no presentó la subsanación requerida dentro del plazo.';
}

const contar = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Lo que falta en el expediente, en el orden en que se atiende. */
export function pendientesDelExpediente(r: { bases: LecturaBases; postores: ResultadoPostor[]; finales?: EtapasFinales; expediente?: DatosDelExpediente | null }): Pendiente[] {
  const lista: Pendiente[] = [];
  const { postores, finales } = r;
  const perfil = finales?.perfil;
  const cuantia = basesDelExpediente(r.bases, r.expediente).procedimiento.cuantiaMonto;

  if (!cuantia && perfil && !finales?.precalificacion && (perfil.economica.tipo === 'limitada' || perfil.economica.tipo === 'fija' || perfil.topeEnLaCuantia)) {
    lista.push({
      id: 'cuantia',
      clase: 'decide',
      titulo: 'Falta la cuantía de la contratación',
      detalle: 'Este procedimiento descalifica según la cuantía y las Bases leídas no la traen. Escríbela en los datos del expediente.',
      pestana: 'economica',
    });
  }
  for (const p of postores) {
    const porDecidir = fichasPorDecidir(p);
    for (const etapa of ['admision', 'calificacion', 'evaluacion'] as const) {
      const n = porDecidir.filter((x) => x.etapa === etapa).length;
      if (!n) continue;
      lista.push({
        id: `decidir:${etapa}:${p.postor}`,
        clase: 'decide',
        titulo: contar(n, 'requisito por decidir', 'requisitos por decidir'),
        detalle: 'El análisis no llegó a una conclusión segura y lo dejó al criterio de quien evalúa.',
        postor: p.postor,
        pestana: PESTANA_DE_ETAPA[etapa],
      });
    }
    if (faltanMuestras(p, r.expediente)) {
      lista.push({ id: `muestras:${p.postor}`, clase: 'decide', titulo: 'Falta el resultado de las muestras', detalle: 'Las Bases las exigen: registra lo que concluyó el informe.', postor: p.postor, pestana: 'actuaciones' });
    }
    if (tieneQueSubsanar(p)) {
      const n = loObservado(p).length;
      lista.push({
        id: `subsanar:${p.postor}`,
        clase: 'decide',
        titulo: p.subsanacion?.respuesta
          ? 'Respuesta registrada, falta volver a evaluar'
          : p.subsanacion?.notificada
            ? 'Subsanación notificada, falta la respuesta'
            : `Solicitar subsanación de ${contar(n, 'requisito', 'requisitos')}`,
        detalle: p.subsanacion?.respuesta ? 'Con la respuesta de todos los postores, pulsa «Volver a evaluar».' : p.subsanacion?.notificada ? 'Registra si presentó o no la subsanación.' : 'Descarga la carta, notifícala y registra la respuesta.',
        postor: p.postor,
        pestana: 'actuaciones',
      });
    }
    if (p.accedeEconomica && !p.ofertaEconomica?.monto && !p.descalificadoEconomica) {
      lista.push({
        id: `monto:${p.postor}`,
        clase: 'decide',
        titulo: 'No se leyó el monto de la oferta económica',
        detalle: 'Sin el monto no tiene puntaje económico ni entra en el orden de prelación.',
        postor: p.postor,
        pestana: 'economica',
      });
    }
  }
  for (const x of finales?.rechazo ?? []) {
    const p = postores.find((y) => y.postor === x.postor);
    if (p?.rechazo || p?.composicion?.decision === 'no_solicitar') continue;
    lista.push({
      id: `composicion:${x.postor}`,
      clase: 'decide',
      titulo: p?.composicion?.decision === 'solicitar' ? 'Falta la composición de la oferta' : 'Oferta por debajo de la cuantía',
      detalle: p?.composicion?.decision === 'solicitar' ? 'Sube la respuesta del postor para decidir si se rechaza.' : 'Decide si corresponde pedir el detalle de su composición (art. 132.5).',
      postor: x.postor,
      pestana: 'actuaciones',
    });
  }
  const neg = finales?.negociacion;
  if (neg && neg.estado !== 'cubierta' && neg.estado !== 'acordada') {
    lista.push({ id: 'cuantia-superada', clase: 'decide', titulo: 'La mejor oferta supera la cuantía', detalle: SIGUIENTE_PASO[neg.estado ?? 'por_cubrir'], postor: neg.postor, pestana: 'actuaciones' });
  }
  if (finales?.buenaPro.empate) {
    lista.push({ id: 'empate', clase: 'decide', titulo: 'Empate en el primer lugar', detalle: 'Registra el criterio de desempate o el resultado del sorteo.', pestana: 'actuaciones' });
  }

  // Conviene hacerlo antes de firmar; no cambia por sí solo el resultado.
  for (const p of postores) {
    const sin = fichasSinMotivo(p);
    if (!sin.length) continue;
    lista.push({
      id: `motivo:${p.postor}`,
      clase: 'verifica',
      titulo: sin.length === 1 ? 'Un resultado sin su motivo' : `${sin.length} resultados sin su motivo`,
      detalle: `Completa en el acta por qué no se acredita ${sin.map((x) => `«${x.ficha.requisito.slice(0, 60)}»`).slice(0, 3).join(', ')}${sin.length > 3 ? ' y otros' : ''}: un cero o un «no cumple» sin explicar puede anular la evaluación.`,
      postor: p.postor,
      pestana: PESTANA_DE_ETAPA[sin[0].etapa],
    });
  }
  const sinConsulta = postores.filter(faltaConsultar);
  if (sinConsulta.length) {
    lista.push({
      id: 'oece',
      clase: 'verifica',
      titulo: 'Consultar a los postores en el OECE',
      detalle: `${contar(sinConsulta.length, 'postor sin comprobar', 'postores sin comprobar')}: sanciones, inhabilitaciones e impedimentos.`,
      pestana: 'actuaciones',
    });
  }
  for (const p of postores.filter((x) => x.bonificacion?.mype && x.accedeEconomica && !x.remype && finales?.bonificaciones?.some((b) => b.postor === x.postor && b.tipo === 'mype' && b.estado === 'otorgada'))) {
    lista.push({ id: `remype:${p.postor}`, clase: 'verifica', titulo: 'Constatar la condición MYPE', detalle: 'La bonificación del 5 % ya se sumó; falta comprobarla en el portal del REMYPE.', postor: p.postor, pestana: 'actuaciones' });
  }
  if (!integrantesConNombre(r.expediente).length) {
    lista.push({ id: 'integrantes', clase: 'verifica', titulo: 'Completar quién evalúa', detalle: 'Sin los integrantes ni su designación, el acta sale con esos espacios en rojo.', pestana: 'buena-pro' });
  }
  return lista;
}

/** Qué sigue cuando la mejor oferta supera la cuantía (arts. 132 y 167). */
export const SIGUIENTE_PASO: Record<NonNullable<NonNullable<EtapasFinales['negociacion']>['estado']>, string> = {
  por_cubrir: 'Registra si la oficina de presupuesto confirmó los recursos.',
  por_negociar: 'No hay recursos: solicita la reducción de la oferta y registra la respuesta.',
  insuficiente: 'El monto reducido todavía supera la cuantía: vuelve a consultar a la oficina de presupuesto.',
  por_revisar: 'El precio no alcanzó: registra la revisión de prestaciones o condiciones.',
  sin_recursos: 'Tampoco hay recursos para el monto pactado: pasa al siguiente postor.',
  cubierta: 'La oficina de presupuesto confirmó los recursos.',
  acordada: 'La oferta negociada quedó dentro de la cuantía.',
};

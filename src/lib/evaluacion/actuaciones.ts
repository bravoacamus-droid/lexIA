/**
 * Lo que registra quien evalúa después del análisis: plazos notificados,
 * la respuesta de la oficina de presupuesto, la negociación, el desempate
 * y las decisiones que el análisis le dejó.
 *
 * Prototipo de César «alexia-evaluacion-ofertas» (12/12/2026), pestaña
 * «Actuaciones». Ninguna llama a la IA ni cobra créditos: se guarda lo
 * registrado y se rehacen los puntajes, la prelación, la buena pro y el
 * acta con las mismas reglas de siempre (`economica.ts`).
 *
 * Los documentos que sí hay que leer (la subsanación, la composición de la
 * oferta) siguen por la segunda evaluación (`ronda.ts`).
 */
import { z } from 'zod';
import { construirActa, type DatosActa } from './acta';
import type { EtapasFinales } from './economica';
import type { DecisionDelComite, FichaRequisito, ResultadoPostor } from './etapas';
import { basesDelExpediente, enSoles, EsquemaExpediente, ID_MUESTRAS, type DatosDelExpediente } from './expediente';
import { aplicarImpedimento, ID_IMPEDIMENTO, recalcular, sinImpedimento } from './impedimento';
import { quitaAlgo, reparoDelFundamento } from './motivacion';
import type { LecturaBases } from './motor';
import { perfilDelProcedimiento } from './procedimiento';
import { aplicarRevision } from './ronda';

const postor = z.string().min(1).max(400);
const fecha = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((f) => !Number.isNaN(Date.parse(f)));

/**
 * El nombre o número del documento que sustenta lo registrado. El archivo no
 * se sube: «los documentos que se cargan no se almacenan» (César, 18/10/2026).
 */
const documento = z.string().trim().max(200).optional();

export const EsquemaActuacion = z.discriminatedUnion('accion', [
  z.object({ accion: z.literal('datos'), datos: EsquemaExpediente }),
  z.object({
    accion: z.literal('subsanacion'),
    postor,
    /** null: borra todo lo registrado de la subsanación. */
    notificada: fecha.nullish(),
    notificacion: documento,
    respuesta: z.enum(['presento', 'no_presento']).optional(),
    enPlazo: z.boolean().optional(),
    porSeace: z.boolean().optional(),
  }),
  z.object({
    accion: z.literal('composicion'),
    postor,
    decision: z.enum(['solicitar', 'no_solicitar']).nullable(),
    supuesto: z.enum(['sustancialmente_baja', 'prestacion_omitida', 'prestacion_insuficiente']).optional(),
    notificada: fecha.optional(),
    notificacion: documento,
  }),
  z.object({ accion: z.literal('presupuesto'), postor, confirmado: z.boolean(), documento: z.string().trim().max(200).optional() }),
  z.object({
    accion: z.literal('negociacion'),
    postor,
    respuesta: z.enum(['a_cuantia', 'sobre_cuantia', 'no_acepta', 'no_contesta']),
    monto: z.number().positive().max(1e12).optional(),
    documento,
    notificacion: documento,
  }),
  /** La revisión de prestaciones o condiciones del requerimiento (arts. 132.1 b y 167.1). */
  z.object({
    accion: z.literal('prestaciones'),
    postor,
    noObjecion: z.boolean(),
    puntajeIntacto: z.boolean(),
    sustento: documento,
    acta: z.string().trim().min(1).max(200),
    /** null: no hubo acuerdo. */
    monto: z.number().positive().max(1e12).nullable(),
    publicacion: documento,
  }),
  z.object({ accion: z.literal('siguiente'), postor }),
  /** Deshace lo registrado sobre la cuantía: presupuesto y negociación. */
  z.object({ accion: z.literal('rehacer_cuantia') }),
  z.object({ accion: z.literal('desempate'), postor: postor.nullable(), criterio: z.enum(['discapacidad', 'sorteo']).optional() }),
  z.object({
    accion: z.literal('decision'),
    postor,
    ficha: z.string().min(1).max(200),
    /** null: vuelve a dejarla por decidir. */
    resultado: z.enum(['cumple', 'subsanable', 'no_cumple']).nullable(),
    puntaje: z.number().min(0).max(100).optional(),
    fundamento: z.string().trim().max(2000).optional(),
  }),
  z.object({
    accion: z.literal('muestras'),
    postor,
    /** null: borra lo registrado. */
    resultado: z.enum(['cumple', 'no_cumple']).nullable(),
    documento: z.string().trim().max(200).optional(),
    fundamento: z.string().trim().max(2000).optional(),
  }),
  /** Corrige el nombre y los integrantes que se leyeron de la oferta. */
  z.object({
    accion: z.literal('identificacion'),
    postor,
    nombre: z.string().trim().min(2).max(300),
    consorcio: z.array(z.object({ nombre: z.string().trim().min(2).max(300), participacion: z.string().trim().max(20).optional() })).max(10).optional(),
  }),
]);
export type Actuacion = z.infer<typeof EsquemaActuacion>;

export interface ResultadoDelExpediente {
  version?: string;
  bases: LecturaBases;
  postores: ResultadoPostor[];
  finales?: EtapasFinales;
  rondas?: DatosActa['rondas'];
  expediente?: DatosDelExpediente | null;
  acta?: string;
  [clave: string]: unknown;
}

/** No se puede registrar: el mensaje es para quien evalúa. */
export class ActuacionRechazada extends Error {}

function fichaDeMuestras(d: DecisionDelComite): FichaRequisito {
  return {
    id: ID_MUESTRAS,
    requisito: 'Evaluación de las muestras físicas',
    reglaBases: 'La presentación de muestras, con el método y los criterios de revisión que establecen las Bases.',
    documentoPresentado: d.documento ?? 'Muestras entregadas por el postor',
    evidencia: d.documento ? [{ documento: d.documento, cita: '' }] : [],
    hallazgo: `${d.fundamento}${d.documento ? ` (${d.documento})` : ''}`,
    naturalezaDefecto: d.resultado === 'cumple' ? 'ninguno' : 'sustancial',
    subsanable: false,
    jurisprudencia: [],
    resultado: d.resultado,
    confianza: 'alta',
    verificada: true,
    contrastada: true,
  };
}

/** El postor con el nombre y los integrantes corregidos, también en lo que ya se consultó de él. */
function conIdentificacion(p: ResultadoPostor, nombre: string, consorcio: NonNullable<ResultadoPostor['consorcio']>, ahora: Date): ResultadoPostor {
  const antes = p.consorcio?.length ? p.consorcio.map((c) => c.nombre) : [p.postor];
  const despues = consorcio.length ? consorcio.map((c) => c.nombre) : [nombre];
  // Por su lugar en la lista solo si son los mismos corregidos; si entró o
  // salió alguno, solo se conserva lo de quien sigue con su nombre.
  const mismos = antes.length === despues.length;
  const nuevo = (n: string) => (despues.includes(n) ? n : mismos ? despues[antes.indexOf(n)] : undefined);
  const renombrar = <T extends { nombre: string }>(xs?: T[]) => xs?.flatMap((x) => (nuevo(x.nombre) ? [{ ...x, nombre: nuevo(x.nombre)! }] : []));
  const proveedores = renombrar(p.proveedores);
  return {
    ...p,
    postor: nombre,
    consorcio: consorcio.length ? consorcio : undefined,
    proveedores: proveedores?.length ? proveedores : undefined,
    // La condición MYPE es de todos los integrantes: si cambiaron, se vuelve a constatar.
    remype: p.remype && mismos ? { ...p.remype, sujetos: renombrar(p.remype.sujetos)! } : undefined,
    bonificacion: p.bonificacion ? { ...p.bonificacion, domicilios: renombrar(p.bonificacion.domicilios) } : undefined,
    correccion: { antes: p.correccion?.antes ?? p.postor, fecha: ahora.toISOString() },
  };
}

/** Las fichas con lo que decidió el comité, siempre desde lo que dejó el análisis. */
function conDecisiones(p: ResultadoPostor, decisiones: Record<string, DecisionDelComite>): ResultadoPostor {
  const { decisiones: _d, antesDeDecidir, ...resto } = p;
  const base: ResultadoPostor = antesDeDecidir ? { ...resto, ...antesDeDecidir } : resto;
  if (Object.keys(decisiones).length === 0) return base;
  const fichas: Record<string, FichaRequisito> = {};
  for (const f of base.etapas.flatMap((e) => e.fichas)) {
    const d = decisiones[f.id];
    if (!d) continue;
    fichas[f.id] = {
      ...f,
      resultado: d.resultado,
      items: f.items?.map((i) => (i.resultado === 'revision_humana' ? { ...i, resultado: d.resultado } : i)),
      subsanable: d.resultado === 'subsanable',
      ...(typeof d.puntaje === 'number' ? { puntaje: d.puntaje } : {}),
      confianza: 'alta',
      hallazgo: `Decisión de quien evalúa: ${d.fundamento} (Lo que advirtió el análisis: ${f.hallazgo})`,
    };
  }
  // Las muestras no salen de la oferta: su requisito lo añade quien evalúa.
  const m = decisiones[ID_MUESTRAS];
  const conMuestras = m
    ? { ...base, etapas: base.etapas.map((e) => (e.etapa === 'admision' && !e.omitida ? { ...e, fichas: [...e.fichas, fichaDeMuestras(m)] } : e)) }
    : base;
  return {
    ...aplicarRevision(conMuestras, { fichas, cambios: [], causa: 'por decisión de quien evalúa' }),
    decisiones,
    antesDeDecidir: { etapas: base.etapas, puntajeTecnico: base.puntajeTecnico, resultadoFinal: base.resultadoFinal },
  };
}

/** El resultado con la actuación registrada y todo lo que depende de ella recalculado. */
export function aplicarActuacion(previo: ResultadoDelExpediente, a: Actuacion, ahora = new Date(), textoBases?: string | null): ResultadoDelExpediente {
  let { postores, expediente, rondas } = previo;
  const cambiar = (nombre: string, f: (p: ResultadoPostor) => ResultadoPostor) => {
    if (!postores.some((p) => p.postor === nombre)) throw new ActuacionRechazada(`No hay un postor «${nombre}» en esta evaluación.`);
    postores = postores.map((p) => (p.postor === nombre ? f(p) : p));
  };
  const negociacion = previo.finales?.negociacion;
  const cuantia = basesDelExpediente(previo.bases, expediente).procedimiento.cuantiaMonto;
  const conCuantiaSuperada = (nombre: string) => {
    if (negociacion?.postor !== nombre) throw new ActuacionRechazada('La oferta de ese postor no está pendiente por superar la cuantía.');
  };

  switch (a.accion) {
    case 'datos':
      // Dónde empieza el pliego y de qué subetapa es lo fija la creación, no el formulario.
      expediente = { ...a.datos, pliegoDesde: expediente?.pliegoDesde, subetapa: expediente?.subetapa, precalificacion: expediente?.precalificacion };
      break;
    case 'subsanacion':
      cambiar(a.postor, (p) => {
        if (a.notificada === null) return { ...p, subsanacion: undefined };
        const { accion: _a, postor: _p, ...s } = a;
        return { ...p, subsanacion: { ...s, notificada: a.notificada ?? undefined, notificacion: a.notificacion || undefined } };
      });
      break;
    case 'composicion':
      if (!previo.finales?.rechazo.some((r) => r.postor === a.postor)) throw new ActuacionRechazada('La oferta de ese postor no está por debajo de la cuantía.');
      if (a.decision === 'solicitar' && !a.supuesto) throw new ActuacionRechazada('Indica por qué supuesto del numeral 132.5 se pide el detalle.');
      cambiar(a.postor, (p) => ({
        ...p,
        composicion: a.decision ? { decision: a.decision, ...(a.decision === 'solicitar' ? { supuesto: a.supuesto, notificada: a.notificada, notificacion: a.notificacion || undefined } : {}) } : undefined,
      }));
      break;
    case 'presupuesto':
      conCuantiaSuperada(a.postor);
      cambiar(a.postor, (p) => ({
        ...p,
        presupuesto: { monto: p.montoNegociado?.monto ?? p.ofertaEconomica!.monto, confirmado: a.confirmado, documento: a.documento || undefined },
      }));
      break;
    case 'negociacion':
      conCuantiaSuperada(a.postor);
      cambiar(a.postor, (p) => {
        const reduccion = { respuesta: a.respuesta, documento: a.documento || undefined, notificacion: a.notificacion || undefined };
        // Que no acepte no cierra la negociación: falta revisar las prestaciones.
        if (a.respuesta === 'no_acepta' || a.respuesta === 'no_contesta') return { ...p, reduccion, montoNegociado: undefined, prestaciones: undefined };
        const ofertado = p.ofertaEconomica!.monto;
        if (!a.monto) throw new ActuacionRechazada('Escribe el nuevo monto de la oferta.');
        if (a.monto >= ofertado) throw new ActuacionRechazada(`El monto reducido tiene que ser menor que ${enSoles(ofertado)}.`);
        if (cuantia && a.monto > cuantia !== (a.respuesta === 'sobre_cuantia'))
          throw new ActuacionRechazada(`${enSoles(a.monto)} ${a.monto > cuantia ? 'supera' : 'no supera'} la cuantía (${enSoles(cuantia)}): no coincide con la respuesta elegida.`);
        return { ...p, reduccion, prestaciones: undefined, montoNegociado: { monto: a.monto, fundamento: `La reducción consta en ${a.documento || 'el documento que presentó el postor'}.` } };
      });
      break;
    case 'prestaciones':
      conCuantiaSuperada(a.postor);
      if (negociacion?.estado !== 'por_revisar') throw new ActuacionRechazada('Primero se registra la respuesta del postor a la reducción de su precio.');
      cambiar(a.postor, (p) => {
        const prestaciones = { noObjecion: a.noObjecion, puntajeIntacto: a.puntajeIntacto, sustento: a.sustento || undefined, acta: a.acta, monto: a.monto ?? undefined, publicacion: a.publicacion || undefined };
        if (a.monto === null) {
          const motivo = p.montoNegociado ? ('sin_recursos' as const) : p.reduccion?.respuesta === 'no_contesta' ? ('no_contesta' as const) : ('no_acepta' as const);
          return { ...p, prestaciones, negociacionCerrada: { motivo } };
        }
        if (!a.noObjecion) throw new ActuacionRechazada('Sin la no objeción del área usuaria no se pueden reducir prestaciones ni condiciones.');
        if (!a.puntajeIntacto) throw new ActuacionRechazada('No se puede acordar una reducción que altere los aspectos que otorgaron puntaje técnico.');
        const previo = p.montoNegociado?.monto ?? p.ofertaEconomica!.monto;
        if (a.monto >= previo) throw new ActuacionRechazada(`El monto pactado tiene que ser menor que ${enSoles(previo)}.`);
        return {
          ...p,
          prestaciones,
          montoNegociado: {
            monto: a.monto,
            fundamento: `Se redujeron prestaciones o condiciones del requerimiento, con la no objeción del área usuaria${a.sustento ? ` (${a.sustento})` : ''} y sin alterar los aspectos que otorgaron puntaje técnico. Consta en ${a.acta}.`,
          },
        };
      });
      break;
    case 'siguiente':
      conCuantiaSuperada(a.postor);
      if (negociacion?.estado !== 'sin_recursos') throw new ActuacionRechazada('Antes de pasar al siguiente postor hay que agotar la negociación con este.');
      cambiar(a.postor, (p) => ({ ...p, negociacionCerrada: { motivo: 'sin_recursos' } }));
      break;
    case 'rehacer_cuantia':
      postores = postores.map(({ presupuesto: _p, montoNegociado: _m, negociacionCerrada: _n, reduccion: _r, prestaciones: _s, ...p }) => p);
      break;
    case 'desempate':
      postores = postores.map(({ desempate: _d, ...p }) => p);
      if (a.postor) {
        const empatados = previo.finales?.buenaPro.empate ?? [];
        const yaGano = previo.postores.some((p) => p.desempate);
        if (!empatados.includes(a.postor) && !yaGano) throw new ActuacionRechazada('Ese postor no está empatado en el primer lugar.');
        if (!a.criterio) throw new ActuacionRechazada('Indica cómo se resolvió el empate.');
        if (a.criterio === 'discapacidad' && previo.finales?.perfil?.clase === 'comparacion_precios') throw new ActuacionRechazada('En comparación de precios el empate se resuelve por sorteo (art. 98.3).');
        const criterio = a.criterio;
        cambiar(a.postor, (p) => ({ ...p, desempate: { criterio } }));
      }
      break;
    case 'decision':
      cambiar(a.postor, (p) => {
        // El impedimento se aplica encima de lo evaluado: se quita, se
        // decide y se vuelve a aplicar.
        const limpio = sinImpedimento(p);
        const original = (limpio.antesDeDecidir?.etapas ?? limpio.etapas).flatMap((e) => (e.omitida ? [] : e.fichas.map((f) => ({ f, etapa: e.etapa })))).find((x) => x.f.id === a.ficha);
        if (!original || original.f.resultado !== 'revision_humana' || a.ficha === ID_IMPEDIMENTO) throw new ActuacionRechazada('Ese requisito no está pendiente de tu decisión.');
        const decisiones = { ...(limpio.decisiones ?? {}) };
        if (!a.resultado) delete decisiones[a.ficha];
        else {
          if (!a.fundamento || a.fundamento.length < 10) throw new ActuacionRechazada('Escribe el fundamento de la decisión: va al acta.');
          const maximo = original.f.puntajeMaximo;
          if (original.etapa === 'evaluacion') {
            if (typeof a.puntaje !== 'number') throw new ActuacionRechazada('Escribe el puntaje del factor.');
            if (typeof maximo === 'number' && a.puntaje > maximo) throw new ActuacionRechazada(`El puntaje máximo de este factor es ${maximo}.`);
          }
          // Lo que quita algo al postor se motiva de verdad (César, 30/12/2026).
          const reparo = quitaAlgo({ resultado: a.resultado, puntaje: a.puntaje }, maximo) ? reparoDelFundamento(a.fundamento, original.f.requisito) : null;
          if (reparo) throw new ActuacionRechazada(reparo);
          decisiones[a.ficha] = {
            resultado: a.resultado,
            ...(original.etapa === 'evaluacion' ? { puntaje: a.resultado === 'no_cumple' ? 0 : a.puntaje } : {}),
            fundamento: a.fundamento,
            fecha: ahora.toISOString(),
          };
        }
        return aplicarImpedimento(conDecisiones(limpio, decisiones), ahora);
      });
      break;
    case 'muestras':
      cambiar(a.postor, (p) => {
        const limpio = sinImpedimento(p);
        const previas = limpio.decisiones ?? {};
        const admision = (limpio.antesDeDecidir?.etapas ?? limpio.etapas).find((e) => e.etapa === 'admision');
        if (!admision || admision.omitida) throw new ActuacionRechazada('La oferta de ese postor no pasó por la admisión.');
        // Una segunda evaluación deja firme lo decidido antes de ella.
        if (admision.fichas.some((f) => f.id === ID_MUESTRAS)) throw new ActuacionRechazada('El resultado de las muestras quedó firme con la segunda evaluación.');
        const decisiones = { ...previas };
        if (!a.resultado) delete decisiones[ID_MUESTRAS];
        else {
          if (!a.fundamento || a.fundamento.length < 10) throw new ActuacionRechazada('Escribe qué concluyó la evaluación de las muestras: va al acta.');
          const reparo = a.resultado === 'no_cumple' ? reparoDelFundamento(a.fundamento) : null;
          if (reparo) throw new ActuacionRechazada(reparo);
          decisiones[ID_MUESTRAS] = { resultado: a.resultado, fundamento: a.fundamento, documento: a.documento || undefined, fecha: ahora.toISOString() };
        }
        return aplicarImpedimento(conDecisiones(limpio, decisiones), ahora);
      });
      break;
    case 'identificacion': {
      const igual = (x: string, y: string) => x.trim().toLowerCase() === y.trim().toLowerCase();
      if (postores.some((p) => p.postor !== a.postor && igual(p.postor, a.nombre))) throw new ActuacionRechazada(`Ya hay otro postor llamado «${a.nombre}».`);
      const consorcio = a.consorcio ?? [];
      if (consorcio.length === 1) throw new ActuacionRechazada('Un consorcio tiene al menos dos integrantes.');
      if (consorcio.some((x, i) => consorcio.some((y, k) => k > i && igual(x.nombre, y.nombre)))) throw new ActuacionRechazada('Hay un integrante repetido.');
      cambiar(a.postor, (p) => aplicarImpedimento(conIdentificacion(p, a.nombre, consorcio, ahora), ahora));
      // El postor se reconoce por su nombre en lo demás que se guardó de él.
      const n = (x: string) => (x === a.postor ? a.nombre : x);
      rondas = rondas?.map((r) => ({
        ...r,
        noSubsanaron: r.noSubsanaron?.map(n),
        documentos: r.documentos?.map((d) => ({ ...d, postor: n(d.postor) })),
        cambios: r.cambios.map((c) => ({ ...c, postor: n(c.postor) })),
      }));
      break;
    }
  }

  // `recalcular` modifica los postores: se trabaja sobre copias.
  postores = postores.map((p) => ({ ...p }));
  const bases = basesDelExpediente(previo.bases, expediente);
  // La cuantía decide si el 10 % por colindancia entra en el tope (75.6): el
  // procedimiento se vuelve a leer del texto guardado de las Bases.
  const perfil =
    a.accion === 'datos' && textoBases && previo.finales?.perfil && a.datos.cuantia !== previo.expediente?.cuantia
      ? perfilDelProcedimiento(bases, textoBases)
      : previo.finales?.perfil;
  const finales = previo.finales ? recalcular(postores, bases, { ...previo.finales, perfil }) : undefined;
  const acta = construirActa({ bases, postores, finales, rondas, expediente });
  return { ...previo, postores, finales, expediente, ...(rondas ? { rondas } : {}), acta };
}

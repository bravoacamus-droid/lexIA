/**
 * Lo que se guarda de cada verificación de fichas.
 *
 * César, propuesta v4 (14/12/2026): por cada ítem se deja constancia de qué
 * se buscó, en qué fuente, cuándo (hora de Lima), qué versión y resolución
 * se encontró, y qué decidió la persona con su sustento. Si cambia el ítem,
 * lo anterior pasa al historial y se vuelve a consultar (R40).
 */
import { z } from 'zod';
import { DemandaSchema } from '../demanda';
import { FUENTES } from './expediente';

const corto = (n: number) => z.string().max(n);

/** Sale como enlace en la pantalla: lo que no sea una dirección web se quita. */
const enlace = z
  .string()
  .max(900)
  .transform((v): string | undefined => (/^https?:\/\//i.test(v) ? v : undefined));

export const CandidataSchema = z.object({
  id: corto(400),
  nombre: corto(600),
  detalle: corto(900).optional(),
  version: corto(20).optional(),
  resolucion: corto(200).optional(),
  resolucionUrl: enlace.optional(),
  url: enlace.optional(),
  publicada: corto(40).optional(),
  vigenteDesde: corto(40).optional(),
  vigente: z.boolean(),
  cubso: corto(40).optional(),
  organismo: corto(200).optional(),
  /** Cuántas fichas-producto ofertadas hay, en el catálogo. */
  cantidad: z.number().int().nonnegative().optional(),
});
export type Candidata = z.infer<typeof CandidataSchema>;

export const ResultadoSchema = z.object({
  /** `manual`: la fuente no se puede consultar sola y la mira la persona. */
  estado: z.enum(['candidatas', 'sin_candidatas', 'manual', 'error']),
  candidatas: z.array(CandidataSchema).max(12),
  /** En ISO; la pantalla la enseña en hora de Lima. */
  consultadoEn: corto(40),
  buscado: corto(300).optional(),
  nota: corto(600).optional(),
  url: enlace.optional(),
});
export type ResultadoDeFuente = z.infer<typeof ResultadoSchema>;

export const DecisionSchema = z.object({
  decision: z.enum(['total', 'parcial', 'sin_coincidencia', 'no_corresponde', 'pendiente']),
  ficha: CandidataSchema.optional(),
  sustento: corto(1500).optional(),
  fecha: corto(40),
});
export type DecisionDeFuente = z.infer<typeof DecisionSchema>;

const porFuente = <T extends z.ZodTypeAny>(s: T) =>
  z.object({ FH: s.optional(), FT: s.optional(), DIC: s.optional(), CEAM: s.optional() });

export const ItemSchema = z.object({
  id: corto(40),
  nombre: corto(400),
  cantidad: corto(60),
  unidad: corto(80),
  cubso: corto(40).optional(),
  /** Con qué se calculó la cantidad, si se pidió ayuda (`demanda.ts`). */
  demanda: DemandaSchema.optional(),
  resultados: porFuente(ResultadoSchema),
  decisiones: porFuente(DecisionSchema),
  /** Con qué datos se consultó: si ya no coinciden, hay que repetirla. */
  consultadoCon: corto(1200).optional(),
});
export type ItemDeFichas = z.infer<typeof ItemSchema>;

export const ExpedienteSchema = z.object({
  via: z.enum(['menor', 'seleccion', 'catalogo']).nullable(),
  objeto: z.enum(['bienes', 'servicios', 'consultoria', 'consultoria_obra', 'obras']).nullable(),
  tipo: corto(10).nullable(),
  que: corto(3000),
  paraQue: corto(2000),
  resultado: corto(2000),
  area: corto(300),
  monto: corto(60),
  lugar: corto(500),
  plazo: corto(300),
  detalle: corto(2000),
  respuesta: corto(800),
  /** La prestación de `prestaciones.ts` (prototipo v5 de César). Los anteriores no la tienen. */
  prestacion: corto(10).nullish(),
  /** Los datos que pide esa prestación, por su nombre. */
  datos: z.record(corto(120), corto(900)).refine((d) => Object.keys(d).length <= 20).optional(),
  /** Cómo va cada validación de la prestación. Es control interno: no sale en el documento. */
  validaciones: z.record(corto(220), z.enum(['confirmado', 'observado'])).refine((d) => Object.keys(d).length <= 20).optional(),
  evidencia: corto(2000).optional(),
  items: z.array(ItemSchema).max(30),
  historial: z
    .array(
      z.object({
        item: corto(400),
        fuente: z.enum(FUENTES),
        decision: DecisionSchema,
        motivo: corto(300),
        fecha: corto(40),
      }),
    )
    .max(120),
});
export type Expediente = z.infer<typeof ExpedienteSchema>;

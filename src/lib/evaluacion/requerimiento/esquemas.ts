/**
 * Validación (zod) de lo que manda la pantalla de observaciones del
 * requerimiento. Las formas son las del contrato (`observaciones.ts`).
 */
import { z } from 'zod';

const texto = (max: number) => z.string().max(max);

export const UbicacionZ = z.object({
  pagina: texto(120),
  capitulo: texto(200),
  numeral: texto(120),
  literal: texto(120),
});

export const SolicitudZ = z.enum(['modificar', 'suprimir', 'ampliar', 'precisar', 'incorporar']);
export const SeveridadZ = z.enum(['critico', 'alto', 'medio', 'bajo']);

const CamposSueltosZ = z.object({
  /** César, doc 24 (14/12/2026): una consulta no lleva propuesta de modificación. */
  tipo: z.enum(['observacion', 'consulta']).optional(),
  titulo: z.string().trim().min(3).max(200),
  severidad: SeveridadZ,
  categoria: texto(60).default('otro'),
  ubicacion_detalle: UbicacionZ,
  extracto_literal: texto(4000),
  descripcion: z.string().trim().min(10).max(4000),
  solicitud: SolicitudZ,
  recomendacion: z.string().trim().max(4000),
  marco_normativo: texto(1000).optional(),
});

const conPropuesta = (c: { tipo?: string; recomendacion?: string }) => c.tipo === 'consulta' || c.recomendacion === undefined || c.recomendacion.length >= 5;
const FALTA_LO_QUE_SE_PIDE = { message: 'Escribe lo que se pide.', path: ['recomendacion'] };

export const CamposZ = CamposSueltosZ.refine(conPropuesta, FALTA_LO_QUE_SE_PIDE);

export const CamposParcialesZ = CamposSueltosZ.partial().refine(conPropuesta, FALTA_LO_QUE_SE_PIDE);

const FuenteZ = z.object({
  tipo: texto(40),
  numero: texto(300),
  documentId: z.string().uuid(),
  // Criterio y su frase textual (`cita-textual.ts`).
  criterio: texto(1200),
});

const DiscrepanciaZ = z.object({
  punto: texto(300),
  criterios: z
    .array(
      z.object({
        tipo: texto(40),
        numero: texto(300),
        documentId: z.string().uuid(),
        postura: z.enum(['observa', 'permite']),
        sostiene: texto(500),
        cita: texto(400),
        hechos: texto(500).optional(),
        fundamento: texto(20).optional(),
        pertinencia: texto(500).optional(),
        fecha: texto(10).optional(),
        regimenAnterior: z.boolean().optional(),
      }),
    )
    .min(2)
    .max(6),
  aplicable: texto(300).optional(),
  razon: z.enum(['regimen', 'objeto', 'etapa', 'hechos', 'vinculante', 'jerarquia', 'norma_vigente']).optional(),
  explicacion: texto(1200),
});

export const ContrasteZ = z.object({
  veredicto: z.enum(['compatible', 'compatible_con_condiciones', 'incompatible', 'evidencia_insuficiente']),
  explicacion: texto(2000),
  fuentes: z.array(FuenteZ).max(12),
  discrepancia: DiscrepanciaZ.optional(),
  propuesta: z.object({
    titulo: texto(200),
    descripcion: texto(4000),
    recomendacion: texto(4000),
    solicitud: SolicitudZ,
  }),
  en: texto(40),
});

/**
 * Los datos del informe con que la DEC remite las observaciones (César,
 * doc 24, 14/12/2026). Todos opcionales: lo que falta sale entre corchetes.
 */
export const DatosDelInformeZ = z
  .object({
    numero: texto(20),
    siglas: texto(80),
    dirigidoA: texto(200),
    cargoDelDestinatario: texto(200),
    remitente: texto(200),
    cargoDelRemitente: texto(200),
    entidad: texto(200),
    areaUsuaria: texto(200),
    referencia: texto(300),
    ciudad: texto(80),
    fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  })
  .partial();

export const CaratulaZ = z.object({
  entidad: texto(200).optional(),
  dirigidoA: texto(200).optional(),
  elaboradoPor: texto(200).optional(),
  referencia: texto(200).optional(),
  fecha: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

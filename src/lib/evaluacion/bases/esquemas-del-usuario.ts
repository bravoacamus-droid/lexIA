/**
 * Lo que aceptan las rutas de «Editar propuesta» y «Añadir consulta» de
 * la evaluación de bases (`del-usuario.ts`).
 */
import { z } from 'zod';

const texto = (max: number) => z.string().max(max);

export const CamposEditablesZ = z.object({
  titulo: texto(300).refine((t) => t.trim().length >= 3, 'El título es muy corto.'),
  severidad: z.enum(['critico', 'alto', 'medio', 'bajo']),
  // El análisis por partes de los controles propios pasa de 4 000 (documento 25).
  analisis: texto(12_000),
  paraLaEntidad: texto(6_000),
  tipoDeSolicitud: z.enum(['consulta', 'observacion']),
  solicitud: texto(6_000),
});

export const CamposParcialesZ = CamposEditablesZ.partial();

export const PropiaZ = CamposEditablesZ.extend({
  seccion: texto(300).min(1),
  numeral: texto(60),
  pagina: texto(20),
  enLasBases: texto(4_000),
  norma: texto(1_000),
}).refine((d) => d.solicitud.trim().length >= 10 || d.paraLaEntidad.trim().length >= 10, {
  message: 'Escribe la consulta, la solicitud o qué corregir.',
});

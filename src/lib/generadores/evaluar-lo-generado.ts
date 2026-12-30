/**
 * Con qué se evalúa un requerimiento que se acaba de generar: lo que la
 * ventana de «Nueva evaluación» pregunta y aquí ya se sabe por el formato.
 *
 * Prueba sin red: `scripts/pruebas/evaluar-lo-generado.ts`.
 */
import type { PlantillaRequerimiento } from './plantilla-tipos';
import { tipoDePlantilla } from './rutas';

export type ObjetoAEvaluar = 'bienes' | 'servicios' | 'consultoria_obras' | 'obras';

export interface LoGenerado {
  archivo: { name: string; path: string; size: number };
  titulo: string;
  objeto: ObjetoAEvaluar;
  /** `null` en catálogo electrónico: el evaluador no lo distingue y se pregunta. */
  regimen: 'menor_8uit' | 'seleccion' | null;
}

export function paraEvaluar(p: Pick<PlantillaRequerimiento, 'id' | 'objeto'>): Pick<LoGenerado, 'objeto' | 'regimen'> {
  const via = tipoDePlantilla(p.id)?.via;
  return {
    // La consultoría en general es un servicio (Reglamento); la de obras va aparte.
    objeto: p.objeto === 'consultoria_general' ? 'servicios' : p.objeto,
    regimen: via === 'menor' ? 'menor_8uit' : via === 'seleccion' ? 'seleccion' : null,
  };
}

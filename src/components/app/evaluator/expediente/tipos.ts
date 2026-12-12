import type { EtapasFinales } from '@/lib/evaluacion/economica';
import type { ResultadoPostor } from '@/lib/evaluacion/etapas';
import type { DatosDelExpediente } from '@/lib/evaluacion/expediente';
import type { LecturaBases } from '@/lib/evaluacion/motor';

export interface RondaGuardada {
  numero: number;
  fecha: string;
  noSubsanaron?: string[];
  cambios: Array<{ postor: string; cambios: string[] }>;
}

export interface ResultadoEtapas {
  bases: LecturaBases;
  postores: ResultadoPostor[];
  transcritas?: string[];
  ilegibles?: Array<{ nombre: string; motivo: string }>;
  /** Etapas 4 a 7, desde octubre de 2026 (`economica.ts`). */
  finales?: EtapasFinales;
  /** Archivos que eran otro tomo de una oferta y se evaluaron junto con ella. */
  tomos?: Array<{ archivo: string; postor: string }>;
  /** Segundas evaluaciones (subsanación, rechazo, negociación). */
  rondas?: RondaGuardada[];
  /** Datos del expediente (12/12/2026); las anteriores no lo tienen. */
  expediente?: DatosDelExpediente | null;
  /** Si falló la última segunda evaluación. */
  errorRonda?: { motivo: string };
}

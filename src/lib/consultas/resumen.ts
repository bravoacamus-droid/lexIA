/** Un pliego en una línea, para las listas y las ventanas que lo eligen. */
import { denominacionDe, nomenclaturaDe } from './incorporar';

export const COLUMNAS_RESUMEN =
  'id, cara, procedimiento, numero_procedimiento, objeto, entidad, referencia_bases, created_at, updated_at, eliminado_en, entradas_consulta(revisada_en)';

export interface FilaDeResumen {
  id: string;
  cara: 'formulacion' | 'absolucion';
  procedimiento: string;
  numero_procedimiento: string;
  objeto: string;
  entidad: string | null;
  referencia_bases: string | null;
  created_at: string;
  updated_at: string;
  eliminado_en: string | null;
  entradas_consulta: Array<{ revisada_en: string | null }> | null;
}

export function resumenDePliego(p: FilaDeResumen) {
  const encabezado = { procedimiento: p.procedimiento ?? '', numeroProcedimiento: p.numero_procedimiento ?? '', objeto: p.objeto ?? '' };
  const registros = p.entradas_consulta ?? [];
  return {
    id: p.id,
    cara: p.cara,
    denominacion: denominacionDe(encabezado),
    nomenclatura: nomenclaturaDe(encabezado),
    entidad: p.entidad ?? '',
    referencia: p.referencia_bases ?? '',
    registros: registros.length,
    revisados: registros.filter((r) => r.revisada_en).length,
    creado: p.created_at,
    actualizado: p.updated_at,
    eliminadoEn: p.eliminado_en,
  };
}

export type ResumenCompleto = ReturnType<typeof resumenDePliego>;

/**
 * Lectura y escritura de los pliegos de consultas.
 *
 * Las filas de la base y los tipos del dominio no tienen la misma forma
 * —la base usa `snake_case` y guarda el cuerpo en `jsonb`—, así que la
 * traducción vive aquí y no repartida por cada ruta.
 */
import { createClient } from '@/lib/supabase/server';
import { conApartados } from '@/lib/consultas/apartados';
import type { FilaImportada } from '@/lib/consultas/importar';
import type {
  Absolucion,
  AvisoDeCita,
  Decision,
  Formulacion,
  Pliego,
  PrecisionDeLaEntidad,
  TipoFormulacion,
  Tramo,
} from '@/lib/consultas/tipos';

export type CaraDelPliego = 'formulacion' | 'absolucion';

export interface PliegoGuardado extends Pliego {
  id: string;
  cara: CaraDelPliego;
  status: 'draft' | 'listo' | 'presentado';
  basesNombre: string | null;
  actualizado: string;
  creado: string;
  /** En la papelera desde (0096). */
  eliminadoEn: string | null;
  /** Si el texto de las bases ya está en el pliego (0099). */
  conBases: boolean;
  /** El informe del área usuaria con que se contrasta cada absolución (0098). */
  informe?: { nombre: string; caracteres: number } | null;
}

interface FilaPliego {
  id: string;
  cara: CaraDelPliego;
  procedimiento: string;
  numero_procedimiento: string;
  objeto: string;
  participante: string;
  entidad: string | null;
  referencia_bases: string | null;
  bases_nombre: string | null;
  informe_nombre: string | null;
  informe_area_usuaria: string | null;
  organo_evaluador: string | null;
  created_at: string;
  eliminado_en: string | null;
  status: 'draft' | 'listo' | 'presentado';
  updated_at: string;
}

export interface FilaEntrada {
  id: string;
  numero: number;
  tipo: TipoFormulacion;
  participante: string;
  tema: string;
  seccion: 'General' | 'Específica';
  numeral: string;
  literal: string;
  pagina: string;
  cuerpo: Tramo[] | null;
  norma_vulnerada: string;
  decision: Decision | null;
  fundamentos: Tramo[] | null;
  conclusion: string;
  precision_en_bases: string;
  avisos_formulacion: AvisoDeCita[] | null;
  avisos_absolucion: AvisoDeCita[] | null;
  registrada_en_seace: string | null;
  termino: string | null;
  precisiones: PrecisionDeLaEntidad[] | null;
  revisada_en: string | null;
  ruc: string | null;
  capitulo: string | null;
}

export const COLUMNAS_ENTRADA =
  'id, numero, tipo, participante, tema, seccion, numeral, literal, pagina, cuerpo, norma_vulnerada, decision, fundamentos, conclusion, precision_en_bases, avisos_formulacion, avisos_absolucion, registrada_en_seace, termino, precisiones, revisada_en, ruc, capitulo';

export function aFormulacion(f: FilaEntrada): Formulacion {
  return {
    id: f.id,
    numero: f.numero,
    tipo: f.tipo,
    participante: f.participante ?? '',
    tema: f.tema ?? '',
    ubicacion: {
      seccion: f.seccion,
      numeral: f.numeral,
      literal: f.literal,
      pagina: f.pagina,
      capitulo: f.capitulo ?? '',
    },
    ruc: f.ruc ?? '',
    revisadaEn: f.revisada_en ?? null,
    cuerpo: Array.isArray(f.cuerpo) ? f.cuerpo : [],
    normaVulnerada: f.norma_vulnerada ?? '',
    avisos: Array.isArray(f.avisos_formulacion) ? f.avisos_formulacion : [],
    registradaEnSeace: f.registrada_en_seace ?? null,
  };
}

function aAbsolucion(f: FilaEntrada): Absolucion | null {
  if (!f.decision && (!f.fundamentos || f.fundamentos.length === 0)) return null;
  return {
    id: f.id,
    numero: f.numero,
    decision: f.decision ?? 'no_acoge',
    fundamentos: Array.isArray(f.fundamentos) ? f.fundamentos : [],
    conclusion: f.conclusion ?? '',
    precisionEnBases: f.precision_en_bases ?? '',
    avisos: Array.isArray(f.avisos_absolucion) ? f.avisos_absolucion : [],
    termino: f.termino ?? '',
    precisiones: Array.isArray(f.precisiones) ? f.precisiones : [],
  };
}

/** Un pliego con todas sus entradas, o `null` si no es de quien pregunta. */
export async function leerPliego(id: string): Promise<PliegoGuardado | null> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: p } = await supabase
    .from('pliegos_consultas')
    .select(
      'id, cara, procedimiento, numero_procedimiento, objeto, participante, entidad, referencia_bases, bases_nombre, informe_nombre, informe_area_usuaria, organo_evaluador, status, created_at, updated_at, eliminado_en',
    )
    .eq('id', id)
    .eq('user_id', user.id)
    .maybeSingle();
  if (!p) return null;
  const fila = p as FilaPliego;

  const { data: e } = await supabase
    .from('entradas_consulta')
    .select(COLUMNAS_ENTRADA)
    .eq('pliego_id', id)
    .order('numero', { ascending: true });
  const entradas = (e ?? []) as FilaEntrada[];

  return {
    id: fila.id,
    cara: fila.cara,
    status: fila.status,
    basesNombre: fila.bases_nombre,
    actualizado: fila.updated_at,
    creado: fila.created_at,
    eliminadoEn: fila.eliminado_en ?? null,
    // El texto no viaja a la pantalla: puede pasar de 300 000 caracteres.
    conBases: !!fila.bases_nombre,
    informe: fila.informe_area_usuaria ? { nombre: fila.informe_nombre || 'Informe del área usuaria', caracteres: fila.informe_area_usuaria.length } : null,
    encabezado: {
      procedimiento: fila.procedimiento,
      numeroProcedimiento: fila.numero_procedimiento,
      objeto: fila.objeto,
      participante: fila.participante || undefined,
      entidad: fila.entidad ?? '',
      referenciaBases: fila.referencia_bases ?? '',
      organoEvaluador: fila.organo_evaluador ?? '',
    },
    // Lo que presenta un participante se absuelve tal como lo escribió; lo
    // que se formula aquí lleva los apartados del documento 32 de César.
    formulaciones: entradas.map(aFormulacion).map((f) => (fila.cara === 'formulacion' ? { ...f, cuerpo: conApartados(f.cuerpo, f.tipo) } : f)),
    absoluciones: entradas.map(aAbsolucion).filter((a): a is Absolucion => a !== null),
  };
}

/** El siguiente número libre del pliego. */
export async function siguienteNumero(pliegoId: string): Promise<number> {
  const supabase = createClient();
  const { data } = await supabase
    .from('entradas_consulta')
    .select('numero')
    .eq('pliego_id', pliegoId)
    .order('numero', { ascending: false })
    .limit(1)
    .maybeSingle();
  return ((data as { numero: number } | null)?.numero ?? 0) + 1;
}

/** ¿Es de quien pregunta? Devuelve el pliego al que pertenece la entrada. */
export async function pliegoDeLaEntrada(
  entradaId: string,
): Promise<{ pliegoId: string; cara: CaraDelPliego } | null> {
  const supabase = createClient();
  const { data } = await supabase
    .from('entradas_consulta')
    .select('pliego_id, pliegos_consultas!inner(cara)')
    .eq('id', entradaId)
    .maybeSingle();
  if (!data) return null;
  const d = data as unknown as {
    pliego_id: string;
    pliegos_consultas: { cara: CaraDelPliego } | Array<{ cara: CaraDelPliego }>;
  };
  const p = Array.isArray(d.pliegos_consultas) ? d.pliegos_consultas[0] : d.pliegos_consultas;
  return { pliegoId: d.pliego_id, cara: p?.cara ?? 'formulacion' };
}

/** Una fila lista para `insert`, venga de un archivo o de otro pliego. */
export function filaParaGuardar(pliegoId: string, f: FilaImportada) {
  return {
    pliego_id: pliegoId,
    numero: f.numero,
    tipo: f.tipo,
    participante: (f.participante ?? '').slice(0, 300),
    ruc: (f.ruc ?? '').slice(0, 11),
    tema: (f.tema ?? '').slice(0, 300),
    seccion: f.ubicacion.seccion,
    capitulo: (f.ubicacion.capitulo ?? '').slice(0, 60),
    numeral: f.ubicacion.numeral.slice(0, 60),
    literal: f.ubicacion.literal.slice(0, 40),
    pagina: f.ubicacion.pagina.slice(0, 20),
    cuerpo: f.cuerpo,
    norma_vulnerada: f.normaVulnerada.slice(0, 2000),
    ...(f.absolucion
      ? {
          decision: f.absolucion.decision,
          termino: f.absolucion.termino ?? '',
          fundamentos: f.absolucion.fundamentos,
          conclusion: f.absolucion.conclusion.slice(0, 4000),
          precision_en_bases: f.absolucion.precisionEnBases.slice(0, 8000),
        }
      : {}),
  };
}

/**
 * Los archivos originales de cada expediente: cuáles son, si todavía están y
 * el borrado a los 30 días (César, 28/12/2026; ver `plazo-originales.ts`).
 *
 * El borrado recorre el almacenamiento y no las tablas: así se van también
 * los que se subieron y nunca se llegaron a evaluar.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { BUCKET_DE_SUBIDAS, rutasAjenas } from './borrar-subidas';
import { agruparPartes, nombreDelOriginal, subidoEn, venceEn } from './plazo-originales';

export type DeQuien = 'evaluacion' | 'expediente' | 'pliego' | 'requerimiento';

export interface Original {
  nombre: string;
  /** Varias si el PDF se subió partido. */
  rutas: string[];
}

/** Las carpetas de lo que se sube para trabajar. Los adjuntos de soporte tienen sus propias reglas. */
export const CARPETAS_DE_ORIGINALES = ['evaluations', 'bases-audit', 'tdr-audit', 'expedientes', 'consultas', 'generador'];

export const carpetaDelPliego = (dueno: string, id: string) => `${dueno}/consultas/${id}`;
export const carpetaDelRequerimiento = (dueno: string, id: string) => `${dueno}/generador/${id}`;

const POR_PAGINA = 500;

interface Hallado {
  ruta: string;
  creado: number | null;
}

/** Todo lo que hay bajo una carpeta, con sus subcarpetas. */
export async function archivosBajo(admin: SupabaseClient, carpeta: string, hondo = 3): Promise<Hallado[]> {
  const salida: Hallado[] = [];
  for (let offset = 0; ; offset += POR_PAGINA) {
    const { data, error } = await admin.storage.from(BUCKET_DE_SUBIDAS).list(carpeta, { limit: POR_PAGINA, offset, sortBy: { column: 'name', order: 'asc' } });
    if (error) throw new Error(`No se pudo leer ${carpeta || 'el almacenamiento'}: ${error.message}`);
    for (const o of data ?? []) {
      const ruta = carpeta ? `${carpeta}/${o.name}` : o.name;
      // Las carpetas vienen sin id.
      if (o.id) salida.push({ ruta, creado: o.created_at ? Date.parse(o.created_at) : null });
      else if (hondo > 0) salida.push(...(await archivosBajo(admin, ruta, hondo - 1)));
    }
    if ((data ?? []).length < POR_PAGINA) return salida;
  }
}

interface FilaDeEvaluacion {
  bases_file_path: string | null;
  bases_partes: string[] | null;
  offer_files: Array<{ name?: string; path?: string | null; partes?: string[] | null }> | null;
  archivos?: Original[] | null;
}

/** Los de una evaluación: las bases (o el requerimiento), las ofertas y lo que llegó en una segunda evaluación. */
export function originalesDeEvaluacion(f: FilaDeEvaluacion): Original[] {
  const bases = f.bases_partes?.length ? f.bases_partes : f.bases_file_path ? [f.bases_file_path] : [];
  return [
    ...agruparPartes(bases).map((rutas) => ({ nombre: nombreDelOriginal(rutas[0]), rutas })),
    ...(f.offer_files ?? []).flatMap((o) => {
      const rutas = o.partes?.length ? o.partes : o.path ? [o.path] : [];
      return rutas.length ? [{ nombre: o.name || nombreDelOriginal(rutas[0]), rutas }] : [];
    }),
    ...(Array.isArray(f.archivos) ? f.archivos : []),
  ];
}

/** `null` si no existe, no es suyo o está en la papelera. `db` es el cliente de la sesión, con RLS. */
export async function originalesDe(db: SupabaseClient, admin: SupabaseClient, dueno: string, de: DeQuien, id: string): Promise<Original[] | null> {
  let lista: Original[];
  if (de === 'evaluacion') {
    const { data } = await db
      .from('evaluations')
      .select('bases_file_path, bases_partes, offer_files, archivos:progreso->archivos')
      .eq('id', id)
      .eq('user_id', dueno)
      .is('eliminada_en', null)
      .maybeSingle();
    if (!data) return null;
    lista = originalesDeEvaluacion(data as unknown as FilaDeEvaluacion);
  } else if (de === 'expediente') {
    const { data: suyo } = await db.from('expedientes').select('id').eq('id', id).eq('user_id', dueno).is('eliminado_en', null).maybeSingle();
    if (!suyo) return null;
    const { data } = await db.from('expediente_documentos').select('nombre, ruta').eq('expediente_id', id).not('ruta', 'is', null).order('created_at');
    lista = ((data ?? []) as Array<{ nombre: string; ruta: string }>).map((d) => ({ nombre: d.nombre, rutas: [d.ruta] }));
  } else {
    const consulta = de === 'pliego' ? db.from('pliegos_consultas').select('id').is('eliminado_en', null) : db.from('requerimientos_plantilla').select('id');
    const { data: suyo } = await consulta.eq('id', id).eq('user_id', dueno).maybeSingle();
    if (!suyo) return null;
    const carpeta = de === 'pliego' ? carpetaDelPliego(dueno, id) : carpetaDelRequerimiento(dueno, id);
    lista = (await archivosBajo(admin, carpeta)).map((a) => ({ nombre: nombreDelOriginal(a.ruta), rutas: [a.ruta] }));
  }
  // Las rutas vienen de la base y se firman con service role: solo las de su carpeta.
  return lista.filter((o) => o.rutas.length > 0 && rutasAjenas(dueno, o.rutas).length === 0);
}

/** Cuánto pesa, o `null` si falta alguna de sus partes. */
export async function pesoDelOriginal(admin: SupabaseClient, o: Original): Promise<number | null> {
  const pesos = await Promise.all(
    o.rutas.map(async (r) => {
      const { data } = await admin.storage.from(BUCKET_DE_SUBIDAS).info(r).catch(() => ({ data: null }));
      return data ? (data.size ?? 0) : null;
    }),
  );
  return pesos.some((p) => p === null) ? null : pesos.reduce<number>((s, p) => s + (p ?? 0), 0);
}

/** Guarda en su carpeta un archivo que llegó al servidor. Nunca lanza: lo pedido ya se hizo. */
export async function guardarOriginal(db: SupabaseClient, carpeta: string, archivo: File): Promise<void> {
  const limpio = archivo.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9._-]/g, '_');
  const { error } = await db.storage
    .from(BUCKET_DE_SUBIDAS)
    .upload(`${carpeta}/${Date.now()}-${limpio}`, archivo, { contentType: archivo.type || 'application/octet-stream', upsert: false })
    .catch((e: Error) => ({ error: e }));
  if (error) console.warn('[originales] no se guardó el archivo:', error.message);
}

/** Borra los que cumplieron su plazo. Lo que no alcance a borrar queda para mañana. */
export async function borrarOriginalesVencidos(
  admin: SupabaseClient,
  { ahora = Date.now(), plazoMs = 120_000 }: { ahora?: number; plazoMs?: number } = {},
): Promise<{ vencidos: number; borrados: number; error?: string }> {
  const fin = Date.now() + plazoMs;
  const r: { vencidos: number; borrados: number; error?: string } = { vencidos: 0, borrados: 0 };
  try {
    const usuarios: string[] = [];
    for (let offset = 0; ; offset += POR_PAGINA) {
      const { data, error } = await admin.storage.from(BUCKET_DE_SUBIDAS).list('', { limit: POR_PAGINA, offset });
      if (error) throw new Error(error.message);
      usuarios.push(...(data ?? []).filter((o) => !o.id).map((o) => o.name));
      if ((data ?? []).length < POR_PAGINA) break;
    }
    const cola = usuarios.flatMap((u) => CARPETAS_DE_ORIGINALES.map((c) => `${u}/${c}`));
    async function trabajador() {
      while (cola.length && Date.now() < fin) {
        const vencidos = (await archivosBajo(admin, cola.shift()!))
          .filter(({ ruta, creado }) => {
            const subido = subidoEn(ruta) ?? creado;
            return subido !== null && venceEn(subido) <= ahora;
          })
          .map((a) => a.ruta);
        r.vencidos += vencidos.length;
        for (let i = 0; i < vencidos.length; i += 100) {
          const { data, error } = await admin.storage.from(BUCKET_DE_SUBIDAS).remove(vencidos.slice(i, i + 100));
          if (error) r.error = error.message;
          r.borrados += data?.length ?? 0;
        }
      }
    }
    await Promise.all(Array.from({ length: 6 }, trabajador));
  } catch (e) {
    r.error = (e as Error).message;
  }
  return r;
}

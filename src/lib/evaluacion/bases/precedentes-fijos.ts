/**
 * Precedentes que un control propio cita siempre, si están en la
 * biblioteca.
 *
 * Se buscan por su número exacto en `normative_documents` (nunca con un
 * `ilike` sobre `normative_chunks`, que agota el tiempo y vuelve vacío). Si
 * un documento se retira de la biblioteca, deja de citarse.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { FuenteCitada } from './fuentes';

export type PrecedenteFijo = Omit<FuenteCitada, 'documentId'>;

export async function precedentesPorNumero(cliente: SupabaseClient, lista: PrecedenteFijo[]): Promise<FuenteCitada[]> {
  const { data, error } = await cliente
    .from('normative_documents')
    .select('id, number')
    .in(
      'number',
      lista.map((p) => p.numero),
    );
  if (error) {
    console.error('[bases] precedentes fijos:', error.message);
    return [];
  }
  const porNumero = new Map(((data ?? []) as Array<{ id: string; number: string }>).map((d) => [d.number, d.id]));
  return lista.filter((p) => porNumero.has(p.numero)).map((p) => ({ ...p, documentId: porNumero.get(p.numero)! }));
}

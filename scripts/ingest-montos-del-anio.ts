#!/usr/bin/env tsx
/**
 * Carga en la biblioteca las normas que fijan los montos de cada año: el
 * artículo 14 de la Ley de Presupuesto y el decreto de la UIT
 * (`src/lib/normativa/montos-del-anio.ts`).
 *
 * Solo el artículo, no la ley entera: son noventa páginas de partidas que
 * entrarían a competir con las normas de contrataciones en cada búsqueda.
 *
 *   npx tsx scripts/ingest-montos-del-anio.ts            # solo muestra lo que haría
 *   npx tsx scripts/ingest-montos-del-anio.ts --escribir # escribe en PRODUCCIÓN
 *
 * Idempotente: el documento que ya está, por su número, se omite. Si algo
 * falla a mitad, el documento se retira para no dejarlo sin texto buscable.
 */
import { config } from 'dotenv';
config({ path: '.env.local', override: true });
import { createClient } from '@supabase/supabase-js';
import { MONTOS } from '../src/lib/normativa/montos-del-anio';

const ESCRIBIR = process.argv.includes('--escribir');
const limpio = (n: string) => (process.env[n] ?? '').trim().replace(/[\r\n"']/g, '');

async function vector(texto: string): Promise<number[]> {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent?key=${limpio('GOOGLE_GENERATIVE_AI_API_KEY')}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'models/gemini-embedding-001', content: { parts: [{ text: texto }] }, taskType: 'RETRIEVAL_DOCUMENT', outputDimensionality: 1024 }),
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return ((await res.json()) as { embedding: { values: number[] } }).embedding.values;
}

async function main() {
  const db = createClient(limpio('NEXT_PUBLIC_SUPABASE_URL'), limpio('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
  const normas = Object.values(MONTOS).flatMap((m) => [
    ...(m.topes?.norma ? [{ ...m.topes.norma, tipo: 'ley' }] : []),
    ...(m.uit?.norma ? [{ ...m.uit.norma, tipo: 'reglamento' }] : []),
  ]);
  let fallas = 0;
  for (const n of normas) {
    const { data: ya, error: errYa } = await db.from('normative_documents').select('id').eq('number', n.numero).limit(1);
    if (errYa) throw new Error(errYa.message);
    if (ya?.length) {
      console.log(`· ${n.numero}: ya estaba`);
      continue;
    }
    if (!ESCRIBIR) {
      console.log(`· ${n.numero} (${n.tipo}, ${n.fecha}): se cargaría, ${n.texto.length} caracteres en 1 fragmento\n  ${n.fuente}`);
      continue;
    }
    // El vector antes que la fila: si Gemini falla, no queda nada escrito.
    const embedding = await vector(n.texto);
    const { data: doc, error } = await db
      .from('normative_documents')
      .insert({ type: n.tipo, number: n.numero, title: n.titulo, date: n.fecha, source_url: n.fuente, raw_text: n.texto, metadata: { ingested_by: 'ingest_montos_del_anio', extracto: true } } as never)
      .select('id')
      .single();
    if (error || !doc) throw new Error(`${n.numero}: ${error?.message}`);
    const id = (doc as { id: string }).id;
    const { error: errTrozo } = await db.from('normative_chunks').insert({ document_id: id, chunk_index: 0, content: n.texto, embedding, metadata: { source: n.numero } } as never);
    if (errTrozo) {
      await db.from('normative_documents').delete().eq('id', id);
      console.log(`❌ ${n.numero}: ${errTrozo.message}`);
      fallas++;
      continue;
    }
    console.log(`✅ ${n.numero}: cargada`);
  }
  if (!ESCRIBIR) console.log('\nSimulación: no se escribió nada. Con --escribir se cargan.');
  process.exit(fallas ? 1 : 0);
}
void main();

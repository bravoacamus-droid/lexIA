#!/usr/bin/env tsx
/**
 * Guarda en la biblioteca la ficha de contenido de los pronunciamientos y de
 * los informes IVN ya cargados (`metadata.contenido`): objeto, entidad,
 * procedimiento y cuántas observaciones resuelve cada uno. Los nuevos la traen
 * desde la ingesta. Sin IA: se lee del propio texto
 * (`src/lib/normativa/contenido-del-pronunciamiento.ts`).
 *
 *   npx tsx scripts/fichas-de-pronunciamientos.ts            # solo muestra lo que haría
 *   npx tsx scripts/fichas-de-pronunciamientos.ts --escribir # escribe en PRODUCCIÓN
 *
 * Solo toca `metadata`, conservando lo que tenía. Idempotente: el que ya tiene
 * la misma ficha se omite, así que se puede repetir si se corta o si cambia la
 * lectura.
 */
import { config } from 'dotenv';
config({ path: '.env.local', override: true });
import { isDeepStrictEqual } from 'node:util';
import { createClient } from '@supabase/supabase-js';
import { fichaDeContenido } from '../src/lib/normativa/contenido-del-pronunciamiento';

const ESCRIBIR = process.argv.includes('--escribir');
const limpio = (n: string) => (process.env[n] ?? '').trim().replace(/[\r\n"']/g, '');

async function main() {
  const db = createClient(limpio('NEXT_PUBLIC_SUPABASE_URL'), limpio('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
  const ids: string[] = [];
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await db.from('normative_documents').select('id').in('type', ['pronunciamiento', 'informe_vicio_nulidad']).order('id').range(desde, desde + 999);
    if (error) throw new Error(error.message);
    ids.push(...(data as { id: string }[]).map((d) => d.id));
    if (data.length < 1000) break;
  }
  const lotes: string[][] = [];
  for (let i = 0; i < ids.length; i += 20) lotes.push(ids.slice(i, i + 20));
  const cuenta = { total: ids.length, conFicha: 0, sinLeer: [] as string[], iguales: 0, escritos: 0, fallas: 0 };
  // Tres a la vez: la base es pequeña y la app la está usando.
  await Promise.all(
    [0, 1, 2].map(async () => {
      for (let lote = lotes.shift(); lote; lote = lotes.shift()) {
        const { data, error } = await db.from('normative_documents').select('id, type, number, raw_text, metadata').in('id', lote);
        if (error) {
          cuenta.fallas += lote.length;
          console.log(`❌ lote: ${error.message}`);
          continue;
        }
        for (const d of data as { id: string; type: string; number: string; raw_text: string | null; metadata: Record<string, unknown> | null }[]) {
          const contenido = fichaDeContenido(d.type, d.raw_text ?? '');
          if (!contenido) {
            cuenta.sinLeer.push(d.number);
            continue;
          }
          cuenta.conFicha++;
          if (isDeepStrictEqual(d.metadata?.contenido, contenido)) {
            cuenta.iguales++;
            continue;
          }
          if (!ESCRIBIR) continue;
          const { error: err } = await db.from('normative_documents').update({ metadata: { ...(d.metadata ?? {}), contenido } } as never).eq('id', d.id);
          if (err) {
            cuenta.fallas++;
            console.log(`❌ ${d.number}: ${err.message}`);
          } else cuenta.escritos++;
        }
      }
    }),
  );
  console.log(`${cuenta.total} documentos · ${cuenta.conFicha} con ficha · ${cuenta.sinLeer.length} que no se pueden leer · ${cuenta.iguales} ya la tenían · ${cuenta.escritos} escritos · ${cuenta.fallas} fallas`);
  if (cuenta.sinLeer.length) console.log(`No se pueden leer: ${cuenta.sinLeer.join(' ; ')}`);
  if (!ESCRIBIR) console.log('Simulación: no se escribió nada. Con --escribir se guardan.');
  process.exit(cuenta.fallas ? 1 : 0);
}
void main();

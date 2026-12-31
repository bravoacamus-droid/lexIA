/**
 * Toda resolución, pronunciamiento u opinión que citan las fichas de ofertas
 * y los criterios resueltos está en la biblioteca, con su misma sala. El
 * 30/12/2026 quedaron diez citas publicadas sin su fuente: se comprobaba a mano.
 *
 * Solo lee la base. No usa IA.
 *
 *   npx tsx scripts/pruebas/fuentes-de-las-fichas.ts
 */
import { config } from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';

config({ path: '.env.local', override: true });

/** La cita el Pronunciamiento N° 048-2023/OSCE-DGR, que sí está y dice lo mismo. */
const CITADAS_POR_OTRA = new Set(['O 220-2017']);

/** «Res. N° 0076-2022-TCE-S2» → «R 76-2022 S2». TCE y TCP valen igual: el portal los mezcla. */
function fuentes(texto: string): Set<string> {
  const salen = new Set<string>();
  for (const [, n, anio, sala] of texto.matchAll(/(?<!\d)(\d{1,5})-(20\d\d)-TC[EP]-?(S\d)/g)) salen.add(`R ${Number(n)}-${anio} ${sala}`);
  for (const [, n, anio] of texto.matchAll(/(?<!\d)(\d{1,5})-(20\d\d)[/-](?:OSCE|OECE)-D(?:GR|SAT)/g)) salen.add(`P ${Number(n)}-${anio}`);
  for (const [, n, anio] of texto.matchAll(/(?<!\d)(\d{1,6})-(20\d\d)[/-](?:(?:OSCE|OECE)[/-])?DTN/g)) salen.add(`O ${Number(n)}-${anio}`);
  return salen;
}

(async () => {
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const numeros: string[] = [];
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await db.from('normative_documents').select('id, number').eq('oculto', false).order('id').range(desde, desde + 999);
    if (error) throw error;
    numeros.push(...data.map((d) => String(d.number ?? '')));
    if (data.length < 1000) break;
  }
  const hay = fuentes(numeros.join('\n'));
  let fallas = 0;
  for (const archivo of ['src/lib/evaluacion/fichas-de-ofertas.generado.ts', 'src/lib/evaluacion/fichas-de-ofertas.ts', 'src/lib/evaluacion/sustento-del-documento.ts', 'src/lib/normativa/criterios-resueltos.ts']) {
    const citadas = fuentes(readFileSync(archivo, 'utf8'));
    const faltan = [...citadas].filter((c) => !hay.has(c) && !CITADAS_POR_OTRA.has(c)).sort();
    if (faltan.length) fallas++;
    console.log(`${faltan.length ? '❌' : '✅'} ${archivo}: ${citadas.size} fuentes citadas${faltan.length ? `; no están: ${faltan.join(', ')}` : ', todas en la biblioteca'}`);
  }
  process.exit(fallas ? 1 : 0);
})();

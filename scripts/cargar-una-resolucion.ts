#!/usr/bin/env tsx
/**
 * Carga en la biblioteca UNA resolución del Tribunal que no está en el censo.
 *
 * El censo empieza en 2020 y `ingest-resoluciones-tribunal.ts` solo carga lo
 * censado. César pidió la 0651-2019-TCE-S1 con su enlace oficial (documento
 * 32, 28/12/2026): la omisión del anexo de la reorganización societaria no se
 * subsana, porque lo emite el propio postor.
 *
 * El PDF se descarga y se lee antes de cargarlo. Sin `--escribir` solo muestra
 * lo que haría; con él, escribe en PRODUCCIÓN.
 *
 *   npx tsx scripts/cargar-una-resolucion.ts --pdf=ruta.pdf --clave=0651-2019-TCE-S1 \
 *     --fecha=2019-04-17 --url="https://cdn.www.gob.pe/…" [--escribir]
 */
import { config } from 'dotenv';
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { extractText, getDocumentProxy } from 'unpdf';
import { chunkText } from '../src/lib/ingestion/chunker';
import { numeroDeResolucion } from '../src/lib/scraping/resoluciones';

config({ path: '.env.local', override: true });

const arg = (n: string) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? '';
const LLAVE = (process.env.GOOGLE_GENERATIVE_AI_API_KEY || '').trim();
const MODELO = 'gemini-embedding-001';

async function vectores(textos: string[]): Promise<number[][]> {
  const salida: number[][] = [];
  for (let i = 0; i < textos.length; i += 25) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODELO}:batchEmbedContents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': LLAVE },
      body: JSON.stringify({
        requests: textos.slice(i, i + 25).map((text) => ({ model: `models/${MODELO}`, content: { parts: [{ text }] }, taskType: 'RETRIEVAL_DOCUMENT', outputDimensionality: 1024 })),
      }),
    });
    if (!r.ok) throw new Error(`Gemini ${r.status}`);
    salida.push(...((await r.json()) as { embeddings: Array<{ values: number[] }> }).embeddings.map((e) => e.values));
  }
  return salida;
}

void (async () => {
  const [, correlativo, anio, sigla, sala] = /^(\d+)-(\d{4})-(TC[EP])-(S\d)$/.exec(arg('clave')) ?? [];
  if (!correlativo || !arg('pdf') || !arg('url') || !/^\d{4}-\d{2}-\d{2}$/.test(arg('fecha'))) throw new Error('Faltan --pdf, --clave=NNNN-AAAA-TCE-Sn, --fecha=AAAA-MM-DD o --url');
  const numero = numeroDeResolucion({ numero: String(Number(correlativo)), anio: Number(anio), sala, sigla: sigla as 'TCE' | 'TCP' });
  const base = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!.trim(), process.env.SUPABASE_SERVICE_ROLE_KEY!.trim(), { auth: { persistSession: false } });
  const { data: ya } = await base.from('normative_documents').select('id').or(`number.eq."${numero}",source_url.eq."${arg('url')}"`).limit(1);
  if (ya?.length) return console.log(`${numero}: ya estaba en la biblioteca.`);

  const pdf = await getDocumentProxy(new Uint8Array(readFileSync(arg('pdf'))));
  const { text } = await extractText(pdf, { mergePages: true });
  const texto = String(text).replace(/[\u0000￾￿]/g, '').trim();
  if (texto.length < 400) throw new Error('el PDF no trae texto: hay que transcribirlo antes');
  const trozos = chunkText(texto);
  console.log(`${numero} · ${pdf.numPages} páginas · ${trozos.length} fragmentos`);
  if (!process.argv.includes('--escribir')) return console.log('Simulación: agrega --escribir para cargarla en producción.');

  const v = await vectores(trozos.map((t) => t.content));
  const { data: doc, error } = await base
    .from('normative_documents')
    .insert({
      type: 'resolucion_tce',
      number: numero,
      title: `${numero} (Tribunal de Contrataciones)`,
      raw_text: texto,
      date: arg('fecha'),
      source_url: arg('url'),
      applicable_law: Number(anio) >= 2025 ? ['ley_32069'] : ['ley_30225'],
      metadata: { entidad: 'OECE', anio, correlativo: correlativo.padStart(4, '0'), sala, sigla, sigla_origen: 'encabezado', fecha_origen: 'firma del documento' },
    })
    .select('id')
    .single();
  if (error || !doc) throw new Error(`no se guardó el documento: ${error?.message}`);
  // De cinco en cinco y con reintento: el índice de vectores no cabe en la
  // memoria de la base y 25 filas agotaron su tiempo de espera (28/12/2026).
  for (let i = 0; i < trozos.length; i += 5) {
    const filas = trozos.slice(i, i + 5).map((t, k) => ({ document_id: doc.id, chunk_index: i + k, content: t.content, embedding: JSON.stringify(v[i + k]), metadata: { heading: t.heading || null } }));
    let e = (await base.from('normative_chunks').insert(filas)).error;
    for (let intento = 1; e && intento <= 4; intento++) {
      await new Promise((r) => setTimeout(r, 1500 * intento));
      e = (await base.from('normative_chunks').insert(filas)).error;
    }
    if (e) {
      // Un documento sin todos sus fragmentos se ve en la lista y no se encuentra: se deshace lo de esta carga.
      await base.from('normative_chunks').delete().eq('document_id', doc.id);
      await base.from('normative_documents').delete().eq('id', doc.id);
      throw new Error(`no se guardaron los fragmentos: ${e.message}`);
    }
  }
  const { count } = await base.from('normative_chunks').select('id', { count: 'exact', head: true }).eq('document_id', doc.id);
  console.log(`Cargada: ${doc.id} · ${count} fragmentos en la base.`);
})().catch((e) => {
  console.error('❌', (e as Error).message);
  process.exit(1);
});

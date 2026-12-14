/**
 * Una evaluación de bases completa, como la hace la ruta: lectura con las
 * páginas escaneadas, cotejo, revisión por capítulo, contraste por tema y
 * biblioteca, con los mismos límites de tiempo. Sirve para medir tiempo y
 * consumo, sobre todo en obras (01/12/2026: solo leer unas bases de obras
 * tomó 212 s, y la revisión ahora lee capítulos enteros).
 *
 * Llama a Gemini (una evaluación completa) y solo LEE la base: el archivo
 * se lee del disco y la transcripción no se guarda.
 *
 * Con GUARDAR=ruta.json deja el resultado y el texto leído.
 *
 * Uso: npx tsx scripts/pruebas/evaluacion-completa-de-bases.ts [ruta.pdf] [objeto esperado]
 */
import { config } from 'dotenv';
config({ path: '.env.local', override: true });
import { readFileSync, writeFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { leerBases, camposDeLaLectura } from '@/lib/evaluacion/bases/leer';
import { evaluarBases } from '@/lib/evaluacion/bases/evaluar';
import { buscadorDeSustento } from '@/lib/evaluacion/mejora/sustento';

const RUTA =
  process.argv[2] ??
  '2. DOCUMENTOS PARA PROCEDIMIENTOS DE SELECCIÓN/2. BASES LLENADAS/MODELO DE EJECUCIÓN DE OBRAS/9.+basesintegradaslicitacionpublicaabreviadadeobras+SEGUNDA+CONVOCATORIA_20260420_183112_651.pdf';
/** Lo mismo que la ruta (`LIMITE_DE_LAS_BASES_MS`). */
const RUTA_MS = 560_000;

let fallas = 0;
const ok = (c: unknown, t: string) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) fallas++;
};

void (async () => {
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  // El almacenamiento se simula con el archivo y no hay caché: no escribe.
  const admin = { storage: { from: () => ({ download: async () => ({ data: new Blob([readFileSync(RUTA)]), error: null }) }) } } as never;
  const inicio = Date.now();
  const leidas = await leerBases(admin, 'x/bases.pdf', { limiteMs: 110_000 });
  const lectura = (Date.now() - inicio) / 1000;
  console.log(`Lectura: ${lectura.toFixed(0)} s · transcritas: ${leidas.transcritas?.length ?? 0} · ilegibles: ${leidas.ilegibles?.join(', ') || 'ninguna'}`);

  const uso = { entrada: 0, salida: 0, llamadas: 0 };
  const r = await evaluarBases({
    ...camposDeLaLectura(leidas),
    limiteMs: RUTA_MS - (Date.now() - inicio),
    buscarSustento: buscadorDeSustento(db),
    cliente: db,
    alUsar: (u) => {
      uso.entrada += u.entrada;
      uso.salida += u.salida;
      uso.llamadas++;
    },
  });
  const total = (Date.now() - inicio) / 1000;
  if (process.env.GUARDAR) writeFileSync(process.env.GUARDAR, JSON.stringify({ resultado: r, leidas }, null, 1));
  console.log(`Evaluación: ${(total - lectura).toFixed(0)} s · ${uso.llamadas} llamadas · ${uso.entrada} tok entrada · ${uso.salida} tok salida (sin contar la transcripción)`);
  console.log(`Estándar: ${r.estandar.id} ${r.estandar.titulo} (${r.estandar.parecido.toFixed(3)})`);
  console.log(`Capítulos revisados: ${r.capitulosRevisados.join(' | ')}`);
  console.log(`Resumen: ${r.resumen}`);
  ok(total <= RUTA_MS / 1000, `termina dentro del límite de la ruta (${total.toFixed(0)} s de ${RUTA_MS / 1000})`);
  ok(!leidas.ilegibles?.length, 'se leyeron todas las páginas');
  ok(!/No se pudo revisar con el modelo|No se enc(?:ontró|ontraron) en las bases/.test(r.resumen), 'se encontraron y revisaron todos los capítulos');
  ok(r.hallazgos.length > 0, `${r.hallazgos.length} hallazgos`);
  const conPrecedentes = r.hallazgos.filter((h) => h.fuentes?.length).length;
  console.log(`Con precedentes: ${conPrecedentes}/${r.hallazgos.length}`);

  // Los 60 controles del Capítulo III. César, 10/12/2026 (respuesta 5):
  // la estrategia, la evidencia de mercado y el pliego no se suben, así
  // que ningún «No verificable» debe esperar uno de ellos.
  const controles = r.controlesDelRequerimiento ?? [];
  const porEstado = controles.reduce<Record<string, number>>((a, c) => ({ ...a, [c.estado]: (a[c.estado] ?? 0) + 1 }), {});
  console.log(`Controles del Capítulo III: ${JSON.stringify(porEstado)}`);
  for (const c of controles.filter((c) => c.estado === 'no_verificable')) console.log(`  no verificable ${c.id}: ${c.falta ?? c.motivo}`);
  const ajenos = controles.filter((c) => c.estado === 'no_verificable' && /estrategia|mercado|pliego|absoluci/i.test(`${c.falta ?? ''} ${c.motivo}`));
  ok(ajenos.length === 0, `ningún «No verificable» espera la estrategia, la evidencia de mercado o el pliego (${ajenos.map((c) => c.id).join(', ') || 'ninguno'})`);

  console.log('\nHallazgos:');
  for (const h of r.hallazgos) {
    console.log(`· [${h.severidad}] ${h.tipo === 'omision' ? 'OMISIÓN ' : ''}${h.titulo} (${h.capitulo.slice(0, 40)} · num. ${h.numeral || '—'} · pág. ${h.pagina || '—'} · ${h.fuentes?.length ?? 0} prec. · ${h.origen})`);
  }
  console.log(fallas ? `\n❌ ${fallas} falla(s)` : '\n✅ todo bien');
  process.exit(fallas ? 1 : 0);
})();

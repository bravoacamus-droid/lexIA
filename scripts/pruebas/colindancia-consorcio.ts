/**
 * Con IA, sin escribir en la base: la lectura del domicilio de cada
 * integrante del consorcio para la bonificación del 10 % (doc 22 de
 * César, 10/12/2026: el de la constancia del RNP; en consorcio, el de
 * cada integrante).
 *
 * Ninguna oferta guardada pide el 10 %, así que se añade la frase de la
 * solicitud al texto real de cada consorcio de la evaluación de
 * mantenimiento vial de Ayacucho (bases con el anexo del 10 %) y se
 * comprueba qué domicilio lee para cada integrante. Para cotejar, se
 * imprime lo que dicen las constancias del RNP de la oferta.
 * Uso: npx tsx scripts/pruebas/colindancia-consorcio.ts [--sin-ia]
 */
import { config } from 'dotenv';
config({ path: '.env.local', override: true });
import { createClient } from '@supabase/supabase-js';
import { solicitudesDeBonificacion } from '../../src/lib/evaluacion/bonificaciones';
import { constanciaDe, domiciliosDelRnp } from '../../src/lib/evaluacion/limites-y-bonificaciones';

/** Lo que dicen las constancias del RNP de esas ofertas (cotejado a mano el 10/12/2026). */
const ESPERADO: Record<string, Record<string, string | null>> = {
  'CONSORCIO AYACUCHO': { KAMETSA: 'ICA', CAFAT: 'LIMA' },
  'CONSORCIO MANTENIMIENTO VIAL AYACUCHO': { ARABYA: null, ORE: null },
  'CONSORCIO LINEAS OBER': { OBER: 'HUAMANGA', NEPAL: 'HUAMANGA' },
  'CONSORCIO MEGA': { MARVI: 'HUAMANGA', AUTOMUNDO: 'HUAMANGA' },
};
const SIN_IA = process.argv.includes('--sin-ia');
import type { ResultadoPostor } from '../../src/lib/evaluacion/etapas';

const ID = '3708b632-3ecc-4e7b-80ba-da7b1b86b7af';
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
let fallas = 0;
const ok = (c: unknown, t: string) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) fallas++;
};

void (async () => {
  const { data, error } = await db.from('evaluations').select('textos, result').eq('id', ID).single();
  if (error) throw error;
  const t = (data as any).textos as { bases: string; ofertas: Array<{ postor?: string; texto: string }> };
  const postores = (data as any).result.postores as ResultadoPostor[];
  for (const p of postores.filter((x) => x.consorcio?.length)) {
    const o = t.ofertas.find((x) => x.postor === p.postor) ?? t.ofertas.find((x) => x.texto.includes(p.postor.slice(0, 18)));
    if (!o) continue;
    const integrantes = p.consorcio!.map((c) => c.nombre);
    console.log(`\n== ${p.postor} (${integrantes.join('; ')})`);
    // Lo que dicen las constancias del RNP, para cotejar a mano.
    const rnp = [...o.texto.matchAll(/(?:constancia de inscripci|registro nacional de proveedores)[\s\S]{0,700}?domicilio[^\n]{0,160}/gi)].slice(0, 4);
    for (const m of rnp) console.log('   RNP ›', m[0].replace(/\s+/g, ' ').slice(-200));
    const constancias = domiciliosDelRnp(o.texto);
    const esperado = Object.entries(ESPERADO).find(([k]) => p.postor.startsWith(k))?.[1] ?? {};
    for (const n of integrantes) {
      const clave = Object.keys(esperado).find((k) => n.includes(k));
      const leido = constanciaDe(n, constancias)?.provincia ?? null;
      if (clave) ok(leido === esperado[clave], `por código, ${clave}: ${leido ?? 'sin constancia'}`);
    }
    if (SIN_IA) continue;
    const inicio = Date.now();
    const s = await solicitudesDeBonificacion(
      `${o.texto}\n\nSOLICITUD DE BONIFICACIÓN DEL DIEZ POR CIENTO (10%)\nSolicito la bonificación del diez por ciento (10%) sobre el puntaje total.`,
      t.bases,
      integrantes,
    );
    console.log(`   IA (${((Date.now() - inicio) / 1000).toFixed(0)} s) › ejecución: ${s.provinciaEjecucion ?? '—'}`);
    for (const d of s.domicilios ?? []) console.log(`      ${d.nombre}: ${d.provincia ?? '—'} (${d.deRnp ? 'RNP' : 'otro documento'})`);
    ok(s.provincia, 'reconoce la solicitud');
    ok((s.domicilios ?? []).length === integrantes.length, `un domicilio por integrante (${(s.domicilios ?? []).length} de ${integrantes.length})`);
    for (const d of s.domicilios ?? []) {
      const clave = Object.keys(esperado).find((k) => d.nombre.includes(k));
      if (clave && esperado[clave]) ok(d.deRnp && d.provincia === esperado[clave], `${clave}: ${esperado[clave]} de la constancia del RNP`);
    }
  }
  console.log(fallas ? `\n❌ ${fallas} fallas` : '\n✅ todo bien');
  process.exit(fallas ? 1 : 0);
})();

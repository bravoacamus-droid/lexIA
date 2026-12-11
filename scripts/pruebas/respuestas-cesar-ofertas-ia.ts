/**
 * Con IA y sin escribir en la base: las respuestas de César del 11/12/2026
 * que dependen de cómo el modelo lee la oferta, sobre la evaluación de
 * mantenimiento vial de Ayacucho (CP SER-SM-6-2026, cuatro consorcios con
 * ISO de cada integrante):
 *   · ISO en consorcio: las obligaciones de cada integrante en la promesa
 *     (copiadas tal cual) y si su ISO 9001, 14001 o 45001 puntúa;
 *   · experiencia del postor: contrato modificado (pregunta 7) y consorcio
 *     anterior sin porcentaje (pregunta 8).
 * Imprime lo leído para cotejarlo con la oferta.
 * Uso: npx tsx scripts/pruebas/respuestas-cesar-ofertas-ia.ts [--postor MEGA]
 * (con --postor, solo ese consorcio y el hallazgo completo)
 */
import { config } from 'dotenv';
config({ path: '.env.local', override: true });
import { createClient } from '@supabase/supabase-js';
import { identificarPostor } from '../../src/lib/evaluacion/identificacion';
import { obligacionVinculada, revisarCertificaciones } from '../../src/lib/evaluacion/certificaciones';
import { verificarFicha } from '../../src/lib/evaluacion/verificacion';
import type { ResultadoPostor } from '../../src/lib/evaluacion/etapas';

const ID = '3708b632-3ecc-4e7b-80ba-da7b1b86b7af';
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
let fallas = 0;
const ok = (c: unknown, t: string) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) fallas++;
};
const FILTRO = process.argv.includes('--postor') ? process.argv[process.argv.indexOf('--postor') + 1] : '';
const ISO = /9001|14001|45001|calidad|ambiental|seguridad y salud/i;

void (async () => {
  const { data, error } = await db.from('evaluations').select('textos, result').eq('id', ID).single();
  if (error) throw error;
  const t = (data as any).textos as { bases: string; ofertas: Array<{ postor?: string; texto: string }> };
  const postores = (data as any).result.postores as ResultadoPostor[];
  await Promise.all(
    postores
      .filter((x) => x.consorcio?.length && (!FILTRO || x.postor.includes(FILTRO)))
      .map(async (p) => {
        const o = t.ofertas.find((x) => x.postor === p.postor) ?? t.ofertas.find((x) => x.texto.includes(p.postor.slice(0, 18)));
        if (!o) return;
        const salida: string[] = [`\n== ${p.postor}`];
        const inicio = Date.now();
        // ISO en consorcio
        const id = await identificarPostor(o.texto);
        const integrantes = id?.integrantes ?? [];
        for (const i of integrantes) {
          salida.push(`   ${i.nombre} (${i.participacion ?? '?'}): «${(i.obligaciones ?? '').replace(/\s+/g, ' ').slice(0, 260)}»`);
          salida.push(`      vinculado → 9001: ${obligacionVinculada(i.obligaciones, '9001')}, 14001: ${obligacionVinculada(i.obligaciones, '14001')}, 45001: ${obligacionVinculada(i.obligaciones, '45001')}`);
        }
        const ev = p.etapas.find((e) => e.etapa === 'evaluacion');
        const antes = (ev?.fichas ?? []).filter((f) => ISO.test(`${f.requisito} ${f.reglaBases}`));
        const despues = ev
          ? await revisarCertificaciones(ev.fichas, o.texto, integrantes.map((i) => i.nombre), t.bases, id?.esConsorcio ? integrantes : [])
          : [];
        for (const f of antes) {
          const d = despues.find((x) => x.id === f.id && x.requisito === f.requisito);
          salida.push(`   ${f.requisito.slice(0, 60)}: ${f.puntaje ?? '-'} → ${d?.puntaje ?? '-'}${d && d.puntaje !== f.puntaje ? ` · ${d.hallazgo.slice(0, 300)}` : ''}`);
        }
        // Experiencia del postor (preguntas 7 y 8)
        const ca = p.etapas.find((e) => e.etapa === 'calificacion');
        const exp = ca?.fichas.find((f) => /experiencia del postor/i.test(f.requisito));
        let expNueva = exp;
        if (exp) {
          expNueva = await verificarFicha({ clase: 'experiencia', ficha: exp, textoOferta: o.texto, nombrePostor: p.postor, textoBases: t.bases, propios: integrantes.map((i) => i.nombre) });
          salida.push(`   Experiencia: ${exp.resultado} → ${expNueva.resultado}`);
          salida.push(`      ${expNueva.hallazgo.replace(/\s+/g, ' ').slice(0, FILTRO ? undefined : 1500)}`);
        }
        salida.push(`   (${((Date.now() - inicio) / 1000).toFixed(0)} s)`);
        console.log(salida.join('\n'));
        ok(id?.esConsorcio && integrantes.length >= 2 && integrantes.every((i) => (i.obligaciones ?? '').trim().length > 0), `${p.postor}: lee las obligaciones de cada integrante`);
        ok(despues.length === 0 || despues.length === (ev?.fichas.length ?? 0), `${p.postor}: la revisión de certificaciones no pierde fichas`);
        if (exp) ok(!!expNueva && expNueva.resultado.length > 0, `${p.postor}: la experiencia se vuelve a revisar sin error`);
      }),
  );
  console.log(fallas ? `\n❌ ${fallas} fallas` : '\n✅ todo bien (cotejar lo impreso con las ofertas)');
  process.exit(fallas ? 1 : 0);
})();

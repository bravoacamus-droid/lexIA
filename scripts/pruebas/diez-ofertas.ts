/**
 * Hasta diez ofertas por evaluación (César, 28/12/2026). Sin base ni IA.
 *
 *   npx tsx scripts/pruebas/diez-ofertas.ts
 */
import { readFileSync } from 'node:fs';
import { PLANES } from '../../src/lib/billing/catalogo';
import { MAX_OFERTAS_POR_ANALISIS, ofertasPorAnalisis } from '../../src/lib/billing/limites';
import { convieneGuardar } from '../../src/lib/evaluacion/ejecucion';

let fallos = 0;
const ok = (cond: boolean, que: string) => {
  console.log(`${cond ? '✅' : '❌'} ${que}`);
  if (!cond) fallos++;
};

ok(MAX_OFERTAS_POR_ANALISIS === 10, 'el tope es de diez ofertas');
ok(ofertasPorAnalisis('especialista') === 10 && ofertasPorAnalisis('equipos') === 10, 'Especialista y Equipos: diez');
ok(ofertasPorAnalisis('profesional') === 3, 'Profesional sigue en tres (César, 18/10/2026)');
const especialista = PLANES.find((p) => p.id === 'especialista')!;
ok(especialista.caracteristicas.some((c) => c.includes(`${MAX_OFERTAS_POR_ANALISIS} ofertas por análisis`)), 'el plan Especialista dice el mismo tope');
const ruta = readFileSync('src/app/api/evaluations/route.ts', 'utf8');
ok(/\.max\(MAX_OFERTAS_POR_ANALISIS\)/.test(ruta), 'la ruta acepta las mismas que la pantalla');

ok(convieneGuardar(500_000, 0), 'un avance liviano se guarda tras cada unidad');
ok(!convieneGuardar(9_000_000, 3_000), 'uno pesado no se guarda cada tres segundos');
ok(convieneGuardar(9_000_000, 20_000), 'uno pesado se guarda a los veinte segundos');

console.log(fallos ? `\n${fallos} fallo(s)` : '\nTodo bien');
process.exit(fallos ? 1 : 0);

/**
 * El gasto de cada operación, con los precios de Google y su fecha (César,
 * reunión del 28/12/2026). Sin red ni base: el proveedor responde de mentira.
 *   npx tsx scripts/pruebas/gasto-de-ia.ts
 */
process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://localhost:1';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'falsa';
process.env.GOOGLE_GENERATIVE_AI_API_KEY = 'falsa';
import { generateText } from 'ai';
import { costoEnMicros, precioDe } from '../../src/lib/ai/precios';
import { nuevoGasto, totalDe } from '../../src/lib/ai/medidor';
import { medirEn } from '../../src/lib/ai/medir-en';
import { CHAT_MODEL_ID, fastModel, GENERATOR_MODEL_ID, generatorModel } from '../../src/lib/ai/gemini';

let mal = 0;
function ok(cond: boolean, que: string) {
  console.log(`${cond ? '✅' : '❌'} ${que}`);
  if (!cond) mal++;
}
const en2026 = new Date('2026-12-31T23:30:00-05:00');
const en2027 = new Date('2027-01-01T00:30:00-05:00');

ok(costoEnMicros('gemini-3.6-flash', { entrada: 1e6, salida: 1e6 }, en2026) === 4_500_000, 'hasta el 31/12/2026: US$ 0,75 + 3,75 por millón');
ok(costoEnMicros('gemini-3.6-flash', { entrada: 1e6, salida: 1e6 }, en2027) === 9_000_000, 'desde el 1/1/2027, hora de Lima, el doble');
ok(costoEnMicros('gemini-3.6-flash', { entrada: 1e6, salida: 0, cache: 1e6 }, en2026) === 75_000, 'lo que ya estaba en memoria cuesta la décima parte');
ok(costoEnMicros('un-modelo-nuevo', { entrada: 1, salida: 1 }) === null, 'un modelo sin precio no se cuenta como gratis');
ok([CHAT_MODEL_ID, GENERATOR_MODEL_ID, 'gemini-embedding-001'].every((m) => !!precioDe(m)), 'los modelos que usa la aplicación tienen precio');

/** Lo que responde Google, con lo que pensó aparte de lo que escribió. */
globalThis.fetch = (async (url: string) => {
  await new Promise((r) => setTimeout(r, 5));
  return new Response(
    JSON.stringify({
      candidates: [{ content: { role: 'model', parts: [{ text: 'hola' }] }, finishReason: 'STOP' }],
      usageMetadata: String(url).includes(GENERATOR_MODEL_ID)
        ? { promptTokenCount: 1000, candidatesTokenCount: 100, thoughtsTokenCount: 400, cachedContentTokenCount: 200, totalTokenCount: 1500 }
        : { promptTokenCount: 300, candidatesTokenCount: 50, totalTokenCount: 350 },
    }),
    { headers: { 'content-type': 'application/json' } },
  );
}) as typeof fetch;

async function mediciones() {
  const a = nuevoGasto('prueba_a');
  const b = nuevoGasto('prueba_b');
  const pide = (model: typeof generatorModel) => generateText({ model, prompt: 'x' });
  const [r] = await Promise.all([
    medirEn(a, async () => {
      const [uno] = await Promise.all([pide(generatorModel), pide(generatorModel), pide(fastModel)]);
      return uno;
    }),
    medirEn(b, () => pide(fastModel)),
    pide(generatorModel),
  ]);
  ok(r.text === 'hola', 'la respuesta llega igual');
  const ta = totalDe(a, en2026);
  ok(ta.llamadas === 3 && ta.entrada === 2300, `las tres llamadas de la operación, y solo esas (${ta.llamadas})`);
  ok(ta.salida === 1050, `lo que el modelo piensa se cuenta como salida (${ta.salida})`);
  ok(totalDe(b).llamadas === 1, 'dos operaciones a la vez no se mezclan');
  ok(ta.micros === 2 * (800 * 0.75 + 200 * 0.075 + 500 * 3.75) + 300 * 0.3 + 50 * 2.5, `el costo cuadra (${ta.micros} millonésimas)`);
}

mediciones().then(() => {
  console.log(mal ? `\n${mal} con error` : '\nTodo bien');
  process.exit(mal ? 1 : 0);
});

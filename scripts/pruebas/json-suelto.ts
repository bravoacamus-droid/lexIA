/**
 * Prueba sin red ni base: se lee la respuesta del modelo aunque traiga los
 * errores de siempre, y no se inventa nada si está cortada (30/12/2026).
 *
 *   npx tsx scripts/pruebas/json-suelto.ts
 */
import { parseJsonLoose } from '../../src/lib/ai/json-suelto';

let fallas = 0;
function ok(cond: boolean, msg: string, extra?: unknown) {
  console.log(`${cond ? '✅' : '❌'} ${msg}`);
  if (!cond) {
    fallas++;
    console.log('   ', JSON.stringify(extra));
  }
}
const lee = (t: string) => {
  try {
    return parseJsonLoose<{ a: unknown; b?: unknown }>(t);
  } catch (e) {
    return (e as Error).message.slice(0, 80);
  }
};
const da = (t: string, esperado: unknown, msg: string) => ok(JSON.stringify(lee(t)) === JSON.stringify(esperado), msg, lee(t));

da('```json\n{"a": 1}\n```', { a: 1 }, 'las vallas de código');
da('Aquí está:\n{"a": [1, 2,],}', { a: [1, 2] }, 'las comas de más');
da('{"a": "según las “bases integradas” del caso", "b": [1,]}', { a: 'según las “bases integradas” del caso', b: [1] }, 'una coma de más con comillas tipográficas dentro de un texto');
da('{“a”: “uno”, "b": 2}', { a: 'uno', b: 2 }, 'las comillas tipográficas que hacen de comillas');
da('{"a": "declara "bajo juramento" que cumple", "b": 2}', { a: 'declara "bajo juramento" que cumple', b: 2 }, 'las comillas sin escapar dentro de un texto');
da('{"a": "dice "sí", y firma", "b": 2}', { a: 'dice "sí", y firma', b: 2 }, 'también con una coma detrás');
da('{"a": "línea uno\nlínea dos", "b": 2}', { a: 'línea uno\nlínea dos', b: 2 }, 'el salto de línea sin escapar');
da('{"a": "carpeta C:\\Sustento", "b": "x\\ny"}', { a: 'carpeta C:\\Sustento', b: 'x\ny' }, 'la barra que no es un escape');
da('{"a": "termina en \\"comillas\\"", "b": "ñ\\u00e1"}', { a: 'termina en "comillas"', b: 'ñá' }, 'lo que ya venía bien no cambia');
ok(typeof lee('{"a": "cortado a la mit') === 'string', 'una respuesta cortada no se da por leída', lee('{"a": "cortado a la mit'));
ok(typeof lee('sin nada') === 'string', 'sin JSON, falla');

console.log(fallas ? `\n❌ ${fallas} fallas` : '\n✅ todo bien');
process.exit(fallas ? 1 : 0);

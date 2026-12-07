/**
 * Vuelca el texto de unas bases (solo la capa de texto del PDF, sin
 * transcribir páginas escaneadas: no llama al modelo ni escribe en la
 * base). Sirve para ajustar las reglas fijas del documento 19 contra
 * bases reales.
 *
 * Uso: npx tsx scripts/pruebas/volcar-texto-de-bases.ts <ruta.pdf> <salida.txt>
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { leerBases } from '@/lib/evaluacion/bases/leer';

void (async () => {
  const [ruta, salida] = process.argv.slice(2);
  if (!ruta || !salida) throw new Error('Uso: volcar-texto-de-bases.ts <ruta.pdf> <salida.txt>');
  const admin = { storage: { from: () => ({ download: async () => ({ data: new Blob([readFileSync(ruta)]), error: null }) }) } } as never;
  const l = await leerBases(admin, 'x/bases.pdf', { transcribir: false });
  writeFileSync(salida, l.texto);
  console.log(`${salida}: ${l.texto.length} caracteres`);
})();

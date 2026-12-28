/**
 * Requerimientos y bases escaneados (César, documento 32, 28/12/2026).
 * Con un PDF armado aquí; sin base ni IA.
 *
 *   npx tsx scripts/pruebas/doc32-escaneados.ts
 */
import { readFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { PDFDocument, StandardFonts, TextRenderingMode, setTextRenderingMode } from 'pdf-lib';
import { textoPorPagina } from '@/lib/ai/pdf';
import { capaDelEscaner, paginasPorTranscribir } from '@/lib/evaluacion/paginas-escaneadas';
import { completarEscaneadas } from '@/lib/evaluacion/requerimiento/leer-paginas';

let fallos = 0;
const ok = (cond: boolean, que: string) => {
  console.log(`${cond ? '✅' : '❌'} ${que}`);
  if (!cond) fallos++;
};

/** Un PNG gris de 8 × 8: basta con que la hoja tenga una imagen. */
function png(): Buffer {
  const crc = (b: Buffer) => {
    let c = ~0;
    for (const x of b) {
      c ^= x;
      for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
    }
    return ~c >>> 0;
  };
  const trozo = (tipo: string, datos: Buffer) => {
    const cuerpo = Buffer.concat([Buffer.from(tipo), datos]);
    const largo = Buffer.alloc(4);
    largo.writeUInt32BE(datos.length);
    const suma = Buffer.alloc(4);
    suma.writeUInt32BE(crc(cuerpo));
    return Buffer.concat([largo, cuerpo, suma]);
  };
  const cabecera = Buffer.from([0, 0, 0, 8, 0, 0, 0, 8, 8, 0, 0, 0, 0]);
  const filas = Buffer.concat(Array.from({ length: 8 }, () => Buffer.concat([Buffer.from([0]), Buffer.alloc(8, 200)])));
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo('IHDR', cabecera), trozo('IDAT', deflateSync(filas)), trozo('IEND', Buffer.alloc(0))]);
}

const MAL_LEIDO = 'Fina1idad pub1ica de 1a contratac1on: garant1zar e1 serv1cio de 1impieza de 1a ent1dad. '.repeat(7);
const DIGITAL = 'Objeto de la contratación: servicio de limpieza de la sede central de la entidad. '.repeat(7);

async function pdf(): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const letra = await doc.embedFont(StandardFonts.Helvetica);
  const imagen = await doc.embedPng(png());
  const escribir = (texto: string, invisible: boolean, conImagen: boolean) => {
    const hoja = doc.addPage([600, 800]);
    if (conImagen) hoja.drawImage(imagen, { x: 0, y: 0, width: 600, height: 800 });
    if (invisible) hoja.pushOperators(setTextRenderingMode(TextRenderingMode.Invisible));
    hoja.drawText(texto, { x: 20, y: 760, size: 8, font: letra, maxWidth: 560, lineHeight: 10 });
  };
  escribir(MAL_LEIDO, true, true); // 1: escaneo con el texto del escáner
  escribir(DIGITAL, false, false); // 2: digital
  escribir(DIGITAL, false, true); // 3: digital con un logo
  escribir(MAL_LEIDO, true, true); // 4: otro escaneo
  doc.addPage([600, 800]).drawImage(imagen, { x: 0, y: 0, width: 600, height: 800 }); // 5: solo imagen
  return Buffer.from(await doc.save());
}

async function main() {
  const archivo = await pdf();
  const capa = await capaDelEscaner(archivo);
  ok(capa.paginas.join() === '1,4', 'reconoce las hojas con el texto del escáner, y no las digitales, tengan o no un logo');
  const limpias = await textoPorPagina(capa.limpio);
  ok(!limpias[0].trim() && /Objeto de la contrataci/.test(limpias[1]), 'para leer la imagen se quita ese texto; el digital se conserva');
  ok((await capaDelEscaner(Buffer.from('esto no es un PDF'))).paginas.length === 0, 'un archivo que no se abre no rompe la lectura');

  const paginas = await textoPorPagina(archivo);
  const r = await paginasPorTranscribir(paginas, archivo);
  ok(r.escaneadas.join() === '1,4,5' && [...r.deCapa].join() === '1,4', 'se transcriben las del escáner y la que es solo imagen');
  const muchas = await paginasPorTranscribir(paginas, archivo, undefined, 2);
  ok(muchas.escaneadas.join() === '5', 'si no caben todas, las que se entienden se quedan con su texto');

  const recibidos: Buffer[] = [];
  const leidas = await completarEscaneadas(paginas, archivo, {
    limiteMs: 2_000,
    transcribir: async (b, desde, hasta) => {
      recibidos.push(b);
      return Array.from({ length: hasta - desde + 1 }, (_, i) => `=== Página ${desde + i} ===\nFinalidad pública: garantizar el servicio de limpieza.`).join('\n\n');
    },
  });
  ok(leidas.transcritas.join() === '1,4,5' && !/Fina1idad/.test(leidas.paginas.join(' ')), 'lo leído de la imagen reemplaza al texto mal reconocido, aunque sea más corto');
  ok(/Objeto de la contrataci/.test(leidas.paginas[1]), 'las hojas digitales quedan como estaban');
  ok(!/Fina1idad/.test((await textoPorPagina(Buffer.from(recibidos[0]))).join(' ')), 'al modelo le llega la imagen sin el texto del escáner');

  const sinServicio = await completarEscaneadas(paginas, archivo, { limiteMs: 2_000, transcribir: async () => Promise.reject(new Error('sin servicio')) });
  ok(sinServicio.ilegibles.join() === '5' && /Fina1idad/.test(sinServicio.paginas[0]), 'si falla la transcripción, queda el texto del escáner y solo la hoja sin texto es ilegible');

  const ruta = readFileSync('src/app/api/evaluations/[id]/process/route.ts', 'utf8');
  ok(/extractPdfText\(tdrBlob, \{ detectScanned: false \}\)/.test(ruta), 'un requerimiento que es solo imagen ya no se rechaza antes de transcribirlo');

  console.log(fallos ? `\n${fallos} fallo(s)` : '\nTodo bien');
  process.exit(fallos ? 1 : 0);
}
void main();

/**
 * El archivo de consultas y observaciones que carga la persona: el Excel del
 * SEACE (.xls o .xlsx), un CSV con sus columnas o un Word con la tabla del
 * formato. Lo usan la portada, que crea el pliego, y el pliego abierto, que
 * suma las filas. Por código: no usa el modelo ni cobra.
 */
import { esXls, esZip, filasDeCsv, filasDeLaHoja } from '@/lib/documentos/hoja-xls';
import { leerPliegoDeHoja, leerPliegoDeWord, type PliegoImportado } from './importar';

const MAXIMO = 15 * 1024 * 1024;

export type LecturaDelArchivo = { ok: true; leido: PliegoImportado; enHoja: boolean } | { ok: false; status: number; error: string; detail: string };

export async function leerArchivoDeConsultas(archivo: unknown): Promise<LecturaDelArchivo> {
  if (!(archivo instanceof File)) return { ok: false, status: 400, error: 'sin_archivo', detail: 'Falta el archivo.' };
  if (archivo.size > MAXIMO) return { ok: false, status: 413, error: 'muy_grande', detail: 'El archivo pasa de 15 MB.' };
  const buffer = Buffer.from(await archivo.arrayBuffer());
  const enCsv = /\.csv$/i.test(archivo.name);
  // Un .docx y un .xlsx son un zip: empiezan por «PK». Un .doc antiguo tiene
  // el mismo contenedor que un .xls, así que se distingue por el nombre.
  const enExcel = /\.xlsx?$/i.test(archivo.name);
  const valido = enCsv ? !buffer.subarray(0, 4096).includes(0) : enExcel ? esXls(buffer) || esZip(buffer) : esZip(buffer);
  if (!valido) {
    return { ok: false, status: 415, error: 'formato', detail: 'Sube el Excel del SEACE (.xls o .xlsx), un CSV o el Word (.docx). Un PDF o un .doc antiguo hay que guardarlo antes como Excel o .docx.' };
  }
  const enHoja = enCsv || enExcel;
  let leido: PliegoImportado;
  try {
    leido = enHoja ? leerPliegoDeHoja(enCsv ? filasDeCsv(buffer) : await filasDeLaHoja(buffer)) : await leerPliegoDeWord(buffer);
  } catch (e) {
    return { ok: false, status: 422, error: 'ilegible', detail: enHoja ? (e as Error).message.slice(0, 200) : 'No se pudo leer el Word.' };
  }
  if (!leido.filas.length) return { ok: false, status: 422, error: 'sin_filas', detail: leido.avisos.join(' ') || 'El archivo no trae filas.' };
  return { ok: true, leido, enHoja };
}

/**
 * Lee la primera hoja de un Excel: `.xlsx` con exceljs y el `.xls` antiguo
 * con un lector propio.
 *
 * El SEACE descarga las consultas y observaciones en `.xls` (Excel 97-2003;
 * César mandó dos el 22/12/2026) y exceljs no lo abre. La librería que sí,
 * SheetJS, tiene en npm una versión con vulnerabilidades conocidas. De ese
 * formato aquí solo hace falta el texto de las celdas: el contenedor OLE, la
 * tabla de cadenas y las celdas de texto y número. Sin fórmulas, fechas ni
 * estilos. Todo lo que se lee del archivo va acotado: lo sube una persona.
 */

const FIN = 0xfffffff0;
const MAX_FILAS = 5000;
const MAX_COLUMNAS = 60;

export const esXls = (b: Buffer) => b.length > 512 && b.readUInt32BE(0) === 0xd0cf11e0 && b.readUInt32BE(4) === 0xa1b11ae1;
export const esZip = (b: Buffer) => b.subarray(0, 2).toString('latin1') === 'PK';

/** El flujo «Workbook» del contenedor OLE. */
function flujoDelLibro(b: Buffer): Buffer {
  const tam = 1 << b.readUInt16LE(30);
  if (tam !== 512 && tam !== 4096) throw new Error('El Excel no se pudo leer.');
  const sector = (n: number) => b.subarray((n + 1) * tam, (n + 2) * tam);
  const total = Math.ceil(b.length / tam);

  // Dónde está la tabla de asignación: 109 entradas en la cabecera y, en los
  // archivos grandes, una cadena de sectores más.
  const deLaTabla: number[] = [];
  for (let i = 0; i < 109; i++) deLaTabla.push(b.readUInt32LE(76 + i * 4));
  let siguiente = b.readUInt32LE(68);
  for (let v = 0; siguiente < FIN && v < total; v++) {
    const s = sector(siguiente);
    if (s.length < tam) break;
    for (let i = 0; i < tam / 4 - 1; i++) deLaTabla.push(s.readUInt32LE(i * 4));
    siguiente = s.readUInt32LE(tam - 4);
  }
  const fat: number[] = [];
  for (const n of deLaTabla) {
    if (n >= FIN) continue;
    const s = sector(n);
    for (let i = 0; i + 4 <= s.length; i += 4) fat.push(s.readUInt32LE(i));
  }
  const cadena = (desde: number): Buffer => {
    const partes: Buffer[] = [];
    // `total` corta un archivo dañado cuya cadena se muerde la cola.
    for (let s = desde, v = 0; s < FIN && v < total; s = fat[s] ?? FIN, v++) partes.push(sector(s));
    return Buffer.concat(partes);
  };

  const directorio = cadena(b.readUInt32LE(48));
  for (let i = 0; i + 128 <= directorio.length; i += 128) {
    const largo = directorio.readUInt16LE(i + 64);
    if (largo < 2 || largo > 64) continue;
    const nombre = directorio.toString('utf16le', i, i + largo - 2);
    if (nombre !== 'Workbook' && nombre !== 'Book') continue;
    const bytes = directorio.readUInt32LE(i + 120);
    // Por debajo de 4096 bytes el flujo va en los minisectores de la raíz.
    if (bytes >= b.readUInt32LE(56)) return cadena(directorio.readUInt32LE(i + 116)).subarray(0, bytes);
    const mini = cadena(directorio.readUInt32LE(116));
    const minifat = cadena(b.readUInt32LE(60));
    const partes: Buffer[] = [];
    for (let s = directorio.readUInt32LE(i + 116), v = 0; s < FIN && v < 64; v++) {
      partes.push(mini.subarray(s * 64, s * 64 + 64));
      s = s * 4 + 4 <= minifat.length ? minifat.readUInt32LE(s * 4) : FIN;
    }
    return Buffer.concat(partes).subarray(0, bytes);
  }
  throw new Error('El Excel no trae ninguna hoja.');
}

/**
 * La tabla de cadenas (SST). Se parte en bloques de 8 KB que cortan a mitad
 * de una cadena: el bloque siguiente empieza repitiendo si el texto va en
 * uno o en dos bytes por letra.
 */
function cadenas(bloques: Buffer[]): string[] {
  let n = 0;
  let p = 0;
  const quedan = () => n < bloques.length;
  const avanzar = () => {
    while (quedan() && p >= bloques[n].length) {
      n++;
      p = 0;
    }
  };
  const byte = () => {
    avanzar();
    if (!quedan()) throw new Error('fin');
    return bloques[n][p++];
  };
  const u16 = () => byte() | (byte() << 8);
  const u32 = () => (u16() | (u16() << 16)) >>> 0;
  const saltar = (k: number) => {
    for (let i = 0; i < k; i++) byte();
  };

  const salida: string[] = [];
  try {
    u32();
    const cuantas = u32();
    for (let i = 0; i < cuantas; i++) {
      const largo = u16();
      let marcas = byte();
      const formatos = marcas & 8 ? u16() : 0;
      const extra = marcas & 4 ? u32() : 0;
      let texto = '';
      for (let falta = largo; falta > 0; ) {
        if (p >= bloques[n].length) {
          avanzar();
          if (!quedan()) throw new Error('fin');
          marcas = (marcas & ~1) | (bloques[n][p++] & 1);
        }
        const ancho = marcas & 1 ? 2 : 1;
        const caben = Math.min(falta, Math.floor((bloques[n].length - p) / ancho));
        if (caben <= 0) throw new Error('fin');
        texto += bloques[n].toString(ancho === 2 ? 'utf16le' : 'latin1', p, p + caben * ancho);
        p += caben * ancho;
        falta -= caben;
      }
      saltar(formatos * 4 + extra);
      salida.push(texto);
    }
  } catch {
    // Un archivo cortado: valen las cadenas que se alcanzaron a leer.
  }
  return salida;
}

/** Un número guardado en 30 bits (RK). */
function deRk(rk: number): number {
  const base = rk & 2 ? rk >> 2 : (() => {
    const b = Buffer.alloc(8);
    b.writeUInt32LE((rk & 0xfffffffc) >>> 0, 4);
    return b.readDoubleLE(0);
  })();
  return rk & 1 ? base / 100 : base;
}

function filasDeXls(b: Buffer): string[][] {
  const libro = flujoDelLibro(b);
  const filas: string[][] = [];
  const poner = (f: number, c: number, valor: string) => {
    if (f >= MAX_FILAS || c >= MAX_COLUMNAS) return;
    (filas[f] ??= [])[c] = valor;
  };
  let sst: string[] = [];
  let hojas = 0;
  for (let p = 0; p + 4 <= libro.length; ) {
    const tipo = libro.readUInt16LE(p);
    const largo = libro.readUInt16LE(p + 2);
    const d = libro.subarray(p + 4, p + 4 + largo);
    p += 4 + largo;
    if (tipo === 0x2f) throw new Error('El Excel tiene contraseña. Quítasela y vuelve a cargarlo.');
    if (tipo === 0x809) {
      // El primer comienzo es el del libro; el segundo, el de la primera hoja.
      if (++hojas > 2) break;
    } else if (tipo === 0xfc) {
      const bloques = [d];
      while (p + 4 <= libro.length && libro.readUInt16LE(p) === 0x3c) {
        const l = libro.readUInt16LE(p + 2);
        bloques.push(libro.subarray(p + 4, p + 4 + l));
        p += 4 + l;
      }
      sst = cadenas(bloques);
    } else if (tipo === 0xfd && largo >= 10) {
      poner(d.readUInt16LE(0), d.readUInt16LE(2), sst[d.readUInt32LE(6)] ?? '');
    } else if (tipo === 0x203 && largo >= 14) {
      poner(d.readUInt16LE(0), d.readUInt16LE(2), String(d.readDoubleLE(6)));
    } else if (tipo === 0x27e && largo >= 10) {
      poner(d.readUInt16LE(0), d.readUInt16LE(2), String(deRk(d.readInt32LE(6))));
    } else if (tipo === 0xbd && largo >= 12) {
      const f = d.readUInt16LE(0);
      const c = d.readUInt16LE(2);
      for (let i = 0; 4 + i * 6 + 6 <= largo - 2; i++) poner(f, c + i, String(deRk(d.readInt32LE(4 + i * 6 + 2))));
    }
  }
  return Array.from(filas, (f) => Array.from(f ?? [], (v) => v ?? ''));
}

/**
 * Las filas de un CSV (prototipo de César, 21/12/2026). Excel en español lo
 * guarda con «;» y a veces en Windows-1252: el separador es el que más se
 * repite en la primera línea, y si el texto no es UTF-8 se lee como latin1.
 */
export function filasDeCsv(b: Buffer): string[][] {
  let t = b.toString('utf8').replace(/^\uFEFF/, '');
  if (t.includes('\uFFFD')) t = new TextDecoder('windows-1252').decode(b);
  const primera = t.split(/\r?\n/, 1)[0].replace(/"[^"]*"/g, '');
  const separador = [';', ',', '\t'].map((s) => ({ s, n: primera.split(s).length })).sort((x, y) => y.n - x.n)[0].s;
  const filas: string[][] = [];
  let fila: string[] = [];
  let celda = '';
  let entreComillas = false;
  const cerrarFila = () => {
    fila.push(celda);
    celda = '';
    filas.push(fila.slice(0, MAX_COLUMNAS));
    fila = [];
  };
  for (let i = 0; i < t.length && filas.length < MAX_FILAS; i++) {
    const c = t[i];
    if (entreComillas) {
      if (c !== '"') celda += c;
      else if (t[i + 1] === '"') celda += t[++i];
      else entreComillas = false;
    } else if (c === '"' && !celda.trim()) {
      entreComillas = true;
      celda = '';
    } else if (c === separador) {
      fila.push(celda);
      celda = '';
    } else if (c === '\n') cerrarFila();
    else if (c !== '\r') celda += c;
  }
  if (celda || fila.length) cerrarFila();
  return filas;
}

/** Las filas de la primera hoja, en texto. Lanza si el archivo no se lee. */
export async function filasDeLaHoja(b: Buffer): Promise<string[][]> {
  if (esXls(b)) return filasDeXls(b);
  const ExcelJS = (await import('exceljs')).default;
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(b as unknown as ArrayBuffer);
  const hoja = libro.worksheets[0];
  if (!hoja) return [];
  const filas: string[][] = [];
  hoja.eachRow({ includeEmpty: true }, (fila, n) => {
    if (n > MAX_FILAS) return;
    const celdas: string[] = [];
    for (let c = 1; c <= Math.min(fila.cellCount, MAX_COLUMNAS); c++) celdas.push(fila.getCell(c).text ?? '');
    filas[n - 1] = celdas;
  });
  return Array.from(filas, (f) => f ?? []);
}

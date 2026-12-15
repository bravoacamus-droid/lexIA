/**
 * Genera `src/lib/generadores/fichas/dic-texto.generado.ts` desde los PDF del
 * documento de información complementaria (DIC) de cada rubro.
 *
 * Los PDF son los de la lista de César (propuesta v4, 14/12/2026) que están en
 * `fichas/rubros-dic.ts`. No se guardan en el repositorio: se descargan aparte
 * y se pasa la carpeta. Cada archivo se reconoce por el nombre con que se
 * publica (el final de su enlace) o por `dic-<número del rubro>.pdf`.
 *
 *   npx tsx scripts/generar-dic-texto.ts <carpeta con los PDF>
 *
 * Usa `pdftotext` (viene con Git para Windows y con poppler). Cada línea
 * conserva su página para poder enlazarla, y su parte del DIC: requisitos del
 * proveedor, calidad del bien u otros. Un PDF escaneado sale sin texto y se
 * anota como tal: ese rubro se sigue cotejando a mano.
 *
 * Cuando Perú Compras publique una versión nueva: cambia el enlace y la
 * versión en `rubros-dic.ts`, descarga el PDF y vuelve a correr esto.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { RUBROS_DIC } from '../src/lib/generadores/fichas/rubros-dic';

type Parte = 'requisitos' | 'calidad' | 'otros';

const carpeta = process.argv[2];
if (!carpeta || !existsSync(carpeta)) {
  console.error('Uso: npx tsx scripts/generar-dic-texto.ts <carpeta con los PDF>');
  process.exit(1);
}
const archivos = readdirSync(carpeta).filter((f) => f.toLowerCase().endsWith('.pdf'));

const REPETIDO = /^(DOCUMENTO DE INFORMACI[OÓ]N COMPLEMENTARIA|APROBADO|RUBRO:.*|Versi[oó]n\s+\d+\s+P[aá]gina\s+\d+\s+de\s+\d+|P[aá]gina\s+\d+\s+de\s+\d+|\(contin[uú]a.*\)|\[.*cursiva.*)$/i;
const PARTE: Array<[RegExp, Parte]> = [
  [/^(1\.\s+REQUISITOS|Parte\s+I\s*[-–])/i, 'requisitos'],
  [/^(2\.\s+(COMPROBACI|VERIFICACI|CERTIFICACI)|Parte\s+II\s*[-–])/i, 'calidad'],
  [/^(3\.\s+OTROS|Parte\s+III\s*[-–])/i, 'otros'],
];

const salida: Array<{ numero: number; version: number | null; paginas: number; lineas: Array<[number, Parte, string]> }> = [];
for (const r of RUBROS_DIC) {
  const publicado = basename(r.pdf.split('?')[0]);
  const archivo = archivos.find((f) => f === publicado || f === `dic-${r.numero}.pdf`);
  if (!archivo) {
    console.warn(`⚠️  Rubro ${r.numero} (${r.rubro}): falta el PDF ${publicado}`);
    continue;
  }
  const texto = execFileSync('pdftotext', ['-enc', 'UTF-8', '-layout', join(carpeta, archivo), '-'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const paginas = texto.split('\f');
  const version = Number(/Versi[oó]n\s+(\d+)/i.exec(texto)?.[1]) || null;
  const lineas: Array<[number, Parte, string]> = [];
  let parte: Parte | null = null;
  paginas.forEach((pagina, i) => {
    for (const cruda of pagina.split('\n')) {
      // Se conserva la separación de columnas (tres espacios), no el relleno.
      const l = cruda.replace(/\s+$/, '').replace(/^\s+/, '').replace(/ {3,}/g, '   ');
      if (!l || REPETIDO.test(l)) continue;
      const nueva = PARTE.find(([re]) => re.test(l));
      if (nueva) parte = nueva[1];
      if (parte) lineas.push([i + 1, parte, l]);
    }
  });
  if (version !== null && r.version !== null && version !== r.version) {
    console.warn(`⚠️  Rubro ${r.numero}: el PDF dice versión ${version} y rubros-dic.ts, ${r.version}`);
  }
  console.log(`${lineas.length ? '✅' : '⚠️ '} Rubro ${r.numero}: ${lineas.length} líneas, ${paginas.length - 1} páginas${lineas.length ? '' : ' (sin texto: escaneado)'}`);
  salida.push({ numero: r.numero, version, paginas: paginas.length - 1, lineas });
}

const destino = join('src', 'lib', 'generadores', 'fichas', 'dic-texto.generado.ts');
writeFileSync(
  destino,
  [
    '// Generado por scripts/generar-dic-texto.ts desde los PDF del DIC de cada rubro. No editar a mano.',
    '// Cada línea: [página, parte, texto]. Solo servidor: no lo importes desde un componente.',
    "export type ParteDic = 'requisitos' | 'calidad' | 'otros';",
    'export interface TextoDic { numero: number; version: number | null; paginas: number; lineas: Array<[number, ParteDic, string]> }',
    `export const TEXTO_DIC: TextoDic[] = ${JSON.stringify(salida)};`,
    '',
  ].join('\n'),
);
console.log(`\nEscrito ${destino}`);

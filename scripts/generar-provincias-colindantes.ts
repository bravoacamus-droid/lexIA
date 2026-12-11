/**
 * Genera `src/lib/evaluacion/provincias-colindantes.generado.ts` desde los
 * límites provinciales del INEI (César, «Consideraciones para
 * bonificaciones», 11/12/2026: la «matriz de provincias colindantes»).
 *
 * Fuente: https://ide.inei.gob.pe/files/Provincia.rar (5,6 MB; dentro,
 * PROVINCIA.gpkg, un GeoPackage, que es SQLite). Los límites comparten los
 * mismos vértices: dos provincias colindan si tienen en común dos o más. Con
 * uno solo se tocan en un punto y van aparte: eso lo valora el comité.
 *
 * Uso (Node 22 o más): npx tsx scripts/generar-provincias-colindantes.ts <PROVINCIA.gpkg>
 */
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

type Fila = { nombre: string; geom: Uint8Array };
const archivo = process.argv[2];
if (!archivo) throw new Error('Falta la ruta de PROVINCIA.gpkg');

// Con require: los tipos de Node de este repo todavía no traen node:sqlite.
const { DatabaseSync } = createRequire(__filename)('node:sqlite') as {
  DatabaseSync: new (ruta: string, o: { readOnly: boolean }) => { prepare(sql: string): { all(): unknown[] } };
};
const filas = new DatabaseSync(archivo, { readOnly: true }).prepare('select nombprov as nombre, geom from PROVINCIA order by ccdd, ccpp').all() as Fila[];
if (filas.length !== 196) throw new Error(`Se esperaban 196 provincias y hay ${filas.length}`);

/** Los vértices de un polígono de GeoPackage (cabecera GP y WKB). */
function vertices(b: Uint8Array): Set<string> {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const puntos = new Set<string>();
  const leer = (o: number): number => {
    const le = v.getUint8(o) === 1;
    const entero = () => {
      const n = v.getUint32(o, le);
      o += 4;
      return n;
    };
    o += 1;
    const tipo = entero();
    const extra = Math.floor(tipo / 1000);
    const ancho = 8 * (2 + (extra === 3 ? 2 : extra > 0 ? 1 : 0));
    if (tipo % 1000 === 6) {
      for (let n = entero(); n > 0; n--) o = leer(o);
      return o;
    }
    if (tipo % 1000 !== 3) throw new Error(`Geometría ${tipo} no prevista`);
    for (let anillos = entero(); anillos > 0; anillos--) {
      for (let n = entero(); n > 0; n--, o += ancho) puntos.add(`${v.getFloat64(o, le).toFixed(6)},${v.getFloat64(o + 8, le).toFixed(6)}`);
    }
    return o;
  };
  leer(8 + [0, 32, 48, 48, 64][(v.getUint8(3) >> 1) & 7]);
  return puntos;
}

const duenos = new Map<string, number[]>();
filas.forEach((f, i) => vertices(f.geom).forEach((p) => duenos.set(p, [...(duenos.get(p) ?? []), i])));
const comunes = new Map<string, number>();
for (const l of duenos.values()) for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) comunes.set(`${l[a]}-${l[b]}`, (comunes.get(`${l[a]}-${l[b]}`) ?? 0) + 1);

const colindantes: Record<string, string[]> = Object.fromEntries(filas.map((f) => [f.nombre, []]));
const enUnPunto: Array<[string, string]> = [];
for (const [par, n] of comunes) {
  const [a, b] = par.split('-').map((k) => filas[Number(k)].nombre);
  if (n === 1) enUnPunto.push([a, b]);
  else {
    colindantes[a].push(b);
    colindantes[b].push(a);
  }
}
for (const [p, l] of Object.entries(colindantes)) {
  if (l.length === 0) throw new Error(`${p} quedó sin colindantes`);
  l.sort();
}

writeFileSync(
  'src/lib/evaluacion/provincias-colindantes.generado.ts',
  `// Generado con scripts/generar-provincias-colindantes.ts: no se edita a mano.
// Fuente: INEI, límites provinciales (ide.inei.gob.pe/files/Provincia.rar, 06/03/2026).
export const COLINDANTES: Record<string, string[]> = {
${Object.entries(colindantes).map(([p, l]) => `  ${JSON.stringify(p)}: ${JSON.stringify(l).replace(/,/g, ', ')},`).join('\n')}
};

/** Solo se tocan en un punto, sin límite en común. */
export const SE_TOCAN_EN_UN_PUNTO: Array<[string, string]> = [
${enUnPunto.map((p) => `  ${JSON.stringify(p).replace(',', ', ')},`).join('\n')}
];
`,
);
console.log(`${filas.length} provincias, ${comunes.size - enUnPunto.length} límites compartidos, ${enUnPunto.length} pares en un punto`);

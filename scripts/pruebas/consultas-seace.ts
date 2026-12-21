/**
 * Consultas y observaciones listas para el SEACE (César, doc 29, 21/12/2026):
 * texto plano, límites de cada campo, estados y columnas del Excel.
 * Sin base, sin red, sin IA. Todo el texto es sintético.
 *
 *   npx tsx scripts/pruebas/consultas-seace.ts
 */
import {
  absolucionEnTextoSeace,
  estadoEnElSeace,
  faltasParaSeace,
  faltasParaSeaceDeLaAbsolucion,
  filasParaSeace,
  formulacionEnTextoSeace,
  COLUMNAS_SEACE_ABSOLUCION,
  COLUMNAS_SEACE_FORMULACION,
} from '../../src/lib/consultas/seace';
import { pliegoAExcel } from '../../src/lib/consultas/excel';
import { cifrasQueNoCuadran, type Absolucion, type Formulacion } from '../../src/lib/consultas/tipos';

let fallas = 0;
function ok(cond: boolean, msg: string) {
  console.log(`${cond ? '✅' : '❌'} ${msg}`);
  if (!cond) fallas++;
}

const observacion: Formulacion = {
  id: 'f1',
  numero: 1,
  tipo: 'observacion',
  participante: 'Empresa de ejemplo S.A.C.',
  tema: 'Experiencia del personal clave',
  ubicacion: { seccion: 'Específica', numeral: '3.2', literal: 'B.3', pagina: '45' },
  cuerpo: [
    { rotulo: 'Referencia', parrafos: ['Numeral 3.2, literal B.3, página 45.'] },
    { rotulo: '1. Sustento Fáctico', parrafos: ['Las bases exigen **60 meses** de experiencia.', 'Ese plazo excede lo usual.'] },
    {
      rotulo: '2. Sustento Jurídico',
      parrafos: ['Se vulneran los siguientes principios:'],
      vinetas: [{ titulo: 'Libertad de concurrencia', texto: 'artículo 5 de la Ley N° 32069.' }],
    },
    { rotulo: '3. Solicitud', parrafos: ['Se solicita reducir el plazo a 36 meses.'] },
  ],
  normaVulnerada: 'Artículo 5 de la Ley N° 32069.',
  avisos: [],
};

console.log('— Texto plano para el campo del SEACE —');
const texto = formulacionEnTextoSeace(observacion);
ok(!texto.includes('**'), 'sin las negritas del escrito');
ok(texto.startsWith('Referencia: Numeral 3.2'), 'el rótulo va delante del primer párrafo');
ok(texto.includes('– Libertad de concurrencia: artículo 5'), 'las viñetas con raya y su título');
ok(texto.includes('\n\n1. Sustento Fáctico: Las bases exigen 60 meses'), 'un tramo por bloque');
ok(faltasParaSeace(observacion).length === 0, 'una observación normal cabe en el SEACE');

console.log('\n— Límites de cada campo —');
const larga: Formulacion = {
  ...observacion,
  ubicacion: { seccion: 'Específica', numeral: '3.2.1.4.5.6', literal: 'g), h), i) y j)', pagina: '12345' },
  normaVulnerada: 'Artículo 5 de la Ley N° 32069, numeral 44.6 del Reglamento, Directiva de ejemplo y principios de eficacia, eficiencia y libertad de concurrencia.',
  cuerpo: [{ rotulo: 'Referencia', parrafos: ['x'.repeat(5100)] }],
};
const faltas = faltasParaSeace(larga).join(' | ');
ok(/el numeral: 11 caracteres, el SEACE admite 10/.test(faltas), 'numeral de 11 caracteres');
ok(/el literal: 15 caracteres/.test(faltas), 'el literal «g), h), i) y j)» no cabe');
ok(/la página: 5 caracteres, el SEACE admite 4/.test(faltas), 'página de 5 cifras');
ok(/el texto: \d+ caracteres, el SEACE admite 5000/.test(faltas), 'texto de más de 5000');
ok(/el artículo y la norma: \d+ caracteres, el SEACE admite 100/.test(faltas), 'norma de más de 100');
ok(!faltasParaSeace({ ...larga, tipo: 'consulta', ubicacion: observacion.ubicacion, cuerpo: observacion.cuerpo }).length, 'en una consulta la norma no cuenta');

console.log('\n— Absolución: estado, análisis y precisión —');
const absolucion: Absolucion = {
  id: 'a1',
  numero: 1,
  decision: 'acoge_parcialmente',
  fundamentos: [{ rotulo: 'Facultad discrecional', parrafos: ['La entidad define sus requisitos.'] }],
  conclusion: 'En consecuencia, se reduce el plazo a **48 meses**.',
  precisionEnBases: 'Se reformula el literal B.3: 48 meses.',
  avisos: [],
};
const analisis = absolucionEnTextoSeace(absolucion);
ok(analisis.startsWith('SE ACOGE PARCIALMENTE\n\nFacultad discrecional: La entidad'), 'el análisis empieza por el veredicto');
ok(analisis.endsWith('se reduce el plazo a 48 meses.'), 'cierra con la conclusión, sin negritas');
ok(estadoEnElSeace('acoge') === 'Se acoge' && estadoEnElSeace('no_acoge') === 'No se acoge' && estadoEnElSeace('aclara') === null, 'los tres estados del SEACE; «Se aclara» no tiene casilla');
ok(faltasParaSeaceDeLaAbsolucion(absolucion).length === 0, 'una absolución normal cabe');
ok(
  /no se acoge, así que no se incorpora nada/.test(faltasParaSeaceDeLaAbsolucion({ ...absolucion, decision: 'no_acoge' }).join(' ')),
  'si no se acoge, la precisión contradice la decisión',
);
ok(/la precisión: 1001 caracteres/.test(faltasParaSeaceDeLaAbsolucion({ ...absolucion, precisionEnBases: 'p'.repeat(1001) }).join(' ')), 'precisión de más de 1000');

console.log('\n— La precisión dice lo mismo que la conclusión —');
{
  const caso = (conclusion: string, precisionEnBases: string, decision: Absolucion['decision'] = 'acoge_parcialmente') => cifrasQueNoCuadran({ ...absolucion, conclusion, precisionEnBases, decision });
  ok(/36 meses y la conclusión 60 meses/.test(caso('Se ratifica la experiencia de sesenta (60) meses.', 'Acreditar una experiencia mínima de treinta y seis (36) meses.').join()), '«(60) meses» en la conclusión y «(36) meses» en la precisión');
  ok(caso('Se reduce a 48 meses.', 'Se reformula el literal B.3: 48 meses.').length === 0, 'la misma cifra no avisa');
  ok(caso('Se reduce a 48 meses.', 'Local de 1 500 m² como mínimo.').length === 0, 'unidades distintas no se comparan');
  ok(caso('Se fija en 1,500 m².', 'Un área mínima de 1 500 m2.').length === 0, '«1,500 m²» y «1 500 m2» son lo mismo');
  ok(caso('Se reduce a 2 años.', 'Experiencia de 3 años.', 'no_acoge').length === 0, 'si no se acoge, lo avisa otra regla');
}

console.log('\n— Filas del Excel —');
const consulta: Formulacion = { ...observacion, id: 'f2', numero: 2, tipo: 'consulta', normaVulnerada: 'no debe salir' };
const [f1, f2] = filasParaSeace([observacion, consulta], null);
ok(f1.length === COLUMNAS_SEACE_FORMULACION.length && f1[1] === 'Observación' && f1[7] === 'Artículo 5 de la Ley N° 32069.', 'formulación: una columna por campo');
ok(f2[7] === '', 'la consulta va sin norma');
const [a1, a2] = filasParaSeace([observacion, consulta], [absolucion]);
ok(a1.length === COLUMNAS_SEACE_ABSOLUCION.length && a1[8] === 'Se acoge parcialmente' && a1[10].startsWith('Se reformula'), 'absolución: estado, análisis y precisión');
ok(a2[8] === '' && a2[9] === '', 'la que no tiene absolución queda en blanco');

(async () => {
  console.log('\n— El libro de Excel —');
  const ExcelJS = (await import('exceljs')).default;
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load((await pliegoAExcel({ encabezado: { procedimiento: '', numeroProcedimiento: '', objeto: '' }, formulaciones: [observacion, consulta], absoluciones: [absolucion] }, 'absolucion')) as never);
  const hoja = libro.getWorksheet('SEACE');
  ok(hoja?.getRow(1).getCell(9).value === 'Estado' && hoja.getRow(2).getCell(9).value === 'Se acoge parcialmente', 'la hoja tiene las columnas del SEACE y el estado');
  ok(String(hoja?.getRow(2).getCell(8).value).startsWith('Referencia: Numeral 3.2') && hoja?.rowCount === 3, 'el texto plano y una fila por solicitud');

  console.log(fallas ? `\n❌ ${fallas} falla(s)` : '\n✅ Todo bien');
  process.exit(fallas ? 1 : 0);
})();

/**
 * Consultas y observaciones como el prototipo de César (22/12/2026): cargar
 * un archivo o traer una formulación dentro del pliego abierto, el estado de
 * cada registro y el numeral de las bases que se cuestiona.
 * Con texto inventado. Sin base, sin red, sin IA.
 *
 *   npx tsx scripts/pruebas/consultas-prototipo.ts
 */
import { filasDeCsv } from '../../src/lib/documentos/hoja-xls';
import { leerPliegoDeHoja } from '../../src/lib/consultas/importar';
import { leerArchivoDeConsultas } from '../../src/lib/consultas/leer-archivo';
import { filasDeUnaFormulacion, mismoProcedimiento, nomenclaturaDe, partirNomenclatura, prepararIncorporacion, type FilaPorIncorporar } from '../../src/lib/consultas/incorporar';
import { comoTarea, diagnosticar, estadoDelRegistro, type EntradaDelPliego } from '../../src/lib/consultas/diagnostico';
import { extremoDeLasBases } from '../../src/lib/consultas/extremo-de-las-bases';
import { resumenDePliego } from '../../src/lib/consultas/resumen';
import { temaDe, type Absolucion, type Formulacion, type Ubicacion } from '../../src/lib/consultas/tipos';

let fallas = 0;
function ok(cond: boolean, msg: string) {
  console.log(`${cond ? '✅' : '❌'} ${msg}`);
  if (!cond) fallas++;
}

const UBICACION: Ubicacion = { seccion: 'Específica', numeral: '3.1', literal: '', pagina: '40' };
const fila = (numero: number, texto: string, participante = 'Ejemplo Uno S.A.C.'): FilaPorIncorporar & { participante: string } => ({ numero, tipo: 'consulta', participante, ubicacion: UBICACION, cuerpo: [{ rotulo: null, parrafos: [texto] }], normaVulnerada: '' });

(async () => {
  console.log('— Sumar al pliego abierto —');
  {
    const a = fila(1, '¿Se aceptan bienes equivalentes?');
    const r = prepararIncorporacion([a], [fila(7, '¿SE ACEPTAN bienes  equivalentes?'), fila(1, '¿Cuál es el plazo de entrega?'), fila(2, 'Precisar el lugar de entrega.')]);
    ok(r.duplicadas === 1, 'la que ya estaba no se repite, aunque venga con otro número y otras mayúsculas');
    ok(r.filas.map((f) => f.numero).join() === '3,2', `el número ocupado pasa al siguiente libre sin pisar los del origen (${r.filas.map((f) => f.numero).join()})`);
    ok(r.avisos.length === 1 && /N\.° 1 .*N\.° 3/.test(r.avisos[0]), 'y se avisa del cambio de número');
    ok(prepararIncorporacion([a], [fila(5, '¿Se aceptan bienes equivalentes?', 'Ejemplo Dos S.A.')]).filas.length === 1, 'dos participantes que preguntan lo mismo son dos registros');
    ok(prepararIncorporacion([], [fila(4, 'Uno.'), fila(9, 'Otro.')]).filas.map((f) => f.numero).join() === '4,9', 'en un pliego vacío se conserva la numeración del SEACE');
    ok(prepararIncorporacion([], [fila(1, '  ')]).filas.length === 0, 'una fila sin texto no entra');
  }
  {
    const f = { id: 'x', ...fila(1, 'Texto.', ''), tema: 'Plazo', avisos: [] } as Formulacion;
    const [r] = filasDeUnaFormulacion([f], 'Ejemplo Uno S.A.C.');
    ok(r.participante === 'Ejemplo Uno S.A.C.' && r.tema === 'Plazo', 'al traer una formulación viajan el tema y el participante del encabezado');
  }

  console.log('\n— ¿Es el mismo procedimiento? —');
  ok(mismoProcedimiento('CONCURSO PÚBLICO N° 006-2026-EJ/CS-1', '006-2026-EJ/CS-1'), 'con y sin el tipo delante');
  ok(mismoProcedimiento('CONCURSO PÚBLICO N° 006-2026-EJ/CS-1', 'CP N.° 006-2026-EJ/CS-1'), 'con el tipo escrito o en siglas');
  ok(!mismoProcedimiento('LP-ABR-5-2026-EJ-1', 'CP-ABR-5-2026-EJ-1'), 'una licitación y un concurso con el mismo número no lo son');
  ok(!mismoProcedimiento('LP-ABR-5-2026-EJ-1', 'LP-ABR-15-2026-EJ-1'), 'el 5 y el 15 tampoco');
  ok(!mismoProcedimiento('', 'LP-ABR-5-2026-EJ-1'), 'sin nomenclatura no se afirma');
  for (const t of ['CONCURSO PÚBLICO N.° 006-2026-EJ/CS-1', 'LP-ABR-5-2026-EJ-1', 'Concurso público de servicios']) ok(nomenclaturaDe(partirNomenclatura(t)) === t, `la nomenclatura va y vuelve igual: ${t}`);
  ok(partirNomenclatura('LICITACION PUBLICA N° 5-2026-EJ').procedimiento === 'LICITACION PUBLICA', 'el tipo y el número se separan');

  console.log('\n— El archivo —');
  {
    const csv = 'N.º;Tipo;Participante;RUC;Tema;Numeral;Consulta u observación;Análisis respecto de la consulta\r\n4;Consulta;Ejemplo Uno S.A.C.;20000000001;Plazo;3.2;"¿Desde cuándo; exactamente, corre el plazo?\nPrecisar.";\r\n5;Observación;Ejemplo Dos S.A.;20000000002;;3.4;"Se exige una ""marca"" determinada.";\r\n';
    const hoja = filasDeCsv(Buffer.from(csv, 'latin1'));
    ok(hoja.length === 3 && hoja[1][6].includes('; exactamente') && hoja[1][6].includes('\n') && hoja[2][6].includes('"marca"'), 'el CSV de Excel en español: «;», comillas, saltos de línea y tildes');
    const p = leerPliegoDeHoja(hoja);
    ok(p.filas.length === 2 && p.filas[0].numero === 4 && p.filas[0].ruc === '20000000001' && p.filas[0].tema === 'Plazo' && p.filas[1].tipo === 'observacion', 'se leen número, tipo, RUC y tema');
    const r = await leerArchivoDeConsultas(new File([Buffer.from(csv, 'latin1')], 'pliego.csv'));
    ok(r.ok && r.enHoja, 'el lector común acepta el CSV');
    const pdf = await leerArchivoDeConsultas(new File(['%PDF-1.7 x'], 'pliego.pdf'));
    ok(!pdf.ok && pdf.status === 415 && /Excel/.test(pdf.detail), 'un PDF se rechaza diciendo qué subir');
  }

  console.log('\n— Estado de cada registro —');
  {
    const base: EntradaDelPliego = { id: 'e', ...fila(1, 'Se solicita aceptar bienes equivalentes.'), tipo: 'observacion', participante: 'Ejemplo', tema: '', avisos: [], absolucion: null };
    ok(estadoDelRegistro(base, true) === 'pendiente' && diagnosticar(base, true).faltan.includes('la decisión'), 'sin respuesta está pendiente y dice qué falta');
    ok(estadoDelRegistro({ ...base, revisadaEn: '2026-12-22' }, true) === 'pendiente', 'no puede figurar revisado si le falta algo');
    const absolucion: Absolucion = {
      id: 'a', formulacionId: 'e', decision: 'acoge', fundamentos: [{ rotulo: 'Análisis', parrafos: ['El artículo 5 de la Ley recoge el principio de libertad de concurrencia y la finalidad pública de la contratación.'] }],
      conclusion: 'Se acoge la observación.', precisionEnBases: 'Se integra: «o equivalente».', avisos: [],
    } as unknown as Absolucion;
    const lista = { ...base, absolucion };
    ok(diagnosticar(lista, true).faltan.length === 0, `completa: no le falta nada (${diagnosticar(lista, true).faltan.join('; ')})`);
    ok(estadoDelRegistro(lista, true) === 'por_validar', 'completa y sin el visto: por validar');
    ok(estadoDelRegistro({ ...lista, revisadaEn: '2026-12-22' }, true) === 'revisado', 'con el visto: revisado');
    const sinFuente = { ...lista, absolucion: { ...absolucion, fundamentos: [{ rotulo: 'Análisis', parrafos: ['Es conveniente para todos.'] }] } };
    ok(diagnosticar(sinFuente, true).faltan.some((f) => /fuente/.test(f)), 'sin norma ni documento citado falta la fuente');
    ok(diagnosticar(sinFuente, true).conviene.some((c) => /finalidad/.test(c)), 'la finalidad pública se recomienda, no se exige');
    ok(diagnosticar({ ...lista, absolucion: { ...absolucion, precisionEnBases: 'Se integra: [precisar el plazo].' } }, true).faltan.some((f) => /precisar el plazo/.test(f)), 'lo que quedó entre corchetes hay que completarlo');
  }
  ok(
    ['los fundamentos', 'la conclusión', 'la cita «art. 5»', 'el texto: 9000 caracteres, el SEACE admite 4000', 'la precisión dice 36 meses y la conclusión 48 meses', 'la precisión: no se acoge, así que no se incorpora nada a las bases', 'completar «[precisar el plazo]»']
      .map((f) => comoTarea(f).split(' ')[0])
      .join() === 'Faltan,Falta,Comprobar,Acortar,Corregir:,Quitar,Completar',
    'cada punto del diagnóstico se dice como lo que hay que hacer',
  );
  ok(temaDe({ tema: '', ubicacion: UBICACION, cuerpo: [{ rotulo: 'Referencia', parrafos: ['Capítulo III.'] }, { rotulo: 'Consulta', parrafos: ['¿Se admite la entrega parcial?'] }] }) === '¿Se admite la entrega parcial?', 'sin tema se enseña el comienzo de lo que se plantea, no la referencia');

  console.log('\n— El numeral de las bases —');
  {
    const relleno = (n: number) => `${'Disposición general del procedimiento de ejemplo sin relación. '.repeat(60)}\n${n}\n`;
    const bases = `ÍNDICE\n3.1 GARANTÍA ........ 40\n${relleno(1)}3.10 OTRA COSA\nNada.\n${relleno(2)}3.1 GARANTÍA COMERCIAL\nEl proveedor otorga garantía comercial de veinticuatro meses contra defectos de fabricación.\n${relleno(3)}`;
    const t = extremoDeLasBases(bases, { tema: 'Garantía comercial', ubicacion: UBICACION, cuerpo: [{ rotulo: null, parrafos: ['Se solicita reducir la garantía comercial contra defectos de fabricación.'] }] });
    ok(t.includes('veinticuatro meses') && t.length <= 6000, 'toma el numeral en su sitio y no la línea del índice');
    ok(extremoDeLasBases('', { tema: '', ubicacion: UBICACION, cuerpo: [] }) === '', 'sin bases no inventa nada');
  }

  console.log('\n— La lista —');
  {
    const r = resumenDePliego({ id: '1', cara: 'absolucion', procedimiento: 'LP', numero_procedimiento: '1-2026-EJ', objeto: 'Compra de ejemplo', entidad: null, referencia_bases: null, created_at: '', updated_at: '', eliminado_en: null, entradas_consulta: [{ revisada_en: null }, { revisada_en: '2026-12-22' }] });
    ok(r.registros === 2 && r.revisados === 1 && r.denominacion === 'Compra de ejemplo' && r.nomenclatura === 'LP N.° 1-2026-EJ', 'cuenta registros y revisados');
  }

  console.log(fallas ? `\n${fallas} falla(s)` : '\nTodo en orden');
  process.exit(fallas ? 1 : 0);
})();

/**
 * Fase 5 del documento 32 de César (28/12/2026): el Word de consultas y
 * observaciones con su diseño y los apartados de la evaluación de bases.
 * Textos inventados. Sin base, sin red, sin IA.
 *
 *   npx tsx scripts/pruebas/doc32-consultas-word.ts [carpeta]
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import JSZip from 'jszip';
import { conApartados, sinNormaVacia } from '../../src/lib/consultas/apartados';
import { tramosDelHallazgo } from '../../src/lib/consultas/desde-las-bases';
import { diagnosticar } from '../../src/lib/consultas/diagnostico';
import { piezasDelPliego, pliegoADocx } from '../../src/lib/consultas/documento';
import { leerPliegoDeWord } from '../../src/lib/consultas/importar';
import { faltasDeFormulacion, TRAMOS_DE_OBSERVACION, type Formulacion, type Pliego, type Tramo } from '../../src/lib/consultas/tipos';
import type { HallazgoBases } from '../../src/lib/evaluacion/bases/tipos';

let fallos = 0;
function ok(cond: boolean, msg: string, extra?: unknown) {
  console.log(`${cond ? '✅' : '❌'} ${msg}${cond || extra === undefined ? '' : ` → ${JSON.stringify(extra)}`}`);
  if (!cond) fallos++;
}
const rotulos = (c: Tramo[]) => c.map((t) => t.rotulo).join(' | ');
const de = (c: Tramo[], r: string) => c.find((t) => t.rotulo === r);

const PARTES = {
  dicen: 'Qué dicen las bases\nPiden camionetas con una antigüedad máxima de dos años.',
  norma: 'Qué dice la norma\n• Artículo 5 de la Ley N° 32069: las entidades evitan exigencias innecesarias.\n• Artículo 44 del Reglamento: el requerimiento se sustenta.',
  permitido: 'Cuándo está permitido\nCuando el estudio de mercado lo justifica.',
  porque: 'Por qué no se cumple\nNo hay ningún sustento de esa antigüedad.\nTampoco se dice cómo se acredita.',
  pasa: 'Qué puede pasar si queda así\nMenos proveedores presentarían su oferta.',
};
const base = {
  id: 'h1',
  tipo: 'modificacion',
  seccion: 'Específica',
  capitulo: 'CAPÍTULO III',
  numeral: '3.2',
  literal: 'B.1',
  pagina: 41,
  titulo: 'Antigüedad de los vehículos sin sustento',
  enLasBases: 'Antigüedad máxima: dos (2) años.',
  analisis: Object.values(PARTES).join('\n\n'),
  norma: 'Artículo 5 de la Ley N° 32069',
  fuentes: [{ tipo: 'opinion', numero: 'Opinión N° D000001-2026-EJEMPLO', criterio: 'La antigüedad se sustenta.' }],
  paraElProveedor: { tipo: 'observacion', solicitud: 'Que se acepte una antigüedad de cinco años.' },
} as unknown as HallazgoBases;

async function main() {
  console.log('── De la evaluación al escrito ──');
  const o = tramosDelHallazgo(base);
  ok(rotulos(o) === TRAMOS_DE_OBSERVACION.join(' | '), 'la observación lleva los seis apartados, en orden', rotulos(o));
  ok(o[0].parrafos[0] === 'Sección Específica de las bases, Capítulo III, numeral 3.2, literal B.1, página 41. Asunto: Antigüedad de los vehículos sin sustento.', 'la referencia dice dónde está', o[0].parrafos[0]);
  ok(o[1].parrafos[0] === 'Las bases establecen: «Antigüedad máxima: dos (2) años».' && o[1].parrafos.length === 2, 'la transcripción va primero y lo que explica el análisis se conserva', o[1]);
  const v = de(o, 'Qué dice la norma')?.vinetas ?? [];
  ok(v.length === 4 && v[0].titulo === 'Artículo 5 de la Ley N° 32069' && v[2].titulo === 'Cuándo está permitido' && v[3].texto === 'La antigüedad se sustenta.', 'cada norma en su viñeta, con la fuente que el análisis no nombraba', v);
  const entero = JSON.stringify(o);
  const lineas = Object.values(PARTES).flatMap((p) => p.split('\n').slice(1)).map((l) => l.replace(/^• [^:]+: /, ''));
  ok(lineas.every((l) => entero.includes(l)), 'no se pierde ni se resume nada del análisis', lineas.filter((l) => !entero.includes(l)));

  const c = tramosDelHallazgo({ ...base, enLasBases: '', fuentes: [], analisis: 'Qué dicen las bases\nNo dicen dónde se entrega.\n\nPor qué conviene aclararlo\nEl flete cambia según el lugar.', paraElProveedor: { tipo: 'consulta', solicitud: '¿Dónde se entrega?' } } as unknown as HallazgoBases);
  ok(rotulos(c) === 'Referencia | Qué dicen las bases | Por qué conviene aclararlo | Solicitud', 'la consulta conserva el análisis, no denuncia y no lleva apartados vacíos', rotulos(c));
  const porCodigo = tramosDelHallazgo({ ...base, analisis: 'Qué dicen las bases\nLa suma no da el total.\n\nQué ha resuelto el OECE\nEl cuadro debe cuadrar.\n\n¿Cómo afecta a la competencia?\nNadie sabe qué ofertar.' } as HallazgoBases);
  ok(de(porCodigo, 'Por qué no se cumple')?.parrafos[0] === 'La suma no da el total.' && de(porCodigo, 'Qué puede pasar si queda así')?.parrafos[0] === 'Nadie sabe qué ofertar.' && de(porCodigo, 'Qué dice la norma')?.vinetas?.[0].texto === 'El cuadro debe cuadrar.', 'los controles por código caen en sus apartados', porCodigo);
  const antiguo = tramosDelHallazgo({ ...base, analisis: 'Un análisis de antes, sin partes.' } as HallazgoBases);
  ok(de(antiguo, 'Por qué no se cumple')?.parrafos[0] === 'Un análisis de antes, sin partes.', 'un análisis de antes va entero al porqué');

  console.log('\n── Lo guardado con los rótulos anteriores ──');
  const viejo: Tramo[] = [
    { rotulo: 'Referencia', parrafos: ['Numeral 3.2.'] },
    { rotulo: '1. Sustento Fáctico', parrafos: ['Se piden 60 meses.', 'Es excesivo.'] },
    { rotulo: '2. Sustento Jurídico', parrafos: ['Se vulnera:'], vinetas: [{ titulo: 'Artículo 5', texto: 'concurrencia.' }] },
    { rotulo: '3. Solicitud', parrafos: ['Reducir a 36.'] },
  ];
  const nuevo = conApartados(viejo, 'observacion');
  ok(rotulos(nuevo) === 'Referencia | Qué dicen las bases | Qué dice la norma | Por qué no se cumple | Solicitud', 'se ordenan en los apartados nuevos', rotulos(nuevo));
  ok(JSON.stringify(nuevo).includes('Es excesivo.') && conApartados(nuevo, 'observacion') === nuevo, 'sin perder texto, y lo que ya está bien no se toca');
  ok(rotulos(conApartados([viejo[0], { rotulo: 'Consulta', parrafos: ['¿Dónde?'] }], 'consulta')) === 'Referencia | Solicitud', 'la consulta antigua pasa a «Solicitud»');
  const libre: Tramo[] = [{ rotulo: null, parrafos: ['Texto de un participante.'] }];
  ok(conApartados(libre, 'observacion') === libre, 'un texto sin rótulos se queda como está');

  const sinNorma: Tramo[] = [
    { rotulo: 'Qué dice la norma', parrafos: ['No se incluye citación alguna al no contarse con sustento normativo disponible en la presente oportunidad.'] },
    { rotulo: 'Solicitud', parrafos: ['Precisar los supuestos.'] },
  ];
  ok(rotulos(sinNormaVacia(sinNorma)) === 'Solicitud', 'la IA no deja escrito que le faltó una norma: el apartado se quita');
  ok(sinNormaVacia([{ rotulo: 'Qué dice la norma', parrafos: ['No se ha registrado sustento del artículo 5 de la Ley.'] }]).length === 0, 'aunque nombre un artículo');
  ok(sinNormaVacia(o).length === 6 && sinNormaVacia([{ rotulo: 'Qué dice la norma', parrafos: ['El artículo 5 de la Ley N° 32069 promueve la participación.'] }]).length === 1, 'la norma que sí se cita se conserva');

  console.log('\n── Lo que falta ──');
  const f = (tipo: Formulacion['tipo'], cuerpo: Tramo[], numero = 1): Formulacion => ({
    id: String(numero), numero, tipo, participante: '', tema: '', ubicacion: { seccion: 'Específica', numeral: '3.2', literal: 'B.1', pagina: '41' }, cuerpo,
    normaVulnerada: tipo === 'observacion' ? 'artículo 5 de la Ley N° 32069; artículo 44 del Reglamento' : '', avisos: [],
  });
  ok(faltasDeFormulacion(f('observacion', o)).length === 0 && faltasDeFormulacion(f('consulta', c)).length === 0, 'completos: no falta nada', [faltasDeFormulacion(f('observacion', o)), faltasDeFormulacion(f('consulta', c))]);
  ok(faltasDeFormulacion(f('observacion', o.filter((t) => t.rotulo !== 'Qué dice la norma'))).some((x) => /Qué dice la norma/.test(x)), 'una observación sin norma está incompleta');
  ok(faltasDeFormulacion(f('observacion', o.filter((t) => t.rotulo !== 'Qué puede pasar si queda así'))).length === 0, 'la consecuencia es según el hallazgo: no se exige');
  const corchete = o.map((t) => (t.rotulo === 'Qué dicen las bases' ? { ...t, parrafos: ['«[CONSIGNAR PLAZO]».'] } : t));
  ok(!diagnosticar({ ...f('observacion', corchete), absolucion: null } as never, false).faltan.some((x) => /CONSIGNAR/.test(x)), 'un corchete copiado de las bases no se pide completar');

  console.log('\n── El Word ──');
  const largo = o.map((t) => (t.rotulo === 'Por qué no se cumple' ? { ...t, parrafos: Array.from({ length: 30 }, (_, i) => `Párrafo ${i + 1} del análisis, que sigue en la hoja siguiente cuando no cabe en esta porque el sustento se conserva completo.`) } : t));
  const pliego: Pliego = {
    encabezado: { procedimiento: 'Concurso Público de Ejemplo', numeroProcedimiento: '001-2026-EJ-1', objeto: 'Servicio de transporte de ejemplo', entidad: 'Entidad de Ejemplo', referenciaBases: '', participante: '' },
    formulaciones: [f('observacion', o), f('consulta', c, 2), f('observacion', largo, 3), f('observacion', viejo, 4)],
    absoluciones: [],
  };
  const piezas = JSON.stringify(piezasDelPliego(pliego, 'formulacion', new Date('2026-12-29T03:00:00Z')));
  ok(!/Sustento F|Sustento J/i.test(piezas), 'nunca «Sustento Fáctico» ni «Sustento Jurídico», ni en lo guardado antes');
  ok(piezas.includes('"valor":"28/12/2026"'), 'la fecha es la de Lima');
  ok(/"etiqueta":"Bases de referencia","valor":""/.test(piezas) && !/"etiqueta":"Participante"/.test(piezas), 'lo que no se conoce queda en blanco; el participante, solo si lo hay', piezas.slice(0, 900));
  const word = await pliegoADocx(pliego, 'formulacion');
  const zip = await JSZip.loadAsync(word);
  const xml = await zip.file('word/document.xml')!.async('string');
  ok(/<w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/.test(xml) && /w:top="850" w:right="850" w:bottom="850" w:left="850"/.test(xml), 'A4 apaisado con 1,5 cm de margen');
  const colores = [...new Set(Array.from(xml.matchAll(/w:(?:fill|color)="([0-9A-Fa-f]{6})"/g), (m) => m[1]))];
  ok(colores.every((x) => ['CBD6E4', 'E3EBF3', '404040', '000000'].includes(x)), 'solo los colores de la paleta', colores);
  const letras = [...new Set(Array.from(xml.matchAll(/<w:sz w:val="(\d+)"/g), (m) => m[1]))].sort().join();
  ok(letras === '20,22,24', 'Arial 10; 11 en la nomenclatura y 12 en el título', letras);
  const anchos = Array.from(xml.matchAll(/<w:gridCol w:w="(\d+)"\/>/g), (m) => Number(m[1])).slice(-8);
  ok(Math.abs(anchos.reduce((s, a) => s + a, 0) - 15138) < 6 && Math.abs(anchos[6] - 7484) < 10, 'ocho columnas: 26,7 cm, y 13,2 la del escrito', anchos);
  ok(xml.includes('w:tblHeader') && !/<w:cantSplit\/>/.test(xml.slice(xml.indexOf('Párrafo 1 del'))), 'la cabecera se repite y las filas largas pasan de hoja');
  ok(!(await Promise.all(Object.keys(zip.files).filter((n) => /header|footer/.test(n)).map((n) => zip.file(n)!.async('string')))).join().includes('<w:drawing'), 'sin logotipo');
  const vuelta = await leerPliegoDeWord(word);
  ok(vuelta.filas.length === 4 && vuelta.encabezado.entidad === 'Entidad de Ejemplo' && vuelta.encabezado.objeto.toLowerCase() === 'servicio de transporte de ejemplo', 'el Word se puede volver a cargar', vuelta.encabezado);
  ok(rotulos(vuelta.filas[0].cuerpo) === rotulos(o) && de(vuelta.filas[0].cuerpo, 'Qué dice la norma')?.vinetas?.length === 4, 'con sus apartados y viñetas', vuelta.filas[0].cuerpo);

  const absuelto: Pliego = { ...pliego, formulaciones: pliego.formulaciones.slice(0, 2), absoluciones: [{ id: 'a', numero: 1, decision: 'acoge', fundamentos: [{ rotulo: 'Razonabilidad', parrafos: ['No hay sustento.'] }], conclusion: 'En consecuencia, se modifica.', precisionEnBases: 'Cinco años.', avisos: [] }] };
  const wordA = await pliegoADocx(absuelto, 'absolucion');
  const xmlA = await (await JSZip.loadAsync(wordA)).file('word/document.xml')!.async('string');
  ok(/ABSOLUCIÓN DE CONSULTAS/.test(xmlA) && /SE ACOGE/.test(xmlA) && /Cinco años/.test(xmlA), 'la absolución, con el mismo diseño');

  if (process.argv[2]) {
    writeFileSync(join(process.argv[2], 'doc32-consultas.docx'), word);
    writeFileSync(join(process.argv[2], 'doc32-absolucion.docx'), wordA);
  }
  console.log(fallos ? `\n❌ ${fallos} fallos` : '\n✅ Todo bien');
  process.exit(fallos ? 1 : 0);
}
void main();

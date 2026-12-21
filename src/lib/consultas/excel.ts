/**
 * El Excel con los campos de los formularios del SEACE, una fila por
 * solicitud (César, doc 29, 21/12/2026). Sirve para repartir el registro
 * entre varias personas o archivarlo; el SEACE no lo importa.
 */
import type { Pliego } from './tipos';
import { COLUMNAS_SEACE_ABSOLUCION, COLUMNAS_SEACE_FORMULACION, filasParaSeace } from './seace';

export async function pliegoAExcel(pliego: Pliego, cara: 'formulacion' | 'absolucion'): Promise<Buffer> {
  const { default: ExcelJS } = await import('exceljs');
  const libro = new ExcelJS.Workbook();
  const hoja = libro.addWorksheet('SEACE');
  const esAbsolucion = cara === 'absolucion';
  const columnas = esAbsolucion ? COLUMNAS_SEACE_ABSOLUCION : COLUMNAS_SEACE_FORMULACION;
  hoja.columns = columnas.map((c) => ({
    header: c,
    width: /Consulta|Análisis|Precisión/.test(c) ? 70 : /norma|Participante/.test(c) ? 30 : 12,
  }));
  hoja.getRow(1).font = { bold: true };
  for (const fila of filasParaSeace(pliego.formulaciones, esAbsolucion ? pliego.absoluciones : null)) hoja.addRow(fila);
  hoja.eachRow((r) => {
    r.alignment = { vertical: 'top', wrapText: true };
  });
  return Buffer.from(await libro.xlsx.writeBuffer());
}

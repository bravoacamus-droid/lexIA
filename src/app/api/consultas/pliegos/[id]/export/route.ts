import { NextResponse } from 'next/server';
import { leerPliego } from '@/lib/consultas/repositorio';
import { pliegoADocx } from '@/lib/consultas/documento';
import { COLUMNAS_SEACE_ABSOLUCION, COLUMNAS_SEACE_FORMULACION, filasParaSeace } from '@/lib/consultas/seace';
import { cabeceraDescarga, nombreDeArchivo } from '@/lib/descargas/nombre-archivo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET — el documento en Word, con la tabla del modelo, o en Excel con las
 * columnas de los formularios del SEACE (`?formato=excel`).
 *
 * `?numeros=1,4,7` descarga solo las solicitudes marcadas: la barra del
 * editor decía «3 marcadas» y bajaba el pliego entero (César, doc 29,
 * 21/12/2026).
 */
export async function GET(req: Request, { params }: { params: { id: string } }) {
  const guardado = await leerPliego(params.id);
  if (!guardado) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const url = new URL(req.url);
  const numeros = new Set(
    (url.searchParams.get('numeros') ?? '')
      .split(',')
      .map((n) => Number.parseInt(n, 10))
      .filter((n) => Number.isFinite(n)),
  );
  const pliego =
    numeros.size > 0
      ? {
          ...guardado,
          formulaciones: guardado.formulaciones.filter((f) => numeros.has(f.numero)),
          absoluciones: guardado.absoluciones.filter((a) => numeros.has(a.numero)),
        }
      : guardado;

  const esAbsolucion = pliego.cara === 'absolucion';
  const titulo = esAbsolucion ? 'Absolución de consultas y observaciones' : 'Formulación de consultas y observaciones';
  const base = nombreDeArchivo(`${titulo} — ${pliego.encabezado.numeroProcedimiento || pliego.encabezado.procedimiento || 'sin número'}`);

  if (url.searchParams.get('formato') === 'excel') {
    const { default: ExcelJS } = await import('exceljs');
    const libro = new ExcelJS.Workbook();
    const hoja = libro.addWorksheet('SEACE');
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
    const buffer = Buffer.from(await libro.xlsx.writeBuffer());
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': cabeceraDescarga(`${base}.xlsx`),
      },
    });
  }

  const buffer = await pliegoADocx(pliego, pliego.cara);
  return new NextResponse(buffer as unknown as BodyInit, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': cabeceraDescarga(`${base}.docx`),
    },
  });
}

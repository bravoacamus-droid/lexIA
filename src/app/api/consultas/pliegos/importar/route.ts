import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { leerPliegoDeHoja, leerPliegoDeWord } from '@/lib/consultas/importar';
import { esXls, filasDeLaHoja } from '@/lib/documentos/hoja-xls';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MAXIMO = 15 * 1024 * 1024;

/**
 * POST — crea un pliego desde el Word de una formulación o de una
 * absolución (César, doc 29, 21/12/2026: «cargar el archivo» en vez de
 * transcribir). La lectura es por código (`consultas/importar.ts`): no usa
 * el modelo y no cobra, como crear un pliego vacío. Redactar sí cobra.
 *
 * También lee el Excel que se descarga del SEACE (.xls o .xlsx; César, doc 30,
 * 22/12/2026), que trae las solicitudes de todos los participantes.
 *
 * Multipart: `archivo` (.docx, .xls o .xlsx) y, opcional, `cara` para forzar el lado
 * cuando el Word no lo dice.
 */
export async function POST(req: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const datos = await req.formData().catch(() => null);
  const archivo = datos?.get('archivo');
  if (!(archivo instanceof File)) return NextResponse.json({ error: 'sin_archivo', detail: 'Falta el archivo.' }, { status: 400 });
  if (archivo.size > MAXIMO) return NextResponse.json({ error: 'muy_grande', detail: 'El archivo pasa de 15 MB.' }, { status: 413 });
  const buffer = Buffer.from(await archivo.arrayBuffer());
  // Un .docx y un .xlsx son un zip: empiezan por «PK». Un .doc antiguo tiene
  // el mismo contenedor que un .xls, así que se distingue por el nombre.
  const enExcel = /\.xlsx?$/i.test(archivo.name);
  if (enExcel ? !(esXls(buffer) || buffer.subarray(0, 2).toString('latin1') === 'PK') : buffer.subarray(0, 2).toString('latin1') !== 'PK') {
    return NextResponse.json({ error: 'formato', detail: 'Sube el Word (.docx) o el Excel del SEACE (.xls o .xlsx). Si lo tienes en .doc o PDF, guárdalo como .docx.' }, { status: 415 });
  }

  let leido;
  try {
    leido = enExcel ? leerPliegoDeHoja(await filasDeLaHoja(buffer)) : await leerPliegoDeWord(buffer);
  } catch (e) {
    return NextResponse.json({ error: 'ilegible', detail: enExcel ? (e as Error).message.slice(0, 200) : 'No se pudo leer el Word.' }, { status: 422 });
  }
  if (!leido.filas.length) {
    return NextResponse.json({ error: 'sin_filas', detail: leido.avisos.join(' ') || 'El archivo no trae filas.' }, { status: 422 });
  }
  const pedida = datos?.get('cara');
  // Un Word de absolución solo puede ser una absolución: sus celdas son respuestas.
  const yaAbsuelto = !enExcel && leido.cara === 'absolucion';
  const cara = !yaAbsuelto && (pedida === 'formulacion' || pedida === 'absolucion') ? pedida : leido.cara;
  const e = leido.encabezado;

  const { data: pliego, error } = await supabase
    .from('pliegos_consultas')
    .insert({
      user_id: user.id,
      cara,
      procedimiento: e.procedimiento.slice(0, 400),
      numero_procedimiento: e.numeroProcedimiento.slice(0, 120),
      objeto: e.objeto.slice(0, 4000),
      participante: (e.participante ?? '').slice(0, 300),
      entidad: (e.entidad ?? '').slice(0, 200),
      referencia_bases: (e.referenciaBases ?? '').slice(0, 300),
      bases_nombre: null,
    } as never)
    .select('id')
    .single();
  if (error || !pliego) return NextResponse.json({ error: 'insert_failed', detail: error?.message }, { status: 500 });
  const id = (pliego as { id: string }).id;

  const filas = leido.filas.map((f) => ({
    pliego_id: id,
    numero: f.numero,
    tipo: f.tipo,
    participante: (f.participante ?? '').slice(0, 300),
    seccion: f.ubicacion.seccion,
    numeral: f.ubicacion.numeral.slice(0, 60),
    literal: f.ubicacion.literal.slice(0, 40),
    pagina: f.ubicacion.pagina.slice(0, 20),
    cuerpo: f.cuerpo,
    norma_vulnerada: f.normaVulnerada.slice(0, 2000),
    ...(f.absolucion
      ? {
          decision: f.absolucion.decision,
          termino: f.absolucion.termino ?? '',
          fundamentos: f.absolucion.fundamentos,
          conclusion: f.absolucion.conclusion.slice(0, 4000),
          precision_en_bases: f.absolucion.precisionEnBases.slice(0, 8000),
        }
      : {}),
  }));
  const { error: errorFilas } = await supabase.from('entradas_consulta').insert(filas as never);
  if (errorFilas) {
    // Sin sus filas el pliego no sirve: se quita para no dejarlo a medias.
    await supabase.from('pliegos_consultas').delete().eq('id', id).eq('user_id', user.id);
    return NextResponse.json({ error: 'insert_failed', detail: errorFilas.message }, { status: 500 });
  }

  return NextResponse.json({ id, filas: filas.length, avisos: leido.avisos });
}

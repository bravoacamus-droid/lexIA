import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { carpetaDelPliego, guardarOriginal } from '@/lib/archivos/originales';
import { leerArchivoDeConsultas } from '@/lib/consultas/leer-archivo';
import { filasDeUnaFormulacion, MAX_FILAS_DEL_PLIEGO, mismoProcedimiento, nomenclaturaDe, prepararIncorporacion, type FilaPorIncorporar } from '@/lib/consultas/incorporar';
import { SIN_PROCEDIMIENTO } from '@/lib/consultas/importar';
import { aFormulacion, COLUMNAS_ENTRADA, filaParaGuardar, leerPliego, type FilaEntrada } from '@/lib/consultas/repositorio';
import { textoDelEscrito, type Encabezado } from '@/lib/consultas/tipos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const DeAlexia = z.object({ formulacionId: z.string().uuid(), confirmar: z.boolean().default(false) });

/**
 * POST — suma consultas y observaciones a un pliego abierto (César,
 * 22/12/2026). Dos orígenes:
 *
 *   · multipart `archivo`: el Excel del SEACE, un CSV o el Word;
 *   · JSON `{ formulacionId }`: una formulación propia hecha con A-LexIA,
 *     sin descargarla ni volver a cargarla.
 *
 * Sin `confirmar` no escribe: devuelve la vista previa. No usa el modelo ni
 * cobra; absolver cada una sí.
 */
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const pliego = await leerPliego(params.id);
  if (!pliego || pliego.eliminadoEn) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  let filas: FilaPorIncorporar[];
  let origen: Encabezado;
  let confirmar: boolean;
  let basesDe: string | null = null;
  let subido: File | null = null;
  const avisos: string[] = [];
  if ((req.headers.get('content-type') ?? '').includes('application/json')) {
    const p = DeAlexia.safeParse(await req.json().catch(() => null));
    if (!p.success) return NextResponse.json({ error: 'invalid_payload' }, { status: 400 });
    const f = p.data.formulacionId === params.id ? null : await leerPliego(p.data.formulacionId);
    if (!f || f.eliminadoEn || f.cara !== 'formulacion') return NextResponse.json({ error: 'not_found', detail: 'No se encontró esa formulación.' }, { status: 404 });
    filas = filasDeUnaFormulacion(f.formulaciones, f.encabezado.participante ?? '');
    origen = f.encabezado;
    confirmar = p.data.confirmar;
    if (!pliego.conBases && f.conBases) basesDe = f.id;
  } else {
    const datos = await req.formData().catch(() => null);
    const enviado = datos?.get('archivo');
    if (enviado instanceof File) subido = enviado;
    const r = await leerArchivoDeConsultas(enviado);
    if (!r.ok) return NextResponse.json({ error: r.error, detail: r.detail }, { status: r.status });
    // Un pliego ya absuelto trae respuestas, no lo que preguntó cada quien.
    if (r.leido.filas.some((f) => f.absolucion)) {
      return NextResponse.json(
        { error: 'ya_absuelto', detail: 'Parece un pliego ya absuelto, no las consultas y observaciones originales. Para trabajar sobre él, ábrelo desde «Consultas y observaciones» con «Cargar Excel o Word».' },
        { status: 422 },
      );
    }
    origen = r.leido.encabezado;
    filas = r.leido.filas.map((f) => ({ ...f, participante: f.participante?.trim() || origen.participante || '' }));
    avisos.push(...r.leido.avisos.filter((a) => a !== SIN_PROCEDIMIENTO && !/elige la decisión a mano/.test(a)));
    confirmar = datos?.get('confirmar') === '1';
  }

  const p = prepararIncorporacion(pliego.formulaciones, filas);
  avisos.push(...p.avisos);
  if (pliego.formulaciones.length + p.filas.length > MAX_FILAS_DEL_PLIEGO) {
    return NextResponse.json({ error: 'demasiadas', detail: `El pliego admite hasta ${MAX_FILAS_DEL_PLIEGO} registros.` }, { status: 422 });
  }

  const suyo = nomenclaturaDe(origen);
  const nuestro = nomenclaturaDe(pliego.encabezado);
  if (!confirmar) {
    return NextResponse.json({
      filas: p.filas.map((f) => ({ numero: f.numero, tipo: f.tipo, participante: f.participante ?? '', texto: textoDelEscrito(f.cuerpo).replace(/\*\*/g, '').slice(0, 300) })),
      duplicadas: p.duplicadas,
      avisos,
      procedimiento: suyo,
      // Solo si los dos lo dicen: el Excel del SEACE no lo trae.
      otroProcedimiento: !!suyo && !!nuestro && !mismoProcedimiento(suyo, nuestro),
    });
  }
  if (!p.filas.length) return NextResponse.json({ incorporadas: 0, duplicadas: p.duplicadas, avisos, entradas: [], encabezado: {} });

  const { data, error } = await supabase
    .from('entradas_consulta')
    .insert(p.filas.map((f) => filaParaGuardar(params.id, f)) as never)
    .select(COLUMNAS_ENTRADA);
  if (error) {
    const choque = error.code === '23505';
    return NextResponse.json(
      { error: 'insert_failed', detail: choque ? 'El pliego cambió mientras lo cargabas. Recarga la página y vuelve a intentarlo.' : error.message },
      { status: choque ? 409 : 500 },
    );
  }

  if (subido) await guardarOriginal(supabase, carpetaDelPliego(user.id, params.id), subido);

  // Los datos del procedimiento que falten se completan con los del origen.
  const e = pliego.encabezado;
  const sinNumero = !e.numeroProcedimiento.trim();
  const encabezado: Partial<Encabezado> = {
    ...(sinNumero && origen.numeroProcedimiento ? { numeroProcedimiento: origen.numeroProcedimiento.slice(0, 120) } : {}),
    ...(sinNumero && !e.procedimiento.trim() && origen.procedimiento ? { procedimiento: origen.procedimiento.slice(0, 400) } : {}),
    ...(!e.objeto.trim() && origen.objeto ? { objeto: origen.objeto.slice(0, 4000) } : {}),
    ...(!e.entidad?.trim() && origen.entidad ? { entidad: origen.entidad.slice(0, 200) } : {}),
    ...(!e.referenciaBases?.trim() && origen.referenciaBases ? { referenciaBases: origen.referenciaBases.slice(0, 300) } : {}),
  };
  const cambios: Record<string, unknown> = {
    ...(encabezado.numeroProcedimiento ? { numero_procedimiento: encabezado.numeroProcedimiento } : {}),
    ...(encabezado.procedimiento ? { procedimiento: encabezado.procedimiento } : {}),
    ...(encabezado.objeto ? { objeto: encabezado.objeto } : {}),
    ...(encabezado.entidad ? { entidad: encabezado.entidad } : {}),
    ...(encabezado.referenciaBases ? { referencia_bases: encabezado.referenciaBases } : {}),
  };
  let basesNombre: string | null = null;
  if (basesDe) {
    const { data: b } = await supabase.from('pliegos_consultas').select('bases_texto, bases_nombre').eq('id', basesDe).eq('user_id', user.id).maybeSingle();
    const bases = b as { bases_texto: string; bases_nombre: string | null } | null;
    if (bases?.bases_texto) {
      basesNombre = bases.bases_nombre;
      Object.assign(cambios, bases);
    }
  }
  if (Object.keys(cambios).length) await supabase.from('pliegos_consultas').update(cambios as never).eq('id', params.id).eq('user_id', user.id);

  const entradas = ((data ?? []) as unknown as FilaEntrada[]).map(aFormulacion).sort((a, b) => a.numero - b.numero);
  return NextResponse.json({ incorporadas: entradas.length, duplicadas: p.duplicadas, avisos, entradas, encabezado, basesNombre });
}

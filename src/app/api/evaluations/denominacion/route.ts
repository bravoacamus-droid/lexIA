import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient, createAdminClient } from '@/lib/supabase/server';
import { textoConPaginas, textoPorPagina } from '@/lib/ai/pdf';
import { textoDelWord } from '@/lib/evaluacion/mejora/control-de-cambios';
import { origenDe } from '@/lib/evaluacion/mejora/fuente';
import { leerDenominacion } from '@/lib/evaluacion/denominacion';
import { caratulaPorCodigo, type DatosDeCaratula } from '@/lib/evaluacion/caratula';
import { caratulaDeLaImagen } from '@/lib/evaluacion/caratula-con-ia';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Los datos del documento recién subido, para que el formulario se llene
 * solo: el nombre (reunión con César, 27/11/2026) y, desde sus documentos
 * 23 y 24 (14/12/2026), la nomenclatura, la ruta, el objeto y el tipo de
 * contratación. No cobra: casi todo sale del texto por código; el modelo
 * rápido lee el nombre cuando no está rotulado y las primeras hojas cuando
 * es un escaneo.
 */
const Cuerpo = z.object({ path: z.string().min(3).max(500), tipo: z.enum(['bases', 'requerimiento']).optional() });

export async function POST(req: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const p = Cuerpo.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  // Solo archivos de su carpeta: se descargan con service role.
  if (!p.data.path.startsWith(`${user.id}/`) || p.data.path.includes('..')) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }

  const { data, error } = await createAdminClient().storage.from('uploads').download(p.data.path);
  if (error || !data) return NextResponse.json({ denominacion: null });
  try {
    // Una copia: pdf.js se queda con la memoria que recibe.
    const archivo = Buffer.from(await data.arrayBuffer());
    const esWord = origenDe(p.data.path) === 'docx';
    const paginas = esWord ? [] : await textoPorPagina(archivo);
    const texto = esWord ? await textoDelWord(archivo) : textoConPaginas(paginas);
    const r = await leerDenominacion(texto);
    const leido = caratulaPorCodigo(texto, r.denominacion);
    const { tipo } = p.data;
    const falta = tipo === 'bases' ? !leido.denominacion || !leido.nomenclatura || !leido.ruta || !leido.objeto : !leido.denominacion || !leido.objetoDelRequerimiento || !leido.regimen;
    // Se mira la imagen solo cuando el documento es un escaneo: en uno con
    // texto, lo que el código no encontró es porque no lo dice.
    const escaneado = !esWord && paginas.slice(0, 6).join('').replace(/\s+/g, '').length < 600;
    const visto = tipo && falta && escaneado ? await caratulaDeLaImagen(archivo, tipo) : null;
    const junto = { ...quitarVacios(visto), ...quitarVacios(leido) };
    return NextResponse.json({ denominacion: null, ...junto });
  } catch {
    // Un archivo raro: el usuario escribe los datos.
    return NextResponse.json({ denominacion: null });
  }
}

const quitarVacios = (d: DatosDeCaratula | null) => Object.fromEntries(Object.entries(d ?? {}).filter(([, v]) => v != null));

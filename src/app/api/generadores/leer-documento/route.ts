import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { DocumentoIlegibleError, extraerTextoDocumento } from '@/lib/ai/texto-documento';
import { LIMITE_CUERPO_BYTES, enMegas } from '@/lib/subidas/limites';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MAX_CARACTERES = 120_000;

/**
 * POST /api/generadores/leer-documento — el texto del documento de apoyo.
 *
 * «Usar documento» del prototipo de César (14/12/2026): se adjunta antes de
 * que exista el requerimiento, así que no puede ir por `cargar-proyecto`,
 * que necesita su id. Solo extrae el texto: no lo guarda, no usa IA y no
 * cobra. El reparto por apartados viene después, ya con el formato elegido.
 */
export async function POST(req: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const archivo = (await req.formData().catch(() => null))?.get('file');
  if (!(archivo instanceof File)) return NextResponse.json({ error: 'no_file', detail: 'No llegó ningún archivo.' }, { status: 400 });
  if (archivo.size > LIMITE_CUERPO_BYTES) {
    return NextResponse.json(
      { error: 'file_too_large', detail: `Pesa ${enMegas(archivo.size)} y el máximo es ${enMegas(LIMITE_CUERPO_BYTES)}.` },
      { status: 413 },
    );
  }
  try {
    const { texto, paginas } = await extraerTextoDocumento(archivo, { cuadros: true });
    return NextResponse.json({
      texto: texto.slice(0, MAX_CARACTERES),
      paginas,
      recortado: texto.length > MAX_CARACTERES,
    });
  } catch (e) {
    const ilegible = e instanceof DocumentoIlegibleError;
    return NextResponse.json(
      {
        error: 'documento_ilegible',
        detail: ilegible ? `${e.message} ${e.sugerencia ?? ''}`.trim() : 'No se pudo leer el archivo. Prueba con Word, PDF con texto o TXT.',
      },
      { status: 422 },
    );
  }
}

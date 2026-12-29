/**
 * El texto de unas bases o de un informe que la persona sube al pliego.
 *
 * Llega como ruta de Storage, subida desde el navegador: por el servidor de
 * la aplicación no pasan archivos de más de 4,5 MB y unas bases los superan.
 * En la base va solo el texto; el archivo pasa a la carpeta del pliego, donde
 * se guarda 30 días para descargarlo (César, 28/12/2026). Si no se pudo leer,
 * se quita.
 */
import { DocumentoIlegibleError, extraerTextoDocumento } from '@/lib/ai/texto-documento';
import { rutasAjenas } from '@/lib/archivos/borrar-subidas';
import { createAdminClient } from '@/lib/supabase/server';

const MAXIMO = 60 * 1024 * 1024;

export type TextoSubido = { ok: true; texto: string; nombre: string; ruta: string | null } | { ok: false; status: number; error: string; detail: string };

/** Pasa un archivo a otra carpeta de su dueño, con su fecha y su nombre. Si no se puede, se queda donde está. */
export async function moverA(admin: ReturnType<typeof createAdminClient>, ruta: string, carpeta: string): Promise<string> {
  const destino = `${carpeta}/${ruta.split('/').pop()!.replace(/^(\d{13})-[a-z0-9]{1,5}-/, '$1-')}`;
  const { error } = await admin.storage.from('uploads').move(ruta, destino);
  if (error) console.warn('[consultas] el archivo no pasó a su carpeta:', error.message);
  return error ? ruta : destino;
}

/** `carpeta`: dónde queda guardado el archivo, dentro de la del dueño. */
export async function textoDeLoSubido(req: Request, userId: string, tope: number, carpeta: string): Promise<TextoSubido> {
  const falla = (status: number, error: string, detail: string): TextoSubido => ({ ok: false, status, error, detail });
  let archivo: File;
  let ruta: string | null = null;
  const admin = createAdminClient();
  if ((req.headers.get('content-type') ?? '').includes('application/json')) {
    const j = (await req.json().catch(() => null)) as { ruta?: unknown; nombre?: unknown } | null;
    if (typeof j?.ruta !== 'string' || typeof j.nombre !== 'string' || !j.nombre) return falla(400, 'sin_archivo', 'Falta el archivo.');
    // Se descarga con service role: solo de la carpeta de quien pregunta.
    if (rutasAjenas(userId, [j.ruta]).length) return falla(403, 'forbidden', 'Ese archivo no es tuyo.');
    ruta = j.ruta;
    const { data, error } = await admin.storage.from('uploads').download(ruta);
    if (error || !data) return falla(404, 'sin_archivo', 'No se encontró el archivo. Vuelve a subirlo.');
    archivo = new File([data], j.nombre, { type: data.type });
  } else {
    const f = (await req.formData().catch(() => null))?.get('archivo');
    if (!(f instanceof File)) return falla(400, 'sin_archivo', 'Falta el archivo.');
    archivo = f;
  }
  let leido = false;
  try {
    if (archivo.size > MAXIMO) return falla(413, 'muy_grande', 'El archivo pasa de 60 MB.');
    const { texto } = await extraerTextoDocumento(archivo, { cuadros: true });
    // Postgres no guarda el carácter nulo, que algunos PDF traen.
    const limpio = texto.replace(/\u0000/g, '').slice(0, tope);
    if (limpio.trim().length < 40) return falla(422, 'ilegible', 'El documento no tiene texto que leer.');
    leido = true;
    return { ok: true, texto: limpio, nombre: archivo.name.slice(0, 200), ruta: ruta && (await moverA(admin, ruta, carpeta)) };
  } catch (e) {
    return falla(422, 'ilegible', e instanceof DocumentoIlegibleError ? `${e.message} ${e.sugerencia}` : 'No se pudo leer el documento.');
  } finally {
    if (ruta && !leido) await admin.storage.from('uploads').remove([ruta]);
  }
}

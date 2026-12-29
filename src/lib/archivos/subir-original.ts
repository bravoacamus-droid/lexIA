/**
 * Guarda en el almacenamiento el proyecto que se adjuntó al generador, para
 * volver a descargarlo durante 30 días (César, 28/12/2026). Va directo desde
 * el navegador, entero: al servidor llega sin tipografías ni imágenes, y
 * como mucho 4,5 MB. No interrumpe: si falla, el borrador sigue igual.
 */
import { createClient } from '@/lib/supabase/client';

export async function guardarProyectoOriginal(requerimientoId: string, archivo: File): Promise<boolean> {
  try {
    const supabase = createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) return false;
    const limpio = archivo.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9._-]/g, '_');
    const { error } = await supabase.storage
      .from('uploads')
      .upload(`${session.user.id}/generador/${requerimientoId}/${Date.now()}-${limpio}`, archivo, { contentType: archivo.type || 'application/octet-stream', upsert: false });
    if (error) console.warn('[originales]', error.message);
    return !error;
  } catch {
    return false;
  }
}

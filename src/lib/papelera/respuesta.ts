import { NextResponse } from 'next/server';
import { restaurarRegistro, type DesenlaceDeEliminar, type TablaConPapelera } from './registros';
import { createClient } from '@/lib/supabase/server';

/** La respuesta HTTP de eliminar: igual que la de las evaluaciones. */
export function respuestaDeEliminar(r: DesenlaceDeEliminar) {
  if (r.estado === 'error') return NextResponse.json({ error: r.detalle }, { status: 500 });
  if (r.estado === 'no_encontrado') return NextResponse.json({ error: 'not_found' }, { status: 404 });
  if (r.estado === 'no_esta_en_papelera') return NextResponse.json({ error: r.estado }, { status: 409 });
  return NextResponse.json({ ok: true, papelera: r.estado === 'papelera' });
}

/** POST …/restaurar: saca el registro de la papelera, con el cliente de la sesión (RLS). */
export async function restaurarDesdeRuta(tabla: TablaConPapelera, id: string) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  try {
    if (!(await restaurarRegistro(supabase, tabla, user.id, id))) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

/**
 * Consulta (o vuelve a consultar) a los postores de una evaluación terminada
 * en el Buscador de Proveedores del OECE.
 *
 * La evaluación ya lo consulta al hacerse; esto es para las anteriores y
 * para repetirlo antes de la buena pro: una sanción puede empezar a regir
 * entre medio. No llama a la IA y no cobra créditos.
 */
import { NextResponse } from 'next/server';
import { createClient, createAdminClient } from '@/lib/supabase/server';
import { consultarProveedores, type ConsultaDeProveedor } from '@/lib/evaluacion/proveedores-oece';
import type { ResultadoPostor } from '@/lib/evaluacion/etapas';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/** Para no repetirle al OECE lo que acaba de responder. */
const VIGENTE_MS = 5 * 60_000;

export async function POST(_req: Request, ctx: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const { data } = await admin
    .from('evaluations')
    .select('status, result, textos')
    .eq('id', ctx.params.id)
    .eq('user_id', user.id)
    .is('eliminada_en', null)
    .maybeSingle();
  if (!data) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const ev = data as unknown as {
    status: string;
    result: { version?: string; postores?: ResultadoPostor[] } | null;
    textos: { ofertas?: Array<{ postor: string | null; texto: string }> } | null;
  };
  if (ev.status !== 'done' || ev.result?.version !== 'etapas-1' || !ev.result.postores?.length) {
    return NextResponse.json({ error: 'sin_resultado', detail: 'La evaluación todavía no tiene resultado.' }, { status: 409 });
  }

  const reciente = (c: ConsultaDeProveedor) => c.estado === 'consultado' && !c.incompleto && Date.now() - Date.parse(c.consultado) < VIGENTE_MS;
  const postores: ResultadoPostor[] = [];
  // De a un postor: el buscador es un servicio público.
  for (const p of ev.result.postores) {
    if (p.proveedores?.length && p.proveedores.every(reciente)) {
      postores.push(p);
      continue;
    }
    const sujetos = p.consorcio?.length ? p.consorcio.map((c) => ({ nombre: c.nombre })) : [{ nombre: p.postor }];
    const conRuc = sujetos.map((s) => ({
      ...s,
      ruc: p.proveedores?.find((x) => x.nombre === s.nombre && x.estado !== 'otro_proveedor')?.ruc,
    }));
    const texto = ev.textos?.ofertas?.find((o) => o.postor === p.postor)?.texto ?? '';
    postores.push({ ...p, proveedores: await consultarProveedores(conRuc, texto) });
  }

  // Solo si sigue terminada: una segunda evaluación que empezó entre medio
  // guarda su propio resultado.
  const { data: guardada, error } = await admin
    .from('evaluations')
    .update({ result: { ...ev.result, postores } } as never)
    .eq('id', ctx.params.id)
    .eq('user_id', user.id)
    .eq('status', 'done')
    .select('id');
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!guardada?.length) return NextResponse.json({ error: 'en_curso', detail: 'La evaluación se está actualizando. Inténtalo al terminar.' }, { status: 409 });
  return NextResponse.json({ postores: postores.map((p) => ({ postor: p.postor, proveedores: p.proveedores ?? [] })) });
}

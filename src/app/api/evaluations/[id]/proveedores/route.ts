/**
 * Consulta (o vuelve a consultar) a los postores de una evaluación terminada
 * en el Buscador de Proveedores del OECE.
 *
 * La evaluación ya lo consulta al hacerse; esto es para las anteriores y
 * para repetirlo antes de la buena pro: una sanción puede empezar a regir
 * entre medio. No llama a la IA y no cobra créditos.
 *
 * Una inhabilitación vigente deja al postor no admitido y rehace puntajes,
 * prelación y buena pro; si deja de figurar, recupera su evaluación
 * (`impedimento.ts`, César, 11/12/2026).
 */
import { NextResponse } from 'next/server';
import { createClient, createAdminClient } from '@/lib/supabase/server';
import { construirActa, type DatosActa } from '@/lib/evaluacion/acta';
import type { EtapasFinales } from '@/lib/evaluacion/economica';
import { aplicarImpedimento, excluidoPorImpedimento, recalcular } from '@/lib/evaluacion/impedimento';
import { basesDelExpediente, faltaConsultar, type DatosDelExpediente } from '@/lib/evaluacion/expediente';
import type { LecturaBases } from '@/lib/evaluacion/motor';
import { conservarLoComprobado, consultarProveedores, type ConsultaDeProveedor } from '@/lib/evaluacion/proveedores-oece';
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
    result: { version?: string; bases?: LecturaBases; postores?: ResultadoPostor[]; finales?: EtapasFinales; rondas?: DatosActa['rondas']; expediente?: DatosDelExpediente | null } | null;
    textos: { ofertas?: Array<{ postor: string | null; texto: string }> } | null;
  };
  if (ev.status !== 'done' || ev.result?.version !== 'etapas-1' || !ev.result.postores?.length || !ev.result.bases) {
    return NextResponse.json({ error: 'sin_resultado', detail: 'La evaluación todavía no tiene resultado.' }, { status: 409 });
  }

  const reciente = (c: ConsultaDeProveedor) => c.estado === 'consultado' && !c.incompleto && Date.now() - Date.parse(c.consultado) < VIGENTE_MS;
  let consultados: ResultadoPostor[] = [];
  let sinRespuesta = false;
  // De a un postor: el buscador es un servicio público.
  for (const p of ev.result.postores) {
    if (p.proveedores?.length && !faltaConsultar(p) && p.proveedores.every(reciente)) {
      consultados.push(p);
      continue;
    }
    const sujetos = p.consorcio?.length ? p.consorcio.map((c) => ({ nombre: c.nombre })) : [{ nombre: p.postor }];
    const conRuc = sujetos.map((s) => ({
      ...s,
      ruc: p.proveedores?.find((x) => x.nombre === s.nombre && x.estado !== 'otro_proveedor')?.ruc,
    }));
    const texto = ev.textos?.ofertas?.find((o) => o.postor === p.postor)?.texto ?? '';
    const nuevas = await consultarProveedores(conRuc, texto);
    if (nuevas.some((c) => c.estado === 'sin_respuesta' || c.incompleto)) sinRespuesta = true;
    consultados.push({ ...p, proveedores: conservarLoComprobado(p.proveedores, nuevas) });
  }

  // La consulta tarda minutos: lo que se registró entre medio en
  // «Actuaciones» no se pierde, solo se le añade lo del OECE.
  let vigente = ev.result;
  const { data: ahora } = await admin.from('evaluations').select('result').eq('id', ctx.params.id).eq('user_id', user.id).maybeSingle();
  const fresco = (ahora as unknown as { result: typeof ev.result } | null)?.result;
  if (fresco?.version === 'etapas-1' && fresco.postores && fresco.bases) {
    consultados = fresco.postores.map((p) => ({ ...p, proveedores: consultados.find((c) => c.postor === p.postor)?.proveedores ?? p.proveedores }));
    vigente = fresco;
  }

  const postores = consultados.map((p) => aplicarImpedimento(p));
  const { rondas, expediente } = vigente;
  const bases = basesDelExpediente(vigente.bases!, expediente);
  // Los puntajes solo se rehacen si alguien entra o sale: repetir la
  // consulta no debe mover una evaluación en la que nada cambió.
  const cambios = postores.filter((p, i) => excluidoPorImpedimento(p) !== excluidoPorImpedimento(vigente.postores![i]));
  // El domicilio de la ficha decide el 10 % de quien lo solicitó.
  const domicilios = (p: ResultadoPostor) => (p.bonificacion?.provincia ? JSON.stringify((p.proveedores ?? []).map((c) => c.domicilio ?? null)) : '');
  const cambioDomicilio = postores.some((p, i) => domicilios(p) !== domicilios(vigente.postores![i]));
  const finales = cambios.length || cambioDomicilio ? recalcular(postores, bases, vigente.finales) : vigente.finales;
  const acta = construirActa({ bases, postores, finales, rondas, expediente });

  // Solo si sigue terminada: una segunda evaluación que empezó entre medio
  // guarda su propio resultado.
  const { data: guardada, error } = await admin
    .from('evaluations')
    .update({ result: { ...vigente, postores, finales, acta } } as never)
    .eq('id', ctx.params.id)
    .eq('user_id', user.id)
    .eq('status', 'done')
    .select('id');
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!guardada?.length) return NextResponse.json({ error: 'en_curso', detail: 'La evaluación se está actualizando. Inténtalo al terminar.' }, { status: 409 });
  return NextResponse.json({
    postores: postores.map((p) => ({ postor: p.postor, proveedores: p.proveedores ?? [] })),
    sinRespuesta,
    excluidos: cambios.filter(excluidoPorImpedimento).map((p) => p.postor),
    readmitidos: cambios.filter((p) => !excluidoPorImpedimento(p)).map((p) => p.postor),
  });
}

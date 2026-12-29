import { NextResponse } from 'next/server';
import { z } from 'zod';
import { rutaConGasto } from '@/lib/ai/con-gasto';
import { createClient } from '@/lib/supabase/server';
import { respuestaDeRechazo, usarHerramienta, type UsoAutorizado } from '@/lib/billing/creditos';
import { redactarAbsolucion, redactarFormulacion } from '@/lib/consultas/redactor';
import { extremoDeLasBases } from '@/lib/consultas/extremo-de-las-bases';
import type { Formulacion, Tramo } from '@/lib/consultas/tipos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const Peticion = z.object({
  /** `formulacion` redacta el escrito del participante; `absolucion`, la respuesta. */
  que: z.enum(['formulacion', 'absolucion']),
  /** Lo que cuenta la persona con sus palabras. */
  relato: z.string().max(8000).default(''),
  /** El extremo de las bases sobre el que recae, pegado a mano. */
  textoDeBases: z.string().max(20000).optional(),
  /** Para la absolución: la postura ya tomada, si la hay. */
  decision: z.enum(['acoge', 'acoge_parcialmente', 'no_acoge', 'aclara']).optional(),
  /** Lo que la entidad respondió a lo que A-LexIA preguntó (César, doc 30, pregunta 9). */
  precisiones: z.array(z.object({ pregunta: z.string().max(500), respuesta: z.string().max(2000) })).max(10).optional(),
});

interface PliegoDeLaFila {
  procedimiento: string;
  objeto: string | null;
  informe_area_usuaria: string | null;
  bases_texto: string | null;
  user_id: string;
}

interface FilaEntrada {
  id: string;
  pliego_id: string;
  numero: number;
  tipo: 'consulta' | 'observacion';
  participante: string;
  tema: string;
  seccion: 'General' | 'Específica';
  capitulo: string | null;
  numeral: string;
  literal: string;
  pagina: string;
  cuerpo: Tramo[] | null;
  norma_vulnerada: string;
  precisiones: Array<{ pregunta: string; respuesta: string }> | null;
}

/**
 * Redacta el escrito de una fila con la estructura del modelo.
 *
 * Lo que devuelve el modelo NO se guarda tal cual en un campo de texto:
 * llega ya separado en tramos y así se guarda, que es lo que permite que
 * el Word salga con la forma del documento de César.
 */
export const POST = rutaConGasto('consultas_redaccion', async (req: Request, { params }: { params: { id: string } }) => {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const leido = Peticion.safeParse(await req.json().catch(() => null));
  if (!leido.success) {
    return NextResponse.json(
      { error: 'invalid_payload', detail: leido.error.flatten() },
      { status: 400 },
    );
  }
  const p = leido.data;

  // Formular es del plan Profesional; absolver, de Especialista. Se
  // comprueba aquí; se cobra justo antes de redactar y se devuelve si la
  // redacción falla (cobrar al final sin mirar el resultado dejaba hacer
  // varias redacciones a la vez con un solo crédito).
  const herramienta = p.que === 'formulacion' ? 'formulacion_consultas' : 'absolucion_consultas';
  const puerta = await usarHerramienta(user.id, herramienta, { soloComprobar: true });
  if (!puerta.ok) return respuestaDeRechazo(puerta);

  const { data } = await supabase
    .from('entradas_consulta')
    .select(
      'id, pliego_id, numero, tipo, participante, tema, seccion, capitulo, numeral, literal, pagina, cuerpo, norma_vulnerada, precisiones, pliegos_consultas!inner(procedimiento, objeto, informe_area_usuaria, bases_texto, user_id)',
    )
    .eq('id', params.id)
    .maybeSingle();
  if (!data) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const fila = data as unknown as FilaEntrada & {
    pliegos_consultas:
      | PliegoDeLaFila
      | PliegoDeLaFila[];
  };
  const pliego = Array.isArray(fila.pliegos_consultas)
    ? fila.pliegos_consultas[0]
    : fila.pliegos_consultas;
  if (!pliego || pliego.user_id !== user.id) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }

  const ubicacion = {
    seccion: fila.seccion,
    numeral: fila.numeral,
    literal: fila.literal,
    pagina: fila.pagina,
    capitulo: fila.capitulo ?? '',
  };

  const cobrar = async () => {
    const uso = await usarHerramienta(user.id, herramienta, { detalle: `entrada ${fila.numero ?? fila.id}` });
    if (uso.ok) cobro = uso;
    return uso;
  };
  let cobro: UsoAutorizado | null = null;
  // Lo que la persona pega manda; si no, el extremo se busca en las bases del pliego.
  const deLasBases = (cuerpo: Tramo[]) => p.textoDeBases || extremoDeLasBases(pliego.bases_texto ?? '', { tema: fila.tema ?? '', cuerpo, ubicacion }) || undefined;
  try {
    if (p.que === 'formulacion') {
      const uso = await cobrar();
      if (!uso.ok) return respuestaDeRechazo(uso);
      const salida = await redactarFormulacion({
        tipo: fila.tipo,
        ubicacion,
        relato: p.relato,
        textoDeBases: deLasBases([{ rotulo: null, parrafos: [p.relato] }]),
        procedimiento: pliego.procedimiento,
      });
      await supabase
        .from('entradas_consulta')
        .update({
          cuerpo: salida.cuerpo,
          norma_vulnerada: salida.normaVulnerada,
          avisos_formulacion: salida.avisos,
          revisada_en: null,
        } as never)
        .eq('id', fila.id);
      return NextResponse.json(salida);
    }

    const formulacion: Formulacion = {
      id: fila.id,
      numero: fila.numero,
      tipo: fila.tipo,
      participante: fila.participante ?? '',
      tema: fila.tema ?? '',
      ubicacion,
      cuerpo: Array.isArray(fila.cuerpo) ? fila.cuerpo : [],
      normaVulnerada: fila.norma_vulnerada ?? '',
      // El auditor ya revisó lo que presentó el participante al
      // redactarlo; aquí solo se le pasa al modelo para responderlo.
      avisos: [],
    };
    if (formulacion.cuerpo.length === 0) {
      return NextResponse.json(
        { error: 'sin_formulacion', detail: 'Primero hay que escribir la consulta u observación.' },
        { status: 400 },
      );
    }

    const uso = await cobrar();
    if (!uso.ok) return respuestaDeRechazo(uso);
    const salida = await redactarAbsolucion({
      formulacion,
      decision: p.decision,
      postura: p.relato || undefined,
      textoDeBases: deLasBases(formulacion.cuerpo),
      procedimiento: pliego.procedimiento,
      objeto: pliego.objeto ?? undefined,
      informe: pliego.informe_area_usuaria ?? undefined,
      precisiones: p.precisiones ?? (Array.isArray(fila.precisiones) ? fila.precisiones : []),
    });
    await supabase
      .from('entradas_consulta')
      .update({
        decision: salida.decision,
        termino: salida.termino ?? '',
        precisiones: salida.precisiones ?? [],
        fundamentos: salida.fundamentos,
        conclusion: salida.conclusion,
        precision_en_bases: salida.precisionEnBases,
        avisos_absolucion: salida.avisos,
        revisada_en: null,
      } as never)
      .eq('id', fila.id);
    return NextResponse.json(salida);
  } catch (e) {
    await (cobro as UsoAutorizado | null)?.reembolsar('la redacción falló');
    return NextResponse.json(
      { error: 'fallo_redaccion', detail: (e as Error).message.slice(0, 300) },
      { status: 500 },
    );
  }
});

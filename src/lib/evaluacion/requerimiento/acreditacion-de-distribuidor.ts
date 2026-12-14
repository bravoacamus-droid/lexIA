/**
 * La acreditación como distribuidor, reseller o partner del fabricante (y la
 * carta del fabricante) en un requerimiento.
 *
 * POR QUÉ (César, Word del 14/12/2026)
 *
 * En una compra de licencias de software, el requerimiento pedía entre los
 * entregables un documento de acreditación como «distribuidor, reseller o
 * partner». A-LexIA lo marcó como crítico, «sin respaldo legal sectorial», y
 * propuso suprimirlo. César: puede exigirse para perfeccionar el contrato o
 * durante la ejecución si la Entidad lo justificó de forma técnica y
 * objetiva; para admitir, calificar o evaluar la oferta, nunca. La
 * observación tiene que decir en qué etapa cabe, qué otras pruebas se
 * aceptan, qué resolvió el OECE y qué se recomienda.
 *
 * Cuándo se pide lo lee el código, con el mismo módulo de las bases
 * (`bases/carta-del-fabricante.ts`), y reemplaza lo que el modelo dijo sobre
 * ese texto. Para el contrato o la ejecución sale como consulta y en la
 * oferta como observación (César, respuesta 5 del 14/12/2026).
 *
 * La corre la ruta después de la lectura de conjunto, con el texto que
 * lleva las marcas de página.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { AuditoriaDeRequerimiento, HallazgoDeAuditoria } from '@/lib/evaluacion/auditoria-tdr';
import {
  ALTERNATIVAS,
  PRECEDENTES_DE_LA_CARTA,
  TEMA_CARTA,
  cartasDelFabricante,
  correccionDeLaCarta,
  criteriosDeLaCarta,
  esParaLaOferta,
  nombreDeLaCarta,
  tituloDeLaCarta,
  todasLasCartas,
  REDACCION,
  type CartaDelFabricante,
} from '@/lib/evaluacion/bases/carta-del-fabricante';
import { aplanarBases } from '@/lib/evaluacion/bases/cotejo';
import { NOMBRE_DE_FUENTE, type FuenteCitada } from '@/lib/evaluacion/bases/fuentes';
import { precedentesPorNumero } from '@/lib/evaluacion/bases/precedentes-fijos';
import { controlPorId } from './indice-maestro';
import { segmentarRequerimiento, ubicacionDe } from './segmentar';
import { clausulaDeLaCita } from './ubicar-en-el-documento';

const CONTROL = '2.2.5';

const plano = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ]+/g, ' ').trim();

/** Habla de la misma frase y el problema que ve es este. */
function esLoMismo(h: HallazgoDeAuditoria, cartas: CartaDelFabricante[]): boolean {
  if (!TEMA_CARTA.test(`${h.titulo} ${h.recomendacion}`)) return false;
  const a = plano(h.extracto_literal.replace(/…$/, ''));
  if (a.length < 20) return false;
  return cartas.some((c) => {
    const f = plano(c.frase);
    return a.includes(f.slice(0, 60)) || a.includes(f.slice(-40)) || f.includes(a.slice(0, 60));
  });
}

const CUANDO: Record<CartaDelFabricante['momento'], string> = {
  admision: 'para la admisión de la oferta',
  calificacion: 'como requisito de calificación',
  evaluacion: 'como factor de evaluación',
  perfeccionamiento: 'para perfeccionar el contrato',
  ejecucion: 'durante la ejecución del contrato',
  sin_momento: 'sin decir en qué momento se presenta',
};

const SUSTENTO = 'por ejemplo, el soporte de fábrica, las actualizaciones o la entrega por los canales oficiales de la marca';

function detalleDeLaConsulta(c: CartaDelFabricante, menor: boolean, resuelto: string[]): string {
  const que = nombreDeLaCarta(c);
  if (menor) {
    return [
      `El requerimiento pide ${que}. En un contrato menor puede pedirse al proveedor elegido si hay una razón técnica y objetiva (${SUSTENTO}), pero no como condición para cotizar: obstaculizaría la competencia (numeral 46.3 del artículo 46 de la Ley N° 32069).`,
      `Se consulta al área usuaria:\n1. ¿Qué necesidad técnica del servicio o del bien justifica pedirla?\n2. ¿Puede presentarla el proveedor elegido, al recibir la orden o durante la ejecución, y no quien cotiza?\n3. ¿Se acepta otra prueba? Por ejemplo: ${ALTERNATIVAS.replace('postor', 'proveedor')}.`,
      'Si no hay ese sustento, conviene retirarla.',
    ].join('\n\n');
  }
  return [
    `El requerimiento pide ${que} ${CUANDO[c.momento]}. La Entidad puede exigirla al postor ganador, para perfeccionar el contrato o durante la ejecución, si la justificó de forma técnica y objetiva (${SUSTENTO}). No puede exigirla para admitir, calificar ni evaluar la oferta.`,
    [
      'Se consulta al área usuaria:',
      '1. ¿Qué necesidad técnica la justifica, y consta ese sustento en la estrategia de contratación?',
      ...(c.momento === 'sin_momento' ? ['2. ¿En qué momento se presenta: para perfeccionar el contrato o durante la ejecución?'] : []),
      `${c.momento === 'sin_momento' ? 3 : 2}. ¿Se acepta otra prueba? Por ejemplo: ${ALTERNATIVAS}.`,
      `${c.momento === 'sin_momento' ? 4 : 3}. ¿Quién debe emitirla y con qué vigencia? No corresponde exigir que esté dirigida a la Entidad.`,
    ].join('\n'),
    'Base legal: literales h) (libertad de concurrencia) y j) (competencia) del numeral 5.1 del artículo 5 de la Ley N° 32069, y numeral 88.1 del artículo 88 de su Reglamento, que enumera los documentos para perfeccionar el contrato «además de lo previsto en las bases».',
    ...(resuelto.length ? [`Qué han resuelto el OECE y el Tribunal:\n${resuelto.join('\n')}`] : []),
    `Recomendación: con ese sustento, mantenerla para el ganador y admitir alternativas; sin él, retirarla. ${REDACCION}`,
  ].join('\n\n');
}

function hallazgoDe(c: CartaDelFabricante, n: number, texto: string, menor: boolean, precedentes: FuenteCitada[]): HallazgoDeAuditoria {
  const control = controlPorId(CONTROL)!;
  const clausula = clausulaDeLaCita(segmentarRequerimiento(texto, { conPaginas: texto.includes('[[PÁGINA ') }), c.frase);
  const NO = 'No corresponde';
  const u = clausula ? ubicacionDe(clausula, control.nombre) : { pagina: NO, capitulo: control.nombre, numeral: NO, literal: NO };
  const resuelto = criteriosDeLaCarta(precedentes);
  const comun = {
    id: `acreditacion_de_distribuidor_${n + 1}`,
    control: CONTROL,
    categoria: control.categoria,
    ubicacion: `Pág. ${u.pagina} · Cap. ${u.capitulo} · Numeral ${u.numeral} · Literal ${u.literal}`,
    ubicacion_detalle: u,
    extracto_literal: c.frase.length > 600 ? `${c.frase.slice(0, 600)}…` : c.frase,
    origen: 'control' as const,
    sin_precedentes: true,
  };
  if (menor || !esParaLaOferta(c.momento)) {
    const titulo = menor ? `Confirmar el sustento de ${nombreDeLaCarta(c)}` : tituloDeLaCarta(c);
    return { ...comun, tipo: 'consulta', severidad: 'bajo', titulo, descripcion: detalleDeLaConsulta(c, menor, resuelto), recomendacion: '' };
  }
  return {
    ...comun,
    severidad: 'alto',
    titulo: tituloDeLaCarta(c),
    descripcion: [
      `El requerimiento pide ${nombreDeLaCarta(c)} ${CUANDO[c.momento]}. Ahí no corresponde: no demuestra cómo es lo que se contrata, sino que el postor tiene una relación comercial con el fabricante. Solo puede exigirse al ganador, para perfeccionar el contrato o durante la ejecución, si la Entidad la justificó de forma técnica y objetiva (${SUSTENTO}).`,
      ...(resuelto.length ? [`Qué han resuelto el OECE y el Tribunal:\n${resuelto.join('\n')}`] : []),
    ].join('\n\n'),
    recomendacion: correccionDeLaCarta(c),
    solicitud: 'modificar',
    competencia: 'Queda fuera quien vende el mismo producto y no obtiene el respaldo del fabricante, que suele darlo a pocos distribuidores.',
    fundamento_normativo: [
      { norma: 'Ley N° 32069, Ley General de Contrataciones Públicas', articulo: 'Literales h) y j) del numeral 5.1 del artículo 5 (libertad de concurrencia y competencia)' },
      { norma: 'Reglamento de la Ley N° 32069', articulo: 'Numeral 44.6 del artículo 44 (sin exigencias desproporcionadas e innecesarias que limiten la concurrencia)' },
      { norma: 'Reglamento de la Ley N° 32069', articulo: 'Numeral 88.1 del artículo 88 (documentos para perfeccionar el contrato)' },
      ...precedentes.map((p) => ({ norma: p.numero, articulo: `${NOMBRE_DE_FUENTE[p.tipo]}: ${p.criterio}` })),
    ],
    fuentes: precedentes,
  };
}

/** Puro: cambia lo que el modelo dijo de esa frase por el control. */
export function aplicarAcreditacion(auditoria: AuditoriaDeRequerimiento, texto: string, precedentes: FuenteCitada[]): AuditoriaDeRequerimiento {
  const corrido = aplanarBases(texto.replace(/\[\[PÁGINA \d+\]\]/g, ' '));
  const todas = todasLasCartas(corrido);
  if (todas.length === 0) return auditoria;
  const menor = auditoria.regimen === 'menor_8uit';
  const propias = (menor ? todas.slice(0, 1) : cartasDelFabricante(corrido)).map((c, i) => hallazgoDe(c, i, texto, menor, precedentes));
  const quitados = auditoria.hallazgos.filter((h) => esLoMismo(h, todas));
  const orden = { critico: 0, alto: 1, medio: 2, bajo: 3 } as const;
  const hallazgos = [...auditoria.hallazgos.filter((h) => !quitados.includes(h)), ...propias.filter((h) => h.tipo !== 'consulta')].sort(
    (a, b) => orden[a.severidad] - orden[b.severidad],
  );
  const nuevas = propias.filter((h) => h.tipo === 'consulta');
  const suyas = (id: string) => hallazgos.some((h) => h.control === id || h.tambien?.includes(id));
  // Un control que solo estaba observado por esto ya no lo está.
  const sueltos = new Set(quitados.flatMap((h) => [h.control, ...(h.tambien ?? [])]).filter((id): id is string => !!id && !suyas(id)));
  const controles = auditoria.controles?.map((c) => {
    if (c.id === CONTROL && suyas(CONTROL)) return { ...c, estado: 'con_observacion' as const, ...(c.estado === 'con_observacion' ? {} : { motivo: 'La acreditación del fabricante se exige para la oferta.' }) };
    if (c.id === CONTROL && nuevas.length && (sueltos.has(CONTROL) || c.estado !== 'con_observacion'))
      return { ...c, estado: 'no_verificable' as const, motivo: 'La acreditación del fabricante puede exigirse si tiene sustento técnico: se consulta al área usuaria.', falta: 'el sustento técnico de la exigencia' };
    return sueltos.has(c.id) ? { ...c, estado: 'conforme' as const, motivo: `Lo que se observaba, la acreditación del fabricante, se trata en «${controlPorId(CONTROL)!.nombre}».` } : c;
  });
  const cuenta = (s: HallazgoDeAuditoria['severidad']) => hallazgos.filter((h) => h.severidad === s).length;
  return {
    ...auditoria,
    hallazgos,
    stats: { criticos: cuenta('critico'), altos: cuenta('alto'), medios: cuenta('medio'), bajos: cuenta('bajo') },
    consultas: [...(auditoria.consultas ?? []).filter((h) => !esLoMismo({ ...h, recomendacion: h.descripcion }, todas)), ...nuevas],
    ...(controles ? { controles } : {}),
  };
}

export async function conLaAcreditacion(cliente: SupabaseClient, auditoria: AuditoriaDeRequerimiento, texto: string): Promise<AuditoriaDeRequerimiento> {
  if (!TEMA_CARTA.test(texto)) return auditoria;
  // Sin la biblioteca, el control sigue: solo queda sin precedentes.
  const precedentes = await precedentesPorNumero(cliente, PRECEDENTES_DE_LA_CARTA).catch(() => [] as FuenteCitada[]);
  return aplicarAcreditacion(auditoria, texto, precedentes);
}

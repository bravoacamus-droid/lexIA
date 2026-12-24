/**
 * El sistema de entrega del equipamiento médico en un requerimiento
 * (`bases/llave-en-mano.ts`, que usa también la evaluación de bases).
 *
 * En un contrato menor no se exige: las reglas del artículo 129 son de los
 * procedimientos de selección y el índice de César lo dice («No es exigible
 * que lo indique», `contratos-menores.ts`). Si no se sabe qué régimen es,
 * sale como consulta.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { AuditoriaDeRequerimiento, HallazgoDeAuditoria } from '@/lib/evaluacion/auditoria-tdr';
import {
  ADEMAS_DEL_SISTEMA,
  LO_QUE_DEBE_DECIR,
  PRECEDENTES_DE_LLAVE_EN_MANO,
  TEMA_LLAVE_EN_MANO,
  TITULO,
  correccionDeLlaveEnMano,
  loQueDice,
  resueltoSobreLlaveEnMano,
  sistemaDelEquipoMedico,
  type SistemaDelEquipo,
} from '@/lib/evaluacion/bases/llave-en-mano';
import { aplanarBases } from '@/lib/evaluacion/bases/cotejo';
import { NOMBRE_DE_FUENTE, type FuenteCitada } from '@/lib/evaluacion/bases/fuentes';
import { precedentesPorNumero } from '@/lib/evaluacion/bases/precedentes-fijos';
import { esEquipamientoMedico } from '@/lib/generadores/equipamiento-medico';
import { controlPorId } from './indice-maestro';
import { segmentarRequerimiento, ubicacionDe } from './segmentar';
import { clausulaDeLaCita } from './ubicar-en-el-documento';

const CONTROL = '3.2.1';

/** ¿Compra un equipo médico en un procedimiento de selección? */
const leToca = (a: AuditoriaDeRequerimiento, denominacion: string): boolean =>
  a.regimen !== 'menor_8uit' && (!a.objeto_contratacion || a.objeto_contratacion === 'bienes') && esEquipamientoMedico(denominacion);

/** Lo que el modelo dijo de lo mismo. */
const esLoMismo = (h: HallazgoDeAuditoria): boolean => {
  const dicho = `${h.titulo} ${h.descripcion} ${h.recomendacion}`;
  return TEMA_LLAVE_EN_MANO.test(`${h.titulo} ${h.recomendacion}`) && /mantenimiento|\b129\b/i.test(dicho) && !ADEMAS_DEL_SISTEMA.test(dicho);
};

function hallazgoDe(s: SistemaDelEquipo, texto: string, consulta: boolean, precedentes: FuenteCitada[]): HallazgoDeAuditoria {
  const control = controlPorId(CONTROL)!;
  const clausula = s.frase ? clausulaDeLaCita(segmentarRequerimiento(texto, { conPaginas: texto.includes('[[PÁGINA ') }), s.frase) : undefined;
  const NO = 'No corresponde';
  const u = clausula ? ubicacionDe(clausula, control.nombre) : { pagina: NO, capitulo: control.nombre, numeral: NO, literal: NO };
  const resuelto = precedentes.length ? [`Qué ha resuelto el OECE:\n${resueltoSobreLlaveEnMano(precedentes)}`] : [];
  const comun = {
    id: 'llave_en_mano_1',
    control: CONTROL,
    categoria: control.categoria,
    ubicacion: `Pág. ${u.pagina} · Cap. ${u.capitulo} · Numeral ${u.numeral} · Literal ${u.literal}`,
    ubicacion_detalle: u,
    extracto_literal: s.frase || '(omisión) El requerimiento no indica el sistema de entrega «llave en mano con mantenimiento».',
    origen: 'control' as const,
    sin_precedentes: true,
  };
  const norma = 'El literal b) del artículo 129 del Reglamento hace obligatorio este sistema para adquirir equipamiento médico, a fin de garantizar su ciclo de vida y su operatividad.';
  if (consulta) {
    return {
      ...comun,
      tipo: 'consulta',
      severidad: 'bajo',
      titulo: 'Confirmar el sistema de entrega del equipamiento médico',
      descripcion: [
        loQueDice(s, 'El requerimiento'),
        `${norma} No se exige en un contrato menor (hasta 8 UIT).`,
        `Se consulta al área usuaria:\n1. ¿La compra va por un procedimiento de selección o por un contrato menor?\n2. Si va por un procedimiento de selección, ¿cada cuánto y por cuánto tiempo será el mantenimiento?`,
        `Recomendación: en un procedimiento de selección, el requerimiento debe decir:\n${LO_QUE_DEBE_DECIR}`,
      ].join('\n\n'),
      recomendacion: '',
    };
  }
  return {
    ...comun,
    severidad: 'alto',
    titulo: TITULO[s.caso],
    descripcion: [loQueDice(s, 'El requerimiento'), norma, ...resuelto].join('\n\n'),
    recomendacion: correccionDeLlaveEnMano(),
    solicitud: s.caso === 'omitido' ? 'incorporar' : 'modificar',
    ...(s.caso === 'omitido'
      ? { omision: { id: '3.2.1/equipamiento-medico', contenido: 'El sistema de entrega «llave en mano con mantenimiento».', sustento: 'literal b) del artículo 129 del Reglamento' } }
      : {}),
    fundamento_normativo: [
      { norma: 'Reglamento de la Ley N° 32069', articulo: 'Literal b) del artículo 129 (llave en mano con mantenimiento, obligatorio en equipamiento médico)' },
      ...precedentes.map((p) => ({ norma: p.numero, articulo: `${NOMBRE_DE_FUENTE[p.tipo]}: ${p.criterio}` })),
    ],
    fuentes: precedentes,
  };
}

/** Puro: cambia lo que el modelo dijo del sistema de entrega por el control. */
export function aplicarLlaveEnMano(auditoria: AuditoriaDeRequerimiento, texto: string, denominacion: string, precedentes: FuenteCitada[]): AuditoriaDeRequerimiento {
  if (!leToca(auditoria, denominacion)) return auditoria;
  const s = sistemaDelEquipoMedico(aplanarBases(texto.replace(/\[\[PÁGINA \d+\]\]/g, ' ')), !auditoria.paginas_ilegibles?.length);
  if (!s) return auditoria;
  const consulta = auditoria.regimen !== 'seleccion';
  const propio = hallazgoDe(s, texto, consulta, precedentes);
  const orden = { critico: 0, alto: 1, medio: 2, bajo: 3 } as const;
  const hallazgos = [...auditoria.hallazgos.filter((h) => !esLoMismo(h)), ...(consulta ? [] : [propio])].sort((a, b) => orden[a.severidad] - orden[b.severidad]);
  const cuenta = (g: HallazgoDeAuditoria['severidad']) => hallazgos.filter((h) => h.severidad === g).length;
  const observado = hallazgos.some((h) => h.control === CONTROL || h.tambien?.includes(CONTROL));
  const estado = observado ? (s.caso === 'omitido' ? 'omitido' : 'con_observacion') : 'no_verificable';
  return {
    ...auditoria,
    hallazgos,
    stats: { criticos: cuenta('critico'), altos: cuenta('alto'), medios: cuenta('medio'), bajos: cuenta('bajo') },
    consultas: [...(auditoria.consultas ?? []).filter((h) => !esLoMismo(h)), ...(consulta ? [propio] : [])],
    ...(auditoria.controles
      ? {
          controles: auditoria.controles.map((c) =>
            c.id === CONTROL ? { ...c, estado, motivo: 'El equipamiento médico se compra «llave en mano con mantenimiento» (art. 129 del Reglamento).' } : c,
          ),
        }
      : {}),
  };
}

export async function conLlaveEnMano(cliente: SupabaseClient, auditoria: AuditoriaDeRequerimiento, texto: string, denominacion: string): Promise<AuditoriaDeRequerimiento> {
  if (!leToca(auditoria, denominacion)) return auditoria;
  const precedentes = await precedentesPorNumero(cliente, PRECEDENTES_DE_LLAVE_EN_MANO).catch(() => [] as FuenteCitada[]);
  return aplicarLlaveEnMano(auditoria, texto, denominacion, precedentes);
}

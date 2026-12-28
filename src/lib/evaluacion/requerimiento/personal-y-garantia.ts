/**
 * «Carreras afines», personal no clave para el contrato, funciones del
 * personal y garantía comercial, en un requerimiento (César, documento 32,
 * 28/12/2026). Las reglas, los pronunciamientos y su porqué están en
 * `bases/personal-y-garantia.ts`, que usa también la evaluación de bases.
 *
 * Lo que el modelo dijo de la misma frase se cambia por el control; lo que
 * vio de más (los años de experiencia, un cargo sin funciones) se queda.
 *
 * Desde la fase 2 trae también las obligaciones sin plazo y las listas de
 * protección personal que no coinciden (`bases/obligaciones-y-listas.ts`).
 *
 * En un contrato menor no van el personal no clave ni las funciones: no hay
 * perfeccionamiento del contrato, y los precedentes son de procedimientos
 * de selección.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { AuditoriaDeRequerimiento, HallazgoDeAuditoria } from '@/lib/evaluacion/auditoria-tdr';
import {
  PRECEDENTES,
  fichaDelPunto,
  loResuelto,
  personalYGarantia,
  type FichaDelPunto,
  type PuntoHallado,
} from '@/lib/evaluacion/bases/personal-y-garantia';
import { aplanarBases } from '@/lib/evaluacion/bases/cotejo';
import { NOMBRE_DE_FUENTE, type FuenteCitada } from '@/lib/evaluacion/bases/fuentes';
import { precedentesPorNumero } from '@/lib/evaluacion/bases/precedentes-fijos';
import { controlPorId } from './indice-maestro';
import { segmentarRequerimiento, ubicacionDe, type Clausula } from './segmentar';
import { clausulaDeLaCita } from './ubicar-en-el-documento';

const plano = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ]+/g, ' ').trim();

/** Habla de la misma frase y del mismo defecto, y de nada más. */
function esLoMismo(h: HallazgoDeAuditoria, x: PuntoHallado, ficha: FichaDelPunto): boolean {
  const dicho = `${h.titulo} ${h.recomendacion || h.descripcion}`;
  if (!ficha.tema.test(dicho) || ficha.salvo.test(`${h.titulo} ${h.descripcion} ${h.recomendacion}`)) return false;
  const a = plano(h.extracto_literal.replace(/…$/, ''));
  // Las funciones que faltan no tienen cita: se reconocen por el título.
  if (x.regla === 'funciones') return /funciones|actividades/i.test(h.titulo) && (!!h.omision || /\bno\b|\bsin\b|omi|falta|ausencia/i.test(h.titulo));
  if (a.length < 12) return false;
  return [x, ...x.repetido].some((r) => {
    const f = plano(r.frase);
    return f.length > 12 && (a.includes(f.slice(0, 60)) || a.includes(f.slice(-40)) || f.includes(a.slice(0, 60)));
  });
}

function hallazgoDe(x: PuntoHallado, ficha: FichaDelPunto, clausulas: Clausula[], precedentes: FuenteCitada[]): HallazgoDeAuditoria {
  const control = controlPorId(ficha.control)!;
  const clausula = clausulaDeLaCita(clausulas, x.frase);
  const NO = 'No corresponde';
  const u = clausula ? ubicacionDe(clausula, control.nombre) : { pagina: NO, capitulo: control.nombre, numeral: NO, literal: NO };
  const resuelto = loResuelto(x.regla, precedentes);
  const comun = {
    id: `personal_y_garantia_${x.regla}`,
    control: ficha.control,
    categoria: control.categoria,
    ubicacion: `Pág. ${u.pagina} · Cap. ${u.capitulo} · Numeral ${u.numeral} · Literal ${u.literal}`,
    ubicacion_detalle: u,
    extracto_literal: x.frase.length > 600 ? `${x.frase.slice(0, 600)}…` : x.frase,
    origen: 'control' as const,
    sin_precedentes: true,
    titulo: ficha.titulo,
  };
  const partes = [ficha.problema, ficha.porQueImporta, ...(resuelto ? [`Qué ha resuelto el OECE:\n${resuelto}`] : [])];
  if (ficha.tipo === 'consulta') {
    return {
      ...comun,
      tipo: 'consulta',
      severidad: 'bajo',
      descripcion: [
        ficha.problema,
        ficha.porQueImporta,
        ficha.solicitud.replace('a la Entidad', 'al área usuaria'),
        `Base legal: ${ficha.fundamento.map((f) => `${f.articulo}, ${f.norma}`).join('; ')}.`,
        ...(resuelto ? [`Qué ha resuelto el OECE:\n${resuelto}`] : []),
        `Recomendación: ${ficha.correccion}`,
      ].join('\n\n'),
      recomendacion: '',
    };
  }
  return {
    ...comun,
    severidad: ficha.severidad,
    descripcion: partes.join('\n\n'),
    recomendacion: ficha.correccion,
    solicitud: ficha.solicitudEs,
    fundamento_normativo: [
      ...ficha.fundamento,
      ...precedentes.map((p) => ({ norma: p.numero, articulo: `${NOMBRE_DE_FUENTE[p.tipo]}: ${p.criterio}` })),
    ],
    fuentes: precedentes,
  };
}

/** Puro: cambia lo que el modelo dijo de esas frases por los controles. */
export function aplicarPersonalYGarantia(auditoria: AuditoriaDeRequerimiento, texto: string, precedentes: FuenteCitada[]): AuditoriaDeRequerimiento {
  const menor = auditoria.regimen === 'menor_8uit';
  const puntos = personalYGarantia(aplanarBases(texto.replace(/\[\[PÁGINA \d+\]\]/g, ' ')), {
    completo: !auditoria.paginas_ilegibles?.length,
    menor,
  });
  if (puntos.length === 0) return auditoria;
  const clausulas = segmentarRequerimiento(texto, { conPaginas: texto.includes('[[PÁGINA ') });
  const propios = puntos.map((x) => {
    const ficha = fichaDelPunto(x, 'El requerimiento', menor);
    const suyos = menor ? [] : PRECEDENTES[x.regla].flatMap((p) => precedentes.filter((f) => f.numero === p.numero));
    return { x, ficha, h: hallazgoDe(x, ficha, clausulas, suyos) };
  });
  const repetido = (h: HallazgoDeAuditoria) => h.origen !== 'control' && propios.some(({ x, ficha }) => esLoMismo(h, x, ficha));
  const quitados = auditoria.hallazgos.filter(repetido);
  // La lectura de conjunto nombra las carreras que faltan («incluir
  // Ingeniería Mecatrónica»): eso no lo sabe el código y no se pierde.
  const carreras = quitados.filter((h) => h.control === '6.2.1' && /\b(?:inclu|ampl|a[ñn]ad|incorpor|consign|admit)\w*/i.test(h.recomendacion) && !/afines\s*[(:]/i.test(h.recomendacion));
  const deAfines = propios.find((p) => p.x.regla === 'afines');
  if (deAfines && carreras.length) {
    deAfines.h.recomendacion = `${deAfines.h.recomendacion}\n\nPropuesta para que el área usuaria la valide: ${carreras.map((h) => h.recomendacion.trim()).join(' ')}`;
  }
  const orden = { critico: 0, alto: 1, medio: 2, bajo: 3 } as const;
  const hallazgos = [...auditoria.hallazgos.filter((h) => !quitados.includes(h)), ...propios.map((p) => p.h).filter((h) => h.tipo !== 'consulta')].sort(
    (a, b) => orden[a.severidad] - orden[b.severidad],
  );
  const consultas = [...(auditoria.consultas ?? []).filter((h) => !repetido(h)), ...propios.map((p) => p.h).filter((h) => h.tipo === 'consulta')];
  const observado = (id: string) => hallazgos.some((h) => h.control === id || h.tambien?.includes(id));
  const controles = auditoria.controles?.map((c) => {
    const suyo = propios.find((p) => p.ficha.control === c.id);
    if (suyo && observado(c.id)) {
      // «Omitido» lo dice quien comprobó la omisión, no este control.
      if (c.estado === 'omitido') return c;
      return { ...c, estado: 'con_observacion' as const, ...(c.estado === 'con_observacion' ? {} : { motivo: `${suyo.ficha.titulo}.` }) };
    }
    if (suyo) return { ...c, estado: 'no_verificable' as const, motivo: `${suyo.ficha.titulo}.`, falta: 'el sustento técnico de la exigencia' };
    // Un control que solo estaba observado por lo mismo ya no lo está.
    const perdido = quitados.some((h) => h.control === c.id || h.tambien?.includes(c.id));
    return perdido && !observado(c.id) ? { ...c, estado: 'conforme' as const, motivo: 'Lo que se observaba se trata en otro control de esta evaluación.' } : c;
  });
  const cuenta = (s: HallazgoDeAuditoria['severidad']) => hallazgos.filter((h) => h.severidad === s).length;
  return {
    ...auditoria,
    hallazgos,
    stats: { criticos: cuenta('critico'), altos: cuenta('alto'), medios: cuenta('medio'), bajos: cuenta('bajo') },
    consultas,
    ...(controles ? { controles } : {}),
  };
}

export async function conPersonalYGarantia(cliente: SupabaseClient, auditoria: AuditoriaDeRequerimiento, texto: string): Promise<AuditoriaDeRequerimiento> {
  if (!/afin|no\s+clave|personal\s+clave|garant[íi]a|confidencial|reserva|custodia|repuesto|soporte|protecci[óo]n|\bEPP/i.test(texto)) return auditoria;
  // Sin la biblioteca, el control sigue: solo queda sin precedentes.
  const precedentes =
    auditoria.regimen === 'menor_8uit' ? [] : await precedentesPorNumero(cliente, Object.values(PRECEDENTES).flat()).catch(() => [] as FuenteCitada[]);
  return aplicarPersonalYGarantia(auditoria, texto, precedentes);
}

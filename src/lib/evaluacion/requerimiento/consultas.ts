/**
 * Las consultas al área usuaria, aparte de las observaciones.
 *
 * César, documento 24 (14/12/2026): «Considero que falta una pestaña de
 * consultas […] en vez que diga "texto observado", debe decir "texto
 * materia de consulta" y […] "detalle de la consulta"».
 *
 * Qué es cada una lo dice el artículo 66 del Reglamento: la consulta pide
 * una aclaración o información adicional; la observación sostiene que hay
 * una vulneración. Por eso una consulta no lleva prioridad, ni norma que se
 * vulnera, ni propuesta de modificación.
 *
 * Salen de dos sitios:
 *   · las que escribe el juez de cada grupo (`evaluar-indice.ts`);
 *   · por código, un control que quedó «No verificable» sin consulta: falta
 *     un dato que solo tiene el área usuaria. Así también las tienen las
 *     evaluaciones anteriores al cambio.
 *
 * La pantalla también lo usa: de `auditoria-tdr.ts` solo se toman los tipos,
 * porque trae consigo la búsqueda y el modelo.
 */
import type { HallazgoDeAuditoria, UbicacionDetallada } from '@/lib/evaluacion/auditoria-tdr';
import { sinCodigos } from './cita-textual';
import { controlPorId, type ControlDelIndice, type ResultadoDelControl } from './indice-maestro';
import { parteObservada } from './parte-observada';
import { ubicacionDe, type Clausula } from './segmentar';

const NO = 'No corresponde';

export const esConsulta = (h: Pick<HallazgoDeAuditoria, 'tipo'>): boolean => h.tipo === 'consulta';

const plano = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ]+/g, ' ')
    .trim();

const texto = (v: unknown): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');

function consulta(id: string, control: ControlDelIndice, titulo: string, u: UbicacionDetallada, extracto: string, detalle: string): HallazgoDeAuditoria {
  return {
    id,
    tipo: 'consulta',
    control: control.id,
    categoria: control.categoria,
    severidad: 'bajo',
    titulo: titulo.slice(0, 140),
    ubicacion: `Pág. ${u.pagina} · Cap. ${u.capitulo} · Numeral ${u.numeral} · Literal ${u.literal}`,
    ubicacion_detalle: u,
    extracto_literal: extracto,
    descripcion: detalle,
    recomendacion: '',
    origen: 'tema',
  };
}

/** ¿Ya se observa ese mismo texto en ese control? Entonces no se consulta además. */
function yaSeObserva(control: string, extracto: string, hallazgos: HallazgoDeAuditoria[]): boolean {
  const a = plano(extracto);
  return hallazgos.some((h) => {
    if (h.control !== control && !h.tambien?.includes(control)) return false;
    const b = plano(h.extracto_literal.replace(/…$/, ''));
    return !a || !b || a.includes(b.slice(0, 60)) || b.includes(a.slice(0, 60));
  });
}

/** Las del juez de un grupo: solo de sus controles, con el texto comprobado en la cláusula. */
export function leerConsultas(
  crudo: unknown,
  d: { controles: ControlDelIndice[]; clausulas: Clausula[]; hallazgos: HallazgoDeAuditoria[] },
): HallazgoDeAuditoria[] {
  const salida: HallazgoDeAuditoria[] = [];
  for (const [n, bruto] of (Array.isArray(crudo) ? crudo : []).entries()) {
    const q = (bruto ?? {}) as Record<string, unknown>;
    const control = d.controles.find((c) => c.id === texto(q.control));
    const detalle = sinCodigos(texto(q.detalle));
    const titulo = sinCodigos(texto(q.titulo));
    if (!control || !titulo || detalle.length < 20) continue;
    const c = d.clausulas[Number(texto(q.clausula).replace(/\D/g, '') || '0') - 1];
    let extracto = texto(q.extracto_literal);
    if (c && extracto && !plano(c.texto).includes(plano(extracto.replace(/…$/, '')).slice(0, 50))) extracto = parteObservada(c.texto, `${extracto} ${titulo}`);
    // Sin cláusula no hay de dónde comprobar la cita.
    if (!c) extracto = '';
    if (yaSeObserva(control.id, extracto, d.hallazgos)) continue;
    const u = c ? ubicacionDe(c, control.nombre) : { pagina: NO, capitulo: control.nombre, numeral: NO, literal: NO };
    salida.push(consulta(`consulta_${control.id.replace(/\./g, '_')}_${n + 1}`, control, titulo, u, extracto, detalle));
  }
  return salida;
}

/**
 * Lo que no depende del área usuaria: lo que A-LexIA no pudo leer, y lo que
 * se comprueba después en las bases, la orden o el contrato.
 */
const NO_ES_DEL_AREA_USUARIA = /p[áa]ginas que (?:no )?se pudieron leer|^no es una omisi[óo]n|se completa y se comprueba despu[ée]s/i;
const DE_LA_DEC = /^(?:las? |el |los )?(?:bases?\b|proforma|contrato\b|orden de (?:compra|servicio)|r[ée]gimen de la contrataci[óo]n|cuant[íi]a|estrategia de contrataci[óo]n|indagaci[óo]n|norma sectorial)/i;

const punto = (t: string) => (/[.!?]$/.test(t) ? t : `${t}.`);

/** Todas las consultas de una evaluación, en el orden del índice. */
export function consultasDe(r: { consultas?: HallazgoDeAuditoria[]; controles?: ResultadoDelControl[]; hallazgos?: HallazgoDeAuditoria[] }): HallazgoDeAuditoria[] {
  // El auditor general pudo observar después lo mismo que se consultaba.
  const delJuez = (r.consultas ?? []).filter((q) => !yaSeObserva(q.control ?? '', q.extracto_literal, r.hallazgos ?? []));
  const porCodigo = (r.controles ?? []).flatMap((c) => {
    const control = controlPorId(c.id);
    if (!control || c.estado !== 'no_verificable' || NO_ES_DEL_AREA_USUARIA.test(c.motivo) || DE_LA_DEC.test(c.falta ?? '') || delJuez.some((q) => q.control === c.id)) return [];
    const falta = c.falta?.trim().replace(/[.\s]+$/, '');
    const detalle = [
      c.motivo && !/^El requerimiento no lo trata, y falta un dato/.test(c.motivo)
        ? punto(c.motivo.trim())
        : c.motivo
          ? `El requerimiento no dice nada sobre «${control.nombre}».`
          : `No se puede comprobar «${control.nombre}» con lo que dice el requerimiento.`,
      falta
        ? `Se consulta al área usuaria: ¿puede confirmar este punto y remitir o precisar lo siguiente: ${falta}?`
        : 'Se consulta al área usuaria: ¿puede confirmar este punto y señalar el documento que lo sustenta?',
    ].join(' ');
    return [consulta(`consulta_${c.id.replace(/\./g, '_')}`, control, `Confirmar: ${control.nombre}`, { pagina: NO, capitulo: control.nombre, numeral: NO, literal: NO }, '', detalle)];
  });
  const orden = (q: HallazgoDeAuditoria) => (q.control ?? '9').split('.').reduce((n, x) => n * 100 + Number(x), 0) * (100 ** (3 - (q.control ?? '9').split('.').length));
  return [...delJuez, ...porCodigo].sort((a, b) => orden(a) - orden(b));
}

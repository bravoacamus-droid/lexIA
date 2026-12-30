/**
 * Los apartados «de corresponder» que quedaron fuera del documento y por qué.
 *
 * Guía maestra de César (28/12/2026), apartado 7: cuando una condición se
 * descarta se registra el motivo, y «el desconocimiento jamás justifica “No
 * corresponde”». Hasta ahora se apagaba un apartado y no quedaba rastro de la
 * razón: quien revisaba en la DEC no podía saber si se descartó o se olvidó.
 *
 * El motivo es registro interno: no sale en el Word ni va a la IA. No bloquea
 * nada (si debe hacerlo está entre las preguntas para César).
 *
 * Prueba sin red: `scripts/pruebas/evaluar-lo-generado.ts`.
 */
import { bloqueVisible, type RespuestasRequerimiento } from './ensamblador';
import type { PlantillaRequerimiento, Seccion } from './plantilla-tipos';

export const MAX_MOTIVO = 400;

export interface ApartadoFuera {
  /** La condición que lo enciende. */
  id: string;
  titulo: string;
  motivo: string;
}

/**
 * Lo que quedó fuera, sin repetir y sin lo que cuelga de un apartado ya
 * descartado: «si se descarta una sección completa, no preguntes por sus
 * subcampos».
 */
export function apartadosFuera(plantilla: PlantillaRequerimiento, r: RespuestasRequerimiento): ApartadoFuera[] {
  const fuera = new Map<string, ApartadoFuera>();
  const anotar = (id: string, titulo: string) => {
    if (!fuera.has(id)) fuera.set(id, { id, titulo, motivo: (r.motivos?.[id] ?? '').trim() });
  };
  const recorrer = (secciones: Seccion[]) => {
    for (const s of secciones) {
      // Lo que depende de una alternativa que no se eligió no se descartó.
      if (s.visibleSi && !bloqueVisible(s, r)) continue;
      if (s.condicion && !r.condiciones[s.condicion]) {
        anotar(s.condicion, s.titulo);
        continue;
      }
      for (const b of s.bloques) {
        const condicion = 'visibleSi' in b ? b.visibleSi?.condicion : undefined;
        if (condicion && !r.condiciones[condicion]) anotar(condicion, 'etiqueta' in b && b.etiqueta ? String(b.etiqueta) : s.titulo);
      }
      recorrer(s.subsecciones ?? []);
    }
  };
  recorrer(plantilla.secciones);
  return [...fuera.values()];
}

const plano = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();

/** «No sé» se busca con su tilde: sin ella es «no se requiere», que sí puede ser un motivo. */
const NO_LO_SE = /(?:^|[^\p{L}])no (?:lo |la )?sé(?![\p{L}])|(?:^|[^\p{L}])no (?:lo )?se[ .]*$/iu;
const NO_SE_SABE =
  /\bno (?:lo |la |se )?(?:sabemos|sabe|conozco|conocemos|conoce)\b|\bdesconoc|\b(?:aun|todavia) no (?:se |lo |la |esta |hay )?(?:sab|defin|decid|ten|conoc|dato|informacion)|\bpor (?:definir|confirmar|determinar)\b|\bfalta (?:saber|definir|confirmar|el dato|la informacion)\b|\bno (?:tengo|tenemos|hay|contamos con|cuento con) (?:el |la |ese |esa |este |esta )?(?:dato|informacion)|\b(?:relato|proyecto|documento|usuario|area usuaria) no (?:lo |la |los |las )?(?:menciona|indica|especifica|senala|dice)|\bno se (?:menciona|indica|especifica|senala)\b/;
const NO_DICE_NADA = /^(?:no (?:corresponde|aplica|va|procede|se requiere|se necesita|es necesari[oa]|hace falta)|n\/?a|ninguno|ninguna|nada|-+|x+|\.+)[ .]*$/;

/** Qué le falta a un motivo para serlo; `null` si está bien o si no hay nada escrito. */
export function reparoDelMotivo(motivo: string): string | null {
  const t = plano(motivo);
  if (!t) return null;
  if (NO_DICE_NADA.test(t)) return 'Eso repite la decisión. Di qué tiene esta contratación para que el apartado no haga falta.';
  if (NO_LO_SE.test(motivo.trim()) || NO_SE_SABE.test(t)) return 'Que falte el dato no lo descarta. Si no lo sabes todavía, inclúyelo: queda como pendiente.';
  return null;
}

/** Lo que puso la generación y no explica nada por sí solo. */
const DE_LA_INTERFAZ = /^(?:Lo descartaste tú|A-LexIA no pudo pronunciarse)/;

/**
 * Los motivos con que A-LexIA apagó cada apartado, sin pisar los que escribió
 * la persona. Uno que solo dice que el relato no lo menciona no se guarda: no
 * es un motivo.
 */
export function motivosDeLaGeneracion(
  previos: Record<string, string> | undefined,
  apagados: Array<{ id: string; razon: string }>,
): Record<string, string> {
  const salida = { ...(previos ?? {}) };
  for (const a of apagados) {
    const razon = a.razon.trim();
    if (salida[a.id]?.trim() || !razon || DE_LA_INTERFAZ.test(razon) || reparoDelMotivo(razon)) continue;
    salida[a.id] = razon.slice(0, MAX_MOTIVO);
  }
  return salida;
}

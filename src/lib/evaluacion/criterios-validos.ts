/**
 * Lo que no se observa, porque la biblioteca dice que es válido.
 *
 * POR QUÉ (César, 14/12/2026)
 *
 * 1. LAS PENALIDADES EN UIT. «Sí es válido»: la UIT es una base de cálculo
 *    objetiva, y no hay que atarla al monto del contrato. Leído en la
 *    biblioteca el Pronunciamiento N° 195-2026/OECE-DSAT (cuestionamiento
 *    6): se pedía quitar el porcentaje de la UIT por ser «una unidad de
 *    referencia tributaria ajena al valor económico real», y el OECE no lo
 *    acogió. Sigue valiendo observar que una penalidad sea desproporcionada,
 *    que no diga sobre qué se calcula o que no tenga procedimiento.
 *
 * 2. LA EXPERIENCIA TAL COMO LA TRAE EL FORMATO. En un contrato menor se
 *    observaron dos frases: los «quince (15) años anteriores a la fecha de
 *    la presentación de ofertas» (proponiendo «por ejemplo, 3 años», que no
 *    salen de ninguna norma) y que la experiencia con privados se acredite
 *    con comprobantes de pago cancelados. César pidió contrastarlas con la
 *    biblioteca, y las dos son texto literal: de las bases estándar (así
 *    las transcriben, entre otros, la Resolución N° 8323-2026-TCP-S1 y el
 *    Pronunciamiento N° 504-2026/OECE-DSAT) y de los anexos 1 y 2 para
 *    contratos de hasta 8 UIT que él nos dio (`uit-eett.ts`, `uit-tdr.ts`).
 *    El monto, los similares o pedir algo más que el formato se siguen
 *    observando.
 *
 * Prueba sin red: `scripts/pruebas/doc24-adicional.ts`.
 */
import type { AuditoriaDeRequerimiento, HallazgoDeAuditoria } from './auditoria-tdr';

const plano = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');

export interface LoObservado {
  titulo: string;
  /** El texto del documento que se observa. */
  cita: string;
  detalle: string;
}

const UIT = /\buits?\b|unidad(?:es)? impositivas? tributarias?/;
/** Se queja de la UIT como base, y no de otra cosa. */
const CONTRA_LA_UIT =
  /(?:\buits?\b|impositivas? tributarias?)[^.]{0,160}(?:no (?:guarda|tiene) (?:relacion|vinculo|proporcion)|ajen[ao]|en (?:lugar|vez) de|desvinculad|independiente(?:mente)? del (?:monto|valor)|sin (?:relacion|vinculo))|(?:calcul|expres|fij|establec|determin|vincul|refer)[^.]{0,90}(?:sobre|en funcion|respecto|al|del)[^.]{0,30}(?:monto|valor)[^.]{0,40}(?:contrat|prestacion|item|entregable)[^.]{0,80}(?:no|en (?:lugar|vez) de)[^.]{0,40}\buit\b/;
/** Con esto la observación tiene además otro motivo, y se queda. */
const OTRO_MOTIVO_EN_PENALIDADES =
  /descargo|procedimiento|verificacion|subjetiv|ambigu|indetermin|dos veces|duplic|doble|mismo (?:hecho|supuesto|incumplimiento)|penalidad por mora|excede|supera|tope|excesiv|gravedad|confiscator/;

export function objetaLaUIT(o: LoObservado): boolean {
  const dicho = plano(`${o.titulo}. ${o.detalle}`);
  if (!UIT.test(plano(o.cita)) && !UIT.test(dicho)) return false;
  return /penalidad/.test(`${plano(o.cita)} ${dicho}`) && CONTRA_LA_UIT.test(dicho) && !OTRO_MOTIVO_EN_PENALIDADES.test(dicho);
}

type Objeto = AuditoriaDeRequerimiento['objeto_contratacion'];

/** Los años del formato: en un contrato menor, los anexos 1 y 2; en uno de selección, las bases estándar. */
function periodosDelFormato(objeto: Objeto, menor: boolean): number[] {
  if (!objeto) return menor ? [10, 15] : [];
  if (objeto === 'bienes') return [10];
  if (objeto === 'servicios') return menor ? [15] : [10, 15, 25];
  return menor ? [] : [25];
}

const EN_LETRAS: Record<string, number> = { diez: 10, quince: 15, veinticinco: 25 };
const PERIODO = /(?:durante|en) los (?:ultimos )?(?:(diez|quince|veinticinco)\b ?)?(?:\(?(\d{1,2})\)?)? ?anos anteriores a la (?:fecha de (?:la )?)?presentacion/;
const ACREDITACION = /contrataciones realizadas con privados|no es posible que acredite su experiencia|comprobantes? de pago cuya cancelacion se acredite/;

/** Qué frase del formato se está observando, o `null`. */
export function objetaElFormato(o: LoObservado, objeto: Objeto, menor: boolean): 'periodo' | 'acreditacion' | null {
  const [cita, titulo] = [plano(o.cita), plano(o.titulo)];
  // El monto y los similares sí los decide la Entidad.
  if (/\bmonto|facturad|cuantia|similar/.test(titulo)) return null;
  if (ACREDITACION.test(cita) && /acredit|comprobante|cancelad|privad|experiencia/.test(titulo)) {
    // «Copia legalizada» o «factura original» no están en el formato.
    return /legalizad|notari|original|fedatead|apostill/.test(cita) ? null : 'acreditacion';
  }
  const p = PERIODO.exec(cita);
  const anos = p ? (p[2] ? Number(p[2]) : EN_LETRAS[p[1] ?? '']) : undefined;
  if (!anos || !periodosDelFormato(objeto, menor).includes(anos)) return null;
  return /\bano|period|antigued|temporal|presentacion de ofertas|reglas de seleccion|experiencia/.test(titulo) ? 'periodo' : null;
}

const comoObservado = (h: HallazgoDeAuditoria): LoObservado => ({
  titulo: h.titulo,
  cita: h.extracto_literal,
  detalle: `${h.descripcion} ${h.recomendacion}`,
});

/** Puro: quita esas observaciones y explica en el control por qué se cumple. */
export function sinLoQueEsValido(a: AuditoriaDeRequerimiento): AuditoriaDeRequerimiento {
  const menor = a.regimen === 'menor_8uit';
  const porque = new Map<string, string>();
  const motivoDe = (h: HallazgoDeAuditoria): string => {
    if (objetaLaUIT(comoObservado(h))) return 'La penalidad en porcentaje de la UIT es válida: es una base de cálculo objetiva y no tiene que calcularse sobre el monto del contrato.';
    const que = objetaElFormato(comoObservado(h), a.objeto_contratacion, menor);
    if (!que) return '';
    const formato = menor ? 'del formato para contratos de hasta 8 UIT, igual que en las bases estándar' : 'de las bases estándar';
    return que === 'periodo' ? `El periodo de la experiencia es el ${formato}.` : `La forma de acreditar la experiencia es la ${formato}.`;
  };
  const quitar = (h: HallazgoDeAuditoria) => {
    const motivo = motivoDe(h);
    for (const id of motivo ? [h.control, ...(h.tambien ?? [])] : []) if (id) porque.set(id, [porque.get(id), motivo].filter((x, i, l) => x && l.indexOf(x) === i).join(' '));
    return !!motivo;
  };
  const hallazgos = a.hallazgos.filter((h) => !quitar(h));
  const consultas = a.consultas?.filter((h) => !quitar(h));
  if (porque.size === 0 && hallazgos.length === a.hallazgos.length && consultas?.length === a.consultas?.length) return a;
  const cuenta = (s: HallazgoDeAuditoria['severidad']) => hallazgos.filter((h) => h.severidad === s).length;
  return {
    ...a,
    hallazgos,
    stats: { criticos: cuenta('critico'), altos: cuenta('alto'), medios: cuenta('medio'), bajos: cuenta('bajo') },
    ...(consultas ? { consultas } : {}),
    ...(a.controles
      ? {
          controles: a.controles.map((c) =>
            c.estado === 'con_observacion' && porque.has(c.id) && !hallazgos.some((h) => h.control === c.id || h.tambien?.includes(c.id))
              ? { ...c, estado: 'conforme' as const, motivo: porque.get(c.id)! }
              : c,
          ),
        }
      : {}),
  };
}

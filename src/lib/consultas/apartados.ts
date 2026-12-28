/**
 * Los apartados de una consulta u observación.
 *
 * César, documento 32 (28/12/2026): el escrito lleva los mismos apartados
 * que la evaluación de las bases —qué dicen las bases, qué dice la norma,
 * por qué no se cumple, qué puede pasar si queda así y la solicitud— y ya no
 * «Sustento Fáctico» ni «Sustento Jurídico».
 *
 * Los escritos guardados antes tienen los rótulos viejos. No se cambian en
 * la base: se ordenan al leerlos, y quedan así cuando la persona los edita.
 * Los que presentó un participante (la absolución) no se tocan: es su texto.
 */
import { TRAMOS_DE_CONSULTA, TRAMOS_DE_OBSERVACION, tramoTieneTexto, type TipoFormulacion, type Tramo } from './tipos';

/** Los del modelo del 23/09/2026. Se siguen leyendo en los Word de terceros. */
export const ROTULOS_ANTERIORES = { factico: '1. Sustento Fáctico', juridico: '2. Sustento Jurídico', solicitud: '3. Solicitud', consulta: 'Consulta' } as const;

const sinNumero = (t: string | null) => (t ?? '').replace(/^\d+\s*[.)]\s*/, '').trim();
const esAnterior = (t: Tramo) => /^sustento\s+(?:f[áa]ctico|jur[íi]dico)$/i.test(sinNumero(t.rotulo)) || /^\d+\s*[.)]\s*solicitud$/i.test(t.rotulo ?? '') || /^consulta$/i.test(t.rotulo ?? '');

export function conApartados(cuerpo: Tramo[], tipo: TipoFormulacion): Tramo[] {
  if (!cuerpo.some(esAnterior)) return cuerpo;
  const [referencia, bases, norma, porQue, consecuencia, solicitud] = tipo === 'consulta' ? TRAMOS_DE_CONSULTA : TRAMOS_DE_OBSERVACION;
  const sueltos: Tramo[] = [];
  const de = new Map<string, Tramo>();
  const sumar = (rotulo: string, t: Pick<Tramo, 'parrafos' | 'vinetas'>) => {
    const ya = de.get(rotulo) ?? { rotulo, parrafos: [] };
    const vinetas = [...(ya.vinetas ?? []), ...(t.vinetas ?? [])];
    de.set(rotulo, { rotulo, parrafos: [...ya.parrafos, ...t.parrafos], ...(vinetas.length ? { vinetas } : {}) });
  };
  for (const t of cuerpo) {
    const r = sinNumero(t.rotulo).toLowerCase();
    if (/^sustento\s+f/.test(r)) {
      // El primer párrafo decía qué exigen las bases y el resto, por qué
      // está mal: así lo pedía el formato anterior.
      const [primero, ...resto] = t.parrafos;
      sumar(bases, { parrafos: primero ? [primero] : [], vinetas: resto.length ? undefined : t.vinetas });
      if (resto.length) sumar(porQue, { parrafos: resto, vinetas: t.vinetas });
    } else if (/^sustento\s+j/.test(r)) sumar(norma, t);
    else if (r === 'solicitud' || r === 'consulta') sumar(solicitud, t);
    else {
      const conocido = [referencia, bases, norma, porQue, consecuencia].find((x) => x.toLowerCase() === r);
      if (conocido) sumar(conocido, t);
      else sueltos.push(t);
    }
  }
  return [...sueltos, ...[referencia, bases, norma, porQue, consecuencia, solicitud].flatMap((r) => de.get(r) ?? [])].filter(tramoTieneTexto);
}

const NOMBRA_UNA_NORMA = /art[íi]culo|numeral|\bley\b|reglamento|decreto|resoluci[óo]n|opini[óo]n|pronunciamiento|acuerdo|directiva|bases est[áa]ndar|principio/i;
const DICE_QUE_NO_HAY = /^no (?:se |hay|existe|obra)[^.]{0,80}(?:sustento|cita|norma|disponible)/i;

/**
 * Sin una norma que citar, la IA llenaba «Qué dice la norma» con «No se
 * incluye cita normativa al no contarse con sustento disponible», y eso iba
 * al documento que se presenta. El apartado se quita: así el registro
 * avisa de que falta.
 */
export function sinNormaVacia(cuerpo: Tramo[]): Tramo[] {
  return cuerpo.filter((t) => {
    if (sinNumero(t.rotulo).toLowerCase() !== TRAMOS_DE_OBSERVACION[2].toLowerCase()) return true;
    if (t.vinetas?.some((v) => NOMBRA_UNA_NORMA.test(`${v.titulo ?? ''} ${v.texto}`))) return true;
    return t.parrafos.some((p) => NOMBRA_UNA_NORMA.test(p) && !DICE_QUE_NO_HAY.test(p.trim()));
  });
}

/**
 * De una observación de la evaluación de bases al escrito que se presenta.
 *
 * César, documento 32 (28/12/2026): «A-LexIA deberá trasladar al documento
 * los resultados obtenidos en la evaluación de las bases», conservando
 * «íntegramente el sustento identificado, sin resumirlo arbitrariamente», y
 * sin «inventar incumplimientos para justificar una consulta».
 *
 * El análisis ya viene por partes con subtítulo (`analisis-en-bloques.ts`).
 * Aquí solo se decide en qué apartado va cada una; no se redacta nada.
 */
import { bloquesDelAnalisis } from '@/lib/evaluacion/bases/analisis-en-bloques';
import { NOMBRE_DE_FUENTE } from '@/lib/evaluacion/bases/fuentes';
import type { HallazgoBases } from '@/lib/evaluacion/bases/tipos';
import { TRAMOS_DE_CONSULTA, TRAMOS_DE_OBSERVACION, tramoTieneTexto, type Tramo } from './tipos';

const DE_LAS_BASES = /^qué dicen? (?:las bases|el requerimiento)/i;
const DE_LA_NORMA = /\bnorma\b|\bOECE\b|\bTribunal\b|\bresuelto\b|bases est[áa]ndar|^cuándo está permitido|^qué deben? (?:decir|tener)/i;
const DE_LA_CONSECUENCIA = /^qué puede pasar|^por qué importa|afecta a la competencia/i;
const DEL_MOTIVO = /^por qué (?:no se cumple|conviene aclararlo)/i;

type Vineta = NonNullable<Tramo['vinetas']>[number];

/** «• Artículo 5 de la Ley: lo que dispone» → el nombre en negrita y su texto. */
function vinetaDe(linea: string): Vineta {
  const t = linea.replace(/^•\s*/, '').trim();
  const corte = t.search(/:\s/);
  // Un «dice: «…»» de más adelante no es el nombre de la norma.
  return corte > 0 && corte <= 220 && !/[«"]/.test(t.slice(0, corte)) ? { titulo: t.slice(0, corte), texto: t.slice(corte + 1).trim() } : { texto: t };
}

const lineas = (t: string) => t.split('\n').map((x) => x.trim()).filter(Boolean);

export function tramosDelHallazgo(h: HallazgoBases): Tramo[] {
  const esConsulta = h.paraElProveedor.tipo === 'consulta';
  const [referencia, bases, norma, porQue, consecuencia, solicitud] = esConsulta ? TRAMOS_DE_CONSULTA : TRAMOS_DE_OBSERVACION;

  const partes = { bases: [] as string[], motivo: [] as string[], consecuencia: [] as string[], norma: [] as string[] };
  const vinetas: Vineta[] = [];
  for (const b of bloquesDelAnalisis(h.analisis)) {
    const s = b.subtitulo ?? '';
    if (DE_LAS_BASES.test(s)) partes.bases.push(...lineas(b.texto));
    else if (DE_LA_CONSECUENCIA.test(s)) partes.consecuencia.push(...lineas(b.texto));
    else if (s && DE_LA_NORMA.test(s)) {
      const propio = /^qué dice la norma/i.test(s);
      for (const l of lineas(b.texto)) {
        if (l.startsWith('•')) vinetas.push(vinetaDe(l));
        else if (propio) partes.norma.push(l);
        // «Cuándo está permitido» o «Qué deben decir las bases» conservan su nombre.
        else vinetas.push(/resuelto/i.test(s) ? { texto: l } : { titulo: s, texto: l });
      }
    } else if (!s || DEL_MOTIVO.test(s)) partes.motivo.push(...lineas(b.texto));
    else {
      const [primera, ...resto] = lineas(b.texto);
      partes.motivo.push(`**${s}${/[?:.]$/.test(s) ? '' : ':'}** ${primera ?? ''}`.trim(), ...resto);
    }
  }
  const cita = h.enLasBases.trim().replace(/\.$/, '');
  // Los controles por código cuentan el problema en «Qué dicen las bases»:
  // con la transcripción delante, ese es el motivo.
  if (cita && !partes.motivo.length) partes.motivo = partes.bases.splice(0);
  if (cita) partes.bases.unshift(`Las bases establecen: «${cita}».`);
  else if (!partes.bases.length && h.tipo === 'omision') partes.bases.push('Las bases no contienen la disposición que aquí se indica.');

  // Lo que trae la biblioteca y el análisis no nombró, con su criterio.
  const dicho = h.analisis;
  for (const f of h.fuentes ?? []) {
    if (dicho.includes(f.numero)) continue;
    vinetas.push({ titulo: f.tipo === 'ley' || f.tipo === 'reglamento' ? f.numero : `${f.numero} (${NOMBRE_DE_FUENTE[f.tipo]})`, texto: f.criterio });
  }
  if (h.enElEstandar?.trim()) partes.norma.unshift(`Las bases estándar disponen: «${h.enElEstandar.trim().replace(/\.$/, '')}».`);
  if (!partes.norma.length && !vinetas.length && h.norma && !esConsulta) partes.norma.push(`Se vulnera: ${h.norma.replace(/\.$/, '')}.`);

  return [
    {
      rotulo: referencia,
      parrafos: [
        `Sección ${h.seccion} de las bases, ${h.capitulo.replace(/^CAPÍTULO/, 'Capítulo')}` +
          `${h.numeral ? `, numeral ${h.numeral}` : ''}` +
          `${h.literal ? `, literal ${h.literal.replace(/\.$/, '')}` : ''}` +
          `${h.pagina ? `, página ${h.pagina}` : ''}.${h.titulo ? ` Asunto: ${h.titulo.replace(/\.$/, '')}.` : ''}`,
      ],
    },
    { rotulo: bases, parrafos: partes.bases },
    { rotulo: norma, parrafos: partes.norma, ...(vinetas.length ? { vinetas } : {}) },
    { rotulo: porQue, parrafos: partes.motivo },
    { rotulo: consecuencia, parrafos: partes.consecuencia },
    { rotulo: solicitud, parrafos: lineas(h.paraElProveedor.solicitud) },
  ].filter(tramoTieneTexto);
}

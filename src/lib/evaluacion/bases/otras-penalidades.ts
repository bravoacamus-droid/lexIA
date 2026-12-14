/**
 * El procedimiento de las «otras penalidades»: notificar, recibir los
 * descargos y decidir, cada cosa con su plazo.
 *
 * POR QUÉ (César, documento 25, 14/12/2026)
 *
 * En unas bases del Vaso de Leche el cuadro de otras penalidades solo
 * decía «Según informe del responsable del Vaso de Leche». La evaluación lo
 * vio —tres veces, con tres redacciones— y César la dio por buena, pero
 * pidió «ser mas explicativo y no muy resumido», con las partes del
 * procedimiento y los plazos que se usan: notificación y descargos de dos a
 * cinco días, decisión de dos a siete.
 *
 * Que el procedimiento falte lo comprueba el código: las bases estándar
 * piden tres datos y las tres cosas se escriben con las mismas palabras
 * («descargos», «días»). Así sale siempre, una sola vez y con la misma
 * explicación. Lo demás del cuadro (la base de cálculo, la proporción) lo
 * sigue viendo la revisión.
 *
 * LOS PRECEDENTES, LEÍDOS EN LA BIBLIOTECA EL 14/12/2026
 *
 *   · Pronunciamiento N° 236-2026, 3.7.h: «no ha indicado el plazo y forma
 *     en que se notificará al contratista […] tampoco ha precisado el plazo
 *     en que la entidad contratante evalúa dicho descargo»; quedó en dos
 *     días hábiles para el descargo y cinco para decidir.
 *   · Pronunciamiento N° 420-2026, 3.8: había notificación por correo y
 *     cinco días calendario de descargos, pero no plazo para decidir; quedó
 *     en tres días hábiles.
 */
import type { FuenteCitada } from './fuentes';
import type { PrecedenteFijo } from './precedentes-fijos';
import { plegarConLongitud } from './similares-obras';
import { unirBloques } from './analisis-en-bloques';

export type ParteDelProcedimiento = 'notificacion' | 'descargos' | 'decision';

export interface PenalidadesSinProcedimiento {
  inicio: number;
  fin: number;
  /** El primer supuesto del cuadro, literal. */
  frase: string;
  falta: ParteDelProcedimiento[];
  /** Lo que las bases ponen como procedimiento: «Según informe del responsable…». */
  procedimiento: string;
  /** El mismo cuadro en otro sitio (la proforma del contrato): tramos en el texto. */
  repetido: Array<[number, number]>;
}

/** Cuánto puede ocupar el cuadro con su procedimiento. */
const LARGO_DEL_APARTADO = 12_000;

const CUADRO = /supuestos?\s+de\s+aplicacion\s+de(?:\s+la)?\s+penalidad/;
/** Donde termina el cuadro: «La suma de la aplicación de las penalidades… no debe exceder el 10%». */
const LA_SUMA = /la\s+suma\s+de\s+la\s+aplicacion/;
const CON_MONTO = /\buit\b|\d\s*%/;
const PLAZO = /\b(?:\d{1,2}|un|dos|tres|cuatro|cinco|seis|siete|ocho|diez)\s*(?:\(\s*\w+\s*\)\s*)?(?:dias?|horas?)\b|\(\s*\d{1,2}\s*\)\s*(?:dias?|horas?)\b/;

/** La instrucción de las bases estándar que se quedó en el texto no es un procedimiento. */
const INSTRUCCION = /considera\s+las\s+particularidades\s+de\s+las\s+otras\s+penalidades[^]{0,420}?emite\s+una\s+decision/g;

const CIERRE =
  /\b(?:subcontratacion|formulas?\s+de\s+reajuste|solucion\s+de\s+controversias|clausula\s+(?:decim|vigesim|primera|segunda|tercera|cuarta|quinta|sexta|septima|octava|novena)|resolucion\s+del?\s+contrato|capitulo\s+[ivx]+\b)/;

/** Los apartados de «otras penalidades» con un cuadro de supuestos al que le falta parte del procedimiento. */
export function penalidadesSinProcedimiento(texto: string): PenalidadesSinProcedimiento[] {
  const plano = plegarConLongitud(texto).replace(INSTRUCCION, (m) => ' '.repeat(m.length));
  const salida: PenalidadesSinProcedimiento[] = [];
  let hasta = -1;
  for (const m of plano.matchAll(/otras\s+penalidades/g)) {
    const pos = m.index ?? 0;
    if (pos < hasta) continue;
    // El cuadro tiene que empezar justo detrás del rótulo.
    const cerca = plano.slice(pos, pos + 420).search(CUADRO);
    if (cerca < 0) continue;
    const tramo = plano.slice(pos, pos + LARGO_DEL_APARTADO);
    // Termina donde las bases pasan a otra cosa.
    const cierre = tramo.slice(cerca + 60).search(CIERRE);
    const fin = pos + (cierre < 0 ? tramo.length : cerca + 60 + cierre);
    const cuerpo = plano.slice(pos, fin);
    // Sin un monto o un porcentaje el cuadro está vacío: eso es otra observación.
    if (!CON_MONTO.test(cuerpo.slice(cerca).split(LA_SUMA)[0])) continue;
    hasta = fin;

    const falta: ParteDelProcedimiento[] = [];
    const d = cuerpo.search(/\bdescargos?\b/);
    if (d < 0) falta.push('notificacion', 'descargos', 'decision');
    else {
      const alrededor = cuerpo.slice(Math.max(0, d - 400), d + 300);
      if (!/notific|comunic|correo|carta|traslad/.test(alrededor)) falta.push('notificacion');
      if (!PLAZO.test(alrededor)) falta.push('descargos');
      const despues = cuerpo.slice(d);
      // En la misma oración que el verbo: «…descargos en cinco (05) días.
      // La Entidad evalúa y determina la penalidad» no da plazo para decidir
      // (el caso del Pronunciamiento N° 420-2026).
      const decide = despues.split(/[.;]\s/).some((oracion) => {
        const v = oracion.search(/\b(?:evalua|resuelve|decide|decision|determina|pronuncia|califica|emite)/);
        if (v < 0) return false;
        return PLAZO.test(oracion.slice(v)) || (!/\bdescargos?\b/.test(oracion.slice(0, v)) && PLAZO.test(oracion.slice(0, v)));
      });
      if (!decide) falta.push('decision');
    }
    if (falta.length === 0) continue;

    const literal = texto.slice(pos, fin);
    const primera = literal.slice(cerca).match(/(?:\s|\|)1\s*\|?\s+\S[^]{20,420}?(?=\s2\s*\|?\s+\S|$)/)?.[0];
    salida.push({
      inicio: pos,
      fin,
      frase: (primera ?? literal.slice(0, 300)).replace(/\s+/g, ' ').replace(/^\s*\|?\s*/, '').trim(),
      falta,
      procedimiento:
        literal
          .match(/\b[Ss]eg[úu]n\s+(?:el\s+)?[Ii]nforme[^|.;\n]{0,90}?(?=\s*(?:\||\.|;|\n|$|\s\d{1,2}\s*\||\sLa\s))/)?.[0]
          .replace(/\s+/g, ' ')
          .trim() ?? '',
      repetido: [],
    });
  }
  // El mismo cuadro en la proforma: ahí el rótulo suele quedar lejos (el PDF
  // saca la tabla de su sitio), así que se busca por su cabecera.
  for (const m of salida[0] ? plano.matchAll(new RegExp(CUADRO, 'g')) : []) {
    const a = m.index ?? 0;
    if (a < hasta) continue;
    const cuadro = plano.slice(a, a + 4_000).split(LA_SUMA)[0];
    if (CON_MONTO.test(cuadro) && !/\bdescargos?\b/.test(plano.slice(a, a + 4_000))) salida[0].repetido.push([a, a + cuadro.length]);
  }
  return salida;
}

/** Lo que dijo la revisión sobre lo mismo. Si además habla de otro defecto del cuadro, se queda. */
export const TEMA_DESCARGOS = /descargo|procedimiento\s+de\s+(?:notificaci|aplicaci)/i;
export const ADEMAS_DE_DESCARGOS =
  /base\s+(?:imponible|de\s+c[áa]lculo|econ[óo]mica)|indetermin|proporcional|desproporcion|duplic|subjetiv|penalidad\s+por\s+mora/i;

export const PRECEDENTES_DE_PENALIDADES: PrecedenteFijo[] = [
  {
    tipo: 'pronunciamiento',
    numero: 'Pronunciamiento N° 236-2026/OECE-DSAT',
    criterio:
      'La Entidad no había indicado el plazo y la forma de notificar al contratista ni el plazo para evaluar sus descargos. El OECE dispuso adecuar las bases: quedaron dos días hábiles para el descargo y cinco días hábiles para evaluarlo y decidir.',
  },
  {
    tipo: 'pronunciamiento',
    numero: 'Pronunciamiento N° 420-2026/OECE-DSAT',
    criterio:
      'Las bases preveían la notificación por correo electrónico y cinco días calendario para los descargos, pero no el plazo para decidir. El OECE dispuso precisarlo: la Entidad evalúa los descargos y emite la decisión final en tres días hábiles.',
  },
];

const FALTA: Record<ParteDelProcedimiento, string> = {
  notificacion: 'cómo y en qué plazo se avisa al contratista que habría incurrido en el supuesto',
  descargos: 'cuántos días tiene el contratista para presentar sus descargos',
  decision: 'en cuántos días la Entidad evalúa esos descargos y emite su decisión',
};

const NOMBRE: Record<ParteDelProcedimiento, string> = {
  notificacion: 'la forma de notificar',
  descargos: 'el plazo para los descargos',
  decision: 'el plazo para decidir',
};

export function tituloDePenalidades(f: ParteDelProcedimiento[]): string {
  return f.length === 3
    ? 'Las otras penalidades no tienen procedimiento de notificación, descargos y decisión'
    : `En las otras penalidades falta ${f.map((x) => NOMBRE[x]).join(' y ')}`;
}

export const NORMA_DE_PENALIDADES =
  'Literal i) del numeral 5.1 del artículo 5 de la Ley N° 32069 (principio de transparencia y facilidad de uso); numerales 119.1 y 119.2 del artículo 119 del Reglamento aprobado por Decreto Supremo N° 009-2025-EF (penalidades); numeral 55.3 del artículo 55 del mismo Reglamento (uso obligatorio de las bases estándar); bases estándar aprobadas por el OECE — otras penalidades (plazo y forma de notificación, descargos y decisión)';

export const ESTANDAR_DE_PENALIDADES =
  'La entidad contratante considera las particularidades de las otras penalidades y señala el plazo y forma en que se notifica al contratista el supuesto incurrido para que remita sus descargos, de corresponder. En dicho caso, también se debe precisar el plazo en que la entidad contratante evalúa dicho descargo y emite una decisión.';

export function analisisDePenalidades(p: PenalidadesSinProcedimiento, precedentes: FuenteCitada[], tambienEnLaProforma: boolean): string {
  const tiene = (n: string) => precedentes.some((x) => x.numero.includes(n));
  const resuelto = [
    tiene('236-2026')
      ? '• Pronunciamiento N° 236-2026/OECE-DSAT: faltaban la notificación y el plazo para decidir. Las bases se corrigieron con dos días hábiles para el descargo y cinco días hábiles para evaluarlo y decidir.'
      : '',
    tiene('420-2026')
      ? '• Pronunciamiento N° 420-2026/OECE-DSAT: había notificación por correo y cinco días calendario para los descargos, pero no plazo para decidir. Se fijó en tres días hábiles.'
      : '',
  ].filter(Boolean);
  return unirBloques([
    {
      subtitulo: 'Qué dicen las bases',
      texto:
        'Además de la penalidad por mora, que castiga el atraso, las bases fijan «otras penalidades» para otros incumplimientos. ' +
        (p.procedimiento ? `Sobre cómo se comprueban, dicen: «${p.procedimiento}». ` : '') +
        `No dicen ${p.falta.map((f) => FALTA[f]).join(', ni ')}.` +
        (tambienEnLaProforma ? ' Lo mismo ocurre en la proforma del contrato.' : ''),
    },
    {
      subtitulo: 'Qué dice la norma',
      texto: [
        '• Artículo 119 del Reglamento: el contrato establece la penalidad por mora y las otras penalidades, que se aplican ante el «incumplimiento injustificado» del contratista. Para saber si fue injustificado, primero hay que escucharlo. Las dos, sumadas, no pasan del 10 % del monto vigente del contrato o del ítem.',
        '• Bases estándar, de uso obligatorio según el numeral 55.3 del artículo 55 del Reglamento: la Entidad «señala el plazo y forma en que se notifica al contratista el supuesto incurrido para que remita sus descargos» y precisa «el plazo en que la entidad contratante evalúa dicho descargo y emite una decisión».',
        '• Artículo 5 de la Ley N° 32069, literal i): las actuaciones de la contratación se basan en «reglas y criterios claros y accesibles».',
      ].join('\n'),
    },
    {
      subtitulo: 'Qué debe tener el procedimiento',
      texto: [
        '1. Notificación. La Entidad comunica por escrito qué supuesto se habría producido, qué obligación se incumplió, con qué pruebas (fotografías, informes, anotaciones) y qué penalidad correspondería. Suele fijarse un plazo de dos a cinco días desde que se detecta el hecho.',
        '2. Descargos. El contratista explica y prueba si el hecho no le es imputable o si ya lo corrigió. Se suelen dar de dos a cinco días, contados desde el día siguiente de la notificación.',
        '3. Evaluación y decisión. La Entidad revisa los descargos con el área usuaria y decide por escrito y con razones, también si el contratista no respondió. Suele fijarse un plazo de dos a siete días.',
      ].join('\n'),
    },
    ...(resuelto.length ? [{ subtitulo: 'Qué ha resuelto el OECE', texto: resuelto.join('\n') }] : []),
    {
      subtitulo: 'Qué puede pasar si no se corrige',
      texto:
        'La Entidad podría descontar la penalidad del pago con un informe propio, sin avisar antes ni escuchar al contratista. Eso afecta su derecho de defensa y el debido procedimiento, hace imprevisible cuánto va a cobrar y da lugar a controversias durante la ejecución.',
    },
  ]);
}

export const REDACCION_DEL_PROCEDIMIENTO =
  '«Detectado el supuesto, la Entidad notifica al contratista por [correo electrónico o medio previsto en el contrato], dentro de los [dos (2) a cinco (5)] días hábiles, el hecho, la obligación incumplida, las pruebas y la penalidad que correspondería. El contratista presenta sus descargos en un plazo de [dos (2) a cinco (5)] días hábiles, contados desde el día siguiente de la notificación. Con los descargos o sin ellos, la Entidad los evalúa y notifica su decisión motivada en un plazo de [dos (2) a siete (7)] días hábiles.»';

export function solicitudDePenalidades(f: ParteDelProcedimiento[]): string {
  const pedido = 'Se solicita al comité completar el procedimiento de las otras penalidades, en el requerimiento y en la proforma del contrato, e indicar';
  return [
    ...(f.length === 1
      ? [`${pedido} ${FALTA[f[0]]}.`]
      : [`${pedido} lo siguiente:`, ...f.map((x, i) => `${i + 1}. ${FALTA[x][0].toUpperCase()}${FALTA[x].slice(1)}.`)]),
    `Redacción propuesta: ${REDACCION_DEL_PROCEDIMIENTO}`,
    'El pedido se sustenta en el artículo 119 del Reglamento de la Ley N° 32069 y en las bases estándar, que obligan a señalar estos plazos. Sin ellos, el contratista no sabe cuándo ni cómo puede defenderse.',
  ].join('\n');
}

export const correccionDePenalidades = (): string =>
  `Incorporar debajo del cuadro de otras penalidades, y en la proforma del contrato, el procedimiento completo. Redacción sugerida: ${REDACCION_DEL_PROCEDIMIENTO} Elegir los plazos según la prestación y verificar que el responsable pueda cumplirlos.`;

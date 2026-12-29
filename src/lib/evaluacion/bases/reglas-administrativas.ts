/**
 * Lo administrativo de las bases que el OECE corrigió y nosotros no vimos.
 *
 * POR QUÉ (César, documento 32, 28/12/2026, «BAS-01» a «BAS-06»)
 *
 * Comparó nuestra evaluación de unas bases con el Pronunciamiento
 * N° 729-2026/OECE-DSAT, que se leyó en la biblioteca. Aquí van cuatro de
 * sus seis brechas:
 *   · 01: documentos de seguridad y salud en el trabajo que se piden sin
 *     decir cuándo se presentan;
 *   · 02: prestaciones accesorias sin su garantía ni su monto separado en
 *     el Anexo N° 6;
 *   · 04: el RUC equivocado de una institución arbitral;
 *   · 05: lo que la Entidad debía llenar en los anexos y dejó entre
 *     corchetes.
 * La 03 (la capacitación que puntúa distinta de la que se exige) está en
 * `factores-de-evaluacion.ts`, y la 06 (la confidencialidad con dos plazos),
 * en `obligaciones-y-listas.ts`.
 *
 * «Antes del inicio del servicio» tampoco basta para los documentos de
 * seguridad y salud (César, 29/12/2026: «no se debe dar por válido diferir la
 * exigencia al inicio del servicio»). En ese pronunciamiento las bases decían
 * justo eso, «antes del inicio efectivo del servicio», y el OECE lo cambió a
 * «para el perfeccionamiento del contrato». El SCTR queda fuera: la póliza se
 * contrata con la lista del personal que va a trabajar.
 */
import type { CapituloDeLasBases } from './capitulos';
import type { Incumplimiento } from './reglas-fijas';
import type { PrecedenteFijo } from './precedentes-fijos';
import { literal, renglon } from './renglon';
import { plegarConLongitud } from './similares-obras';

const LEY = 'Ley N° 32069, Ley General de Contrataciones Públicas';
const REGLAMENTO = 'Reglamento de la Ley N° 32069';
const p = (criterio: string): PrecedenteFijo[] => [{ tipo: 'pronunciamiento', numero: 'Pronunciamiento N° 729-2026/OECE-DSAT', criterio }];

interface Peticion {
  texto: string;
  capitulos: CapituloDeLasBases[];
  completo?: boolean;
}

const delRequerimiento = (cs: CapituloDeLasBases[]) => cs.find((c) => c.numero === 3 && /REQUERIMIENTO/i.test(c.titulo));
const delProcedimiento = (cs: CapituloDeLasBases[]) => cs.find((c) => c.numero === 2);

// ───────────── Seguridad y salud: cuándo se presenta ─────────────

const DOCUMENTO_DE_SEGURIDAD =
  /certificados?\s+(?:de\s+aptitud\s+)?medic\w*(?:\s+ocupacional\w*)?|examen(?:es)?\s+medic\w*|registros?\s+de\s+(?:entrega\s+de\s+)?(?:los\s+)?(?:epps?\b|equipos\s+de\s+proteccion|capacitacion\w*|induccion\w*)|(?:constancias?|certificados?|registros?)\s+de\s+(?:capacitacion|induccion)\w*\s+en\s+(?:seguridad|sst)|poliza\s+(?:de\s+)?(?:sctr|seguro\s+complementario)|\bsctr\b|seguro\s+complementario\s+de\s+trabajo/g;
const SE_PIDE = /\b(?:present|entreg|remit|acredit|alcanz|adjunt|contar\s+con|debera)\w*/;
const MOMENTO =
  /\b(?:antes|previ[oa]s?|previamente|inicio|iniciar|ingres\w+|acceso|perfeccion\w*|suscri\w+|firma|plazo|dias?|horas?|durante|mensual\w*|mes|semanal\w*|cuando|una\s+vez|posterior\w*|dentro|vigente\s+durante|al\s+momento|cada|conformidad|valorizacion|pago|entregable|informe|requerimiento\s+de\s+la\s+entidad|cuando\s+lo\s+solicite|permanentemente|en\s+todo\s+momento)\b/;

/** Los que el OECE llevó al perfeccionamiento, y los del sistema de gestión. */
const DEL_SISTEMA =
  /medic|epps?\b|equipos\s+de\s+proteccion|capacitacion|induccion|sistema\s+de\s+gestion|plan\s|programa|politica|reglamento\s+interno|iperc/;
const DOCUMENTO_DEL_SISTEMA =
  /(?:documentos?\s+(?:de|del)\s+)?sistema\s+de\s+gestion\s+de\s+(?:la\s+)?seguridad\s+y\s+salud|\bsgsst\b|(?:plan|programa|politica|reglamento\s+interno)\s+(?:anual\s+)?de\s+(?:gestion\s+de\s+)?(?:la\s+)?seguridad\s+y\s+salud/g;
/** Se difiere al comienzo del trabajo. */
const AL_INICIO = /\b(?:antes|previ[oa]s?|previamente|al|hasta|para)\s+(?:a[l]?\s+|de[l]?\s+|el\s+)?(?:inici\w+|comienzo|comenzar|ingres\w+)\b/;
const PARA_EL_CONTRATO = /perfeccion\w*|suscri\w+|firma\s+del\s+contrato/;
/** Lo que se hace durante la ejecución, no un documento que se entrega una vez. */
const DE_CADA_VEZ = /mensual|semanal|diari|cada\s+(?:mes|vez|semana|dia)|durante\s+(?:la\s+ejecucion|el\s+servicio)/;

/**
 * Los documentos de seguridad y salud que se dejan para el inicio del
 * servicio, o que tienen un momento en el Capítulo II y otro en el III.
 */
function documentosDiferidos({ capitulos }: Peticion): Incumplimiento[] {
  const c3 = delRequerimiento(capitulos);
  if (!c3) return [];
  const plano = plegarConLongitud(c3.bases);
  const c2 = plegarConLongitud(delProcedimiento(capitulos)?.bases ?? '');
  const halladas: Array<{ a: number; b: number; enElDos: boolean }> = [];
  for (const m of [...plano.matchAll(DOCUMENTO_DE_SEGURIDAD), ...plano.matchAll(DOCUMENTO_DEL_SISTEMA)]) {
    if (!DEL_SISTEMA.test(m[0])) continue;
    const i = m.index ?? 0;
    const [a, b] = renglon(c3.bases, i, i + m[0].length);
    const previo = plano.slice(Math.max(0, a - 320), a);
    const dosPuntos = previo.lastIndexOf(':');
    const rotulo = dosPuntos >= 0 && !/[a-z)]\.\s/.test(previo.slice(dosPuntos)) ? previo.slice(Math.max(previo.lastIndexOf('. ', dosPuntos), 0)) : '';
    const cerca = rotulo + plano.slice(a, b);
    if (!SE_PIDE.test(cerca) || !AL_INICIO.test(cerca) || PARA_EL_CONTRATO.test(cerca) || DE_CADA_VEZ.test(cerca)) continue;
    if (halladas.some((h) => a < h.b && h.a < b)) continue;
    halladas.push({ a, b, enElDos: c2.includes(m[0]) });
  }
  if (halladas.length === 0) return [];
  halladas.sort((x, y) => x.a - y.a);
  const dos = halladas.some((h) => h.enElDos);
  return [
    {
      id: 'regla-sst-al-inicio',
      tipo: dos ? 'inconsistencia' : 'por_precisar',
      severidad: 'medio',
      titulo: dos
        ? 'Los documentos de seguridad y salud en el trabajo tienen dos momentos de presentación'
        : 'Los documentos de seguridad y salud en el trabajo se dejan para el inicio del servicio',
      posicion: c3.desde + halladas[0].a,
      enLasBases: halladas.slice(0, 4).map((h) => literal(c3.bases, h.a, h.b)).join(' … '),
      analisis: dos
        ? 'El Capítulo II los pide para perfeccionar el contrato y el requerimiento, antes de empezar el servicio. No se sabe si su falta impide firmar o solo impide comenzar, y las consecuencias son distintas: en un caso se pierde la buena pro y en el otro puede aplicarse una penalidad.'
        : 'El requerimiento los exige antes de empezar y no figuran entre los requisitos para perfeccionar el contrato. Con el contrato ya firmado, la Entidad queda obligada con quien quizá no puede ingresar a trabajar. Si la estrategia de contratación los considera necesarios desde el comienzo, se verifican al firmar.',
      norma: `${LEY}, numeral 46.4 del artículo 46 (el requerimiento se formula de manera clara y objetiva); ${REGLAMENTO}, numeral 88.1 del artículo 88 (documentos para perfeccionar el contrato)`,
      solicitud: dos
        ? 'Se solicita señalar un solo momento para presentar los documentos de seguridad y salud en el trabajo, el perfeccionamiento del contrato, y uniformarlo en los Capítulos II y III.'
        : 'Se solicita que los documentos de seguridad y salud en el trabajo se presenten para el perfeccionamiento del contrato e incorporarlos en el numeral 2.3 del Capítulo II.',
      paraLaEntidad:
        'Llevarlos al numeral 2.3 del Capítulo II y poner el mismo momento en el requerimiento. Si alguno depende del personal que recién se incorporará, decirlo y dejar el sustento en la estrategia de contratación. No se piden en la oferta.',
      otras: halladas.slice(1).map((h) => c3.desde + h.a),
      precedentes: p('Las bases pedían «antes del inicio efectivo del servicio» los registros de capacitación, los de entrega de equipos de protección y el certificado médico. El OECE lo cambió a «para el perfeccionamiento del contrato» y los agregó al numeral 2.3.'),
    },
  ];
}

function documentosSinMomento({ texto, capitulos }: Peticion): Incumplimiento[] {
  const c3 = delRequerimiento(capitulos);
  if (!c3) return [];
  const plano = plegarConLongitud(c3.bases);
  const c2 = plegarConLongitud(delProcedimiento(capitulos)?.bases ?? '');
  const halladas: Array<{ a: number; b: number; nombre: string }> = [];
  for (const m of plano.matchAll(DOCUMENTO_DE_SEGURIDAD)) {
    const i = m.index ?? 0;
    const [a, b] = renglon(c3.bases, i, i + m[0].length);
    // La oración siguiente solo cuenta si sigue hablando de esto («Dichos
    // documentos se presentarán dentro de…»).
    const sigue = plano.slice(b, b + 160);
    // Y la anterior, solo si es el rótulo de la lista («…presentará antes
    // del inicio: certificado…; registro…»): en un PDF aplanado, la oración
    // de al lado habla de otra cosa.
    const previo = plano.slice(Math.max(0, a - 320), a);
    const dosPuntos = previo.lastIndexOf(':');
    const rotulo = dosPuntos >= 0 && !/[a-z)]\.\s/.test(previo.slice(dosPuntos)) ? previo.slice(Math.max(previo.lastIndexOf('. ', dosPuntos), 0)) : '';
    const cerca = rotulo + plano.slice(a, b) + (/^\W*(?:est[eoa]s?|dich[oa]s?|l[oa]s?\s+(?:document|constanci|certificad)\w*|la\s+presentacion|tod[oa]s?|se\s+(?:present|entreg))/.test(sigue) ? sigue : '');
    if (!SE_PIDE.test(rotulo + plano.slice(a, b)) || MOMENTO.test(cerca)) continue;
    if (c2.includes(m[0])) continue; // ya está entre los requisitos del Capítulo II
    if (halladas.some((h) => a < h.b && h.a < b)) continue;
    halladas.push({ a, b, nombre: m[0] });
  }
  if (halladas.length === 0) return [];
  const [x] = halladas;
  return [
    {
      id: 'regla-sst-sin-momento',
      tipo: 'por_precisar',
      severidad: 'medio',
      titulo: 'Se piden documentos de seguridad y salud en el trabajo sin decir cuándo se presentan',
      posicion: c3.desde + x.a,
      enLasBases: halladas.slice(0, 4).map((h) => literal(c3.bases, h.a, h.b)).join(' … '),
      analisis:
        'El requerimiento exige estos documentos, pero no indica en qué momento se entregan, y tampoco figuran entre los requisitos para perfeccionar el contrato. Un postor puede entender que van en la oferta y otro, que se presentan al empezar. Si se reclaman a destiempo, puede discutirse la firma del contrato o una penalidad.',
      norma: `${LEY}, numeral 46.4 del artículo 46 (el requerimiento se formula de manera clara y objetiva); ${REGLAMENTO}, numeral 88.1 del artículo 88 (documentos para perfeccionar el contrato)`,
      solicitud: 'Se solicita precisar que los documentos de seguridad y salud en el trabajo se presentan para el perfeccionamiento del contrato, e incluirlos en el numeral 2.3 del Capítulo II.',
      paraLaEntidad: 'Llevarlos al numeral 2.3 del Capítulo II y poner el mismo momento en el requerimiento. Si alguno depende del personal que recién se incorporará, decirlo y dejar el sustento en la estrategia de contratación. No se piden en la oferta.',
      otras: halladas.slice(1).map((h) => c3.desde + h.a),
      precedentes: p('Los registros de capacitación y de entrega de equipos de protección, y el certificado médico, se llevaron a los requisitos para perfeccionar el contrato, donde no estaban.'),
    },
  ];
}

// ───────────── Prestaciones accesorias ─────────────

const NO_HAY = /^[^.;]{0,90}?\b(?:no\s+(?:aplica|corresponde|se\s+(?:ha\s+)?(?:previsto|contempla|requiere|considera)|hay)|ningun\w*)\b/;
const ACCESORIA = /prestacion(?:es)?\s+accesorias?/g;

/** El Anexo N° 6: del rótulo al siguiente anexo. */
function anexoDelPrecio(texto: string): { inicio: number; texto: string } | null {
  const m = [...texto.matchAll(/ANEXO\s+N[°º.]*\s*0?6\b(?=[\s\S]{0,400}?(?:Es\s+grato|PRECIO\s+DE\s+LA\s+OFERTA|OFERTA\s+ECON))/g)].pop();
  if (!m) return null;
  const inicio = m.index ?? 0;
  const resto = texto.slice(inicio + 20);
  const fin = resto.search(/ANEXO\s+N[°º.]*\s*0?7\b/);
  return { inicio, texto: texto.slice(inicio, fin < 0 ? inicio + 6_000 : inicio + 20 + fin) };
}

function prestacionesAccesorias({ texto, capitulos, completo }: Peticion): Incumplimiento[] {
  const c3 = delRequerimiento(capitulos);
  const c2 = delProcedimiento(capitulos);
  if (!c3 || !completo) return [];
  const plano = plegarConLongitud(c3.bases);
  let hay: [number, number] | null = null;
  let niega: [number, number] | null = null;
  for (const m of plano.matchAll(ACCESORIA)) {
    const i = m.index ?? 0;
    const tras = plano.slice(i + m[0].length, i + m[0].length + 160);
    const antes = plano.slice(Math.max(0, i - 90), i);
    if (NO_HAY.test(tras) || /\bno\s+(?:se\s+)?(?:contempla|considera|incluye|existen|hay|requiere)\b[^.;]{0,60}$/.test(antes)) niega ??= renglon(c3.bases, i, i + m[0].length + 40);
    // La cláusula general de garantías o de penalidades las nombra sin que las haya.
    else if (!/garantia|fiel\s+cumplimiento|en\s+(?:el\s+)?caso|de\s+ser\s+el\s+caso|de\s+corresponder|cuando\s+corresponda|penalidad/.test(antes.slice(-90) + tras.slice(0, 60)) && /[a-z]{4}/.test(tras)) hay ??= renglon(c3.bases, i, i + m[0].length);
  }
  if (hay) {
    const faltan: string[] = [];
    const dos = plegarConLongitud(c2?.bases ?? '');
    const g = dos.search(/fiel\s+cumplimiento\s+(?:por|de|del?\s+las?)\s+(?:las\s+)?prestaciones\s+accesorias/);
    const sinGarantia = !!c2 && (g < 0 || NO_HAY.test(dos.slice(g + 40, g + 200)));
    if (sinGarantia) faltan.push(g < 0 ? 'entre los requisitos para perfeccionar el contrato no está la garantía de fiel cumplimiento por prestaciones accesorias' : 'los requisitos para perfeccionar el contrato dicen que la garantía por prestaciones accesorias no aplica');
    const anexo = anexoDelPrecio(texto);
    const sinDesglose = !!anexo && !/accesoria/i.test(anexo.texto);
    if (sinDesglose) faltan.push('el Anexo N° 6 no separa el monto de la prestación principal del de las accesorias');
    if (faltan.length === 0) return [];
    return [
      {
        id: 'regla-prestaciones-accesorias',
        tipo: 'omision',
        severidad: 'alto',
        titulo: sinGarantia && sinDesglose ? 'Hay prestaciones accesorias, sin su garantía ni su monto separado' : sinGarantia ? 'Hay prestaciones accesorias y no se pide su garantía' : 'Hay prestaciones accesorias y el Anexo N° 6 no separa su monto',
        posicion: c3.desde + hay[0],
        enLasBases: literal(c3.bases, hay[0], Math.min(hay[1], hay[0] + 420)),
        enElEstandar: 'Garantía de fiel cumplimiento por prestaciones accesorias o autorización de retención (Anexo N° 7), de ser el caso. «El postor debe detallar en el precio de su oferta, el monto correspondiente a la prestación principal y las prestaciones accesorias».',
        analisis: `El requerimiento incluye prestaciones accesorias. Falta lo que las acompaña:\n${faltan.map((x) => `• ${x.charAt(0).toUpperCase()}${x.slice(1)}.`).join('\n')}\nSin el monto separado no se puede calcular la garantía, que es el 10 % de lo que valen las accesorias, ni pagarlas ni penalizarlas por separado.`,
        norma: `Bases estándar — requisitos para perfeccionar el contrato y Anexo N° 6; ${REGLAMENTO}, numeral 88.1 del artículo 88`,
        solicitud: `Se solicita ${[sinGarantia ? 'incluir en el numeral 2.3 la garantía de fiel cumplimiento por prestaciones accesorias, o la retención que la reemplaza, salvo que la norma exceptúe esta contratación' : '', sinDesglose ? 'adecuar el Anexo N° 6 para que la oferta detalle el monto de la prestación principal, el de las accesorias y el total' : ''].filter(Boolean).join(', y ')}.`,
        paraLaEntidad: `${[sinGarantia ? 'Añadir al numeral 2.3 la garantía por prestaciones accesorias (10 % de su monto) o indicar la norma que la exceptúa' : '', sinDesglose ? 'añadir al Anexo N° 6 las filas de prestación principal, prestaciones accesorias y total' : ''].filter(Boolean).join('; ').replace(/^./, (c) => c.toUpperCase())}. Revisar que la proforma traiga la cláusula de esas prestaciones.`,
        precedentes: p('La capacitación era una prestación accesoria: se incorporó la garantía por esas prestaciones en el numeral 2.3 y se separaron los montos en el Anexo N° 6.'),
      },
    ];
  }
  if (niega) {
    const m = plano.match(/(?:mantenimiento\s+preventivo[^.;]{0,170}?(?:\d+\s*\)?\s*(?:visitas?|veces|mantenimientos)|semestral|trimestral|cuatrimestral)|(?:capacitacion|entrenamiento)\s+(?:al|del|a\s+los?)\b[^.;]{0,170}?\d+\s*\)?\s*horas)/);
    if (!m) return [];
    const i = m.index ?? 0;
    const [a, b] = renglon(c3.bases, i, i + m[0].length);
    return [
      {
        id: 'regla-prestaciones-accesorias',
        tipo: 'por_precisar',
        severidad: 'medio',
        titulo: 'Se dice que no hay prestaciones accesorias, pero se pide un servicio además de lo principal',
        posicion: c3.desde + a,
        enLasBases: `${literal(c3.bases, niega[0], Math.min(niega[1], niega[0] + 200))} … ${literal(c3.bases, a, Math.min(b, a + 320))}`,
        analisis: 'El requerimiento descarta las prestaciones accesorias y a la vez exige una prestación que suele serlo. Si lo es, necesita su propio monto en la oferta y su propia garantía; si es parte de lo principal, conviene decirlo para que nadie lo cotice aparte.',
        norma: `Bases estándar — requisitos para perfeccionar el contrato y Anexo N° 6; ${LEY}, numeral 46.4 del artículo 46`,
        solicitud: 'Se consulta si esa prestación es accesoria o parte de la principal. Si es accesoria, se solicita incluir su garantía de fiel cumplimiento en el numeral 2.3 y su monto separado en el Anexo N° 6.',
        paraLaEntidad: 'Definir si es accesoria. De serlo, corregir el «no aplica», añadir la garantía al numeral 2.3 y separar los montos en el Anexo N° 6.',
        tipoDeSolicitud: 'consulta',
        precedentes: p('El requerimiento decía «No aplica» en prestaciones accesorias y pedía una capacitación: se la trató como accesoria, con su garantía y su monto separado.'),
      },
    ];
  }
  return [];
}

// ───────────── El RUC de las instituciones arbitrales ─────────────

/**
 * Del Pronunciamiento N° 729-2026, que los tomó del listado del OECE.
 * **Agrega aquí cada una solo cuando su RUC esté comprobado.**
 */
const INSTITUCIONES: Array<{ nombre: string; re: RegExp; ruc: string }> = [
  { nombre: 'Cámara de Comercio de Lima', re: /camara\s+de\s+comercio\s+de\s+lima/g, ruc: '20101266819' },
  { nombre: 'Pontificia Universidad Católica del Perú', re: /pontificia\s+universidad\s+catolica(?:\s+del\s+peru)?/g, ruc: '20155945860' },
  { nombre: 'Colegio de Abogados de Lima', re: /colegio\s+de\s+abogados\s+de\s+lima(?!\s+(?:norte|sur|este))/g, ruc: '20154531921' },
];

/** El último dígito de un RUC se calcula con los otros diez (SUNAT, módulo 11). */
export function rucPosible(ruc: string): boolean {
  if (!/^(?:10|15|17|20)\d{9}$/.test(ruc)) return false;
  const suma = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2].reduce((s, peso, i) => s + peso * Number(ruc[i]), 0);
  return (11 - (suma % 11)) % 10 === Number(ruc[10]);
}

function rucDeLosCentros({ texto }: Peticion): Incumplimiento[] {
  const plano = plegarConLongitud(texto);
  const malos = new Map<string, { inicio: number; frase: string; dicho: string; dice: string }>();
  for (const { nombre, re, ruc } of INSTITUCIONES) {
    for (const m of plano.matchAll(re)) {
      const i = m.index ?? 0;
      const tras = plano.slice(i + m[0].length, i + m[0].length + 170);
      const r = tras.match(/(?<!\d)(\d{11})(?!\d)/);
      // Que entre el nombre y el número no se nombre a otra institución.
      if (!r || r[1] === ruc || /colegio|camara|universidad|instituto|asociacion|corte\s+/.test(tras.slice(0, r.index))) continue;
      const clave = `${nombre}${r[1]}`;
      if (!malos.has(clave))
        malos.set(clave, {
          inicio: i,
          frase: literal(texto, i, i + m[0].length + (r.index ?? 0) + 11),
          dicho: r[1],
          dice: `«${nombre}»: las bases consignan ${r[1]}${rucPosible(r[1]) ? '' : ', que ni siquiera es un RUC posible porque su dígito de control no corresponde'}; el registrado es ${ruc}`,
        });
    }
  }
  if (malos.size === 0) return [];
  const xs = [...malos.values()].sort((a, b) => a.inicio - b.inicio);
  return [
    {
      id: 'regla-ruc-del-centro-de-arbitraje',
      tipo: 'inconsistencia',
      severidad: 'medio',
      titulo: xs.length === 1 ? 'El RUC de una institución arbitral no es el suyo' : `El RUC de ${xs.length} instituciones arbitrales no es el suyo`,
      posicion: xs[0].inicio,
      enLasBases: xs.map((x) => x.frase).join('; '),
      analisis: `El listado de instituciones arbitrales identifica a cada una por su nombre y su RUC:\n${xs.map((x) => `• ${x.dice}.`).join('\n')}\nCon un número que no corresponde, puede discutirse ante qué institución se pactó el arbitraje.`,
      norma: `Bases estándar — listado de instituciones arbitrales del requerimiento; ${LEY}, numeral 46.4 del artículo 46`,
      solicitud: 'Se solicita corregir el RUC de la institución arbitral y verificar los demás datos del listado con el registro oficial.',
      paraLaEntidad: `Corregir: ${xs.map((x) => x.dice.replace(/: las bases.*; el registrado es /, ', RUC ')).join('; ')}. Comprobar también que cada institución siga registrada.`,
      otras: xs.slice(1).map((x) => x.inicio),
      precedentes: p('El RUC del centro de arbitraje de una cámara de comercio no era el registrado: se corrigió con el listado oficial.'),
    },
  ];
}

// ───────────── Lo que la Entidad no llenó en los anexos ─────────────

/** Lo que completa la Entidad. Los datos del postor quedan en blanco, y está bien. */
const DE_LA_ENTIDAD =
  /[[{]\s*(?:LA\s+ENTIDAD(?:\s+CONTRATANTE)?\s+DEBE(?:R[ÁA])?\s+[A-ZÁÉÍÓÚ]+|(?:CONSIGNAR\s+(?:LA\s+)?|INDICAR\s+(?:LA\s+)?)?NOMENCLATURA\s+DEL\s+PROCEDIMIENTO|(?:CONSIGNAR\s+(?:EL\s+)?)?NOMBRE\s+DE\s+LA\s+ENTIDAD(?:\s+CONTRATANTE)?\s*(?=[\]}])|CONSIGNAR\s+(?:LA\s+)?(?:DENOMINACI[ÓO]N\s+DE\s+LA\s+CONVOCATORIA|DENOMINACI[ÓO]N\s+DEL\s+PROCEDIMIENTO|MONEDA\s+DE\s+LA\s+CONVOCATORIA))[^\]}]{0,220}[\]}]?/g;

function anexosPorLlenar({ texto, capitulos }: Peticion): Incumplimiento[] {
  const ultimo = [...capitulos].sort((a, b) => a.desde - b.desde).pop();
  if (!ultimo || ultimo.numero < 4) return [];
  const desde = ultimo.desde + ultimo.bases.length;
  const zona = texto.slice(desde);
  const vistos = [...zona.matchAll(DE_LA_ENTIDAD)];
  if (vistos.length === 0) return [];
  const instrucciones = vistos.filter((v) => /DEBE/.test(v[0].slice(0, 60)));
  const primero = instrucciones[0] ?? vistos[0];
  const distintos = [...new Set(vistos.map((v) => v[0].replace(/\s+/g, ' ')))].sort((a, b) => Number(/DEBE/.test(b)) - Number(/DEBE/.test(a)));
  return [
    {
      id: 'regla-anexos-por-llenar',
      tipo: 'omision',
      severidad: instrucciones.length ? 'medio' : 'bajo',
      titulo: instrucciones.length ? 'Los anexos conservan instrucciones que la Entidad debía completar' : 'Los anexos no traen los datos del procedimiento que completa la Entidad',
      posicion: desde + (primero.index ?? 0),
      enLasBases: distintos.slice(0, 5).join(' · '),
      analisis: instrucciones.length
        ? 'Estos textos del formato le dicen a la Entidad qué consignar. Quedaron sin completar: el postor que use el anexo no sabrá qué información le piden o presentará una declaración sin contenido, que después puede cuestionarse.'
        : 'La nomenclatura, la denominación o la moneda las consigna la Entidad antes de publicar. Si faltan, cada postor las escribe a su manera y se multiplican los errores formales que luego hay que subsanar.',
      norma: 'Bases estándar — anexos, campos entre corchetes que completa la Entidad',
      solicitud: 'Se solicita completar en los anexos los campos que corresponden a la Entidad, y dejar en blanco solo los que llena el postor.',
      paraLaEntidad: 'Completar cada campo indicado en todos los anexos donde se repite, o retirarlo si no aplica.',
      tipoDeSolicitud: instrucciones.length ? 'observacion' : 'consulta',
      ...(instrucciones.length ? { precedentes: p('Un anexo conservaba la instrucción de consignar la información para el descuento: se dispuso completarla.') } : {}),
    },
  ];
}

export function reglasAdministrativas(o: Peticion): Incumplimiento[] {
  return [...documentosSinMomento(o), ...documentosDiferidos(o), ...prestacionesAccesorias({ completo: true, ...o }), ...rucDeLosCentros(o), ...anexosPorLlenar(o)];
}

export const TEMAS_ADMINISTRATIVOS: Array<[RegExp, RegExp]> = [
  [/^regla-sst/, /momento|oportunidad|cu[áa]ndo|seguridad\s+y\s+salud|m[ée]dic/i],
  [/^regla-prestaciones-accesorias/, /accesori/i],
  [/^regla-ruc/, /\bRUC\b|arbitra/i],
  [/^regla-anexos/, /corchete|consignar|sin\s+(?:llenar|completar)|anexo/i],
];

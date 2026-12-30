/**
 * Un documento presentado no siempre acredita lo que dice su título.
 *
 * POR QUÉ (César, documento 32, fase 7, 28/12/2026)
 *
 * En una oferta A-LexIA dio 30 puntos por un plan de calidad que tenía
 * «espacios reservados» donde iban las capturas de pantalla, y 15 por
 * seguridad y salud con imágenes simuladas. César: «no basta con identificar
 * un certificado, un contrato, un plan de calidad o una propuesta
 * tecnológica».
 *
 * Al principio iba al comité con un cero provisional. César lo cerró el
 * 29/12/2026 (pregunta 17): «no conserva el puntaje con una advertencia ni
 * queda en cero de forma provisional (…) corresponde asignar cero (0.00)
 * puntos». Si el sustento del factor está sin terminar o es simulado, son 0
 * puntos y el acta dice por qué, con la frase y la página: el Tribunal anuló
 * una evaluación que puso 0.00 sin explicarlo (Resolución N°
 * 9425-2026-TCP-S1; las cinco que César envió el 30/12/2026 dicen lo mismo y
 * están en `motivacion.ts`). Quien evalúa puede corregirlo, como cualquier
 * puntaje.
 *
 * No cuentan como sin terminar las que pueden ser normales en una propuesta
 * («imagen referencial», «se adjuntará durante la ejecución»), que solo se
 * avisan, ni lo simulado cuando las Bases piden un caso o una simulación.
 *
 * También van aquí el CIP de un profesional que cambia de un documento a
 * otro, y la nota de que un certificado ISO se leyó pero no se consultó en el
 * registro de quien lo emite («no simules consultas ni declares que se
 * verificó la autenticidad cuando ello no ocurrió»). Es puro.
 */
import type { FichaRequisito } from './etapas';

const plano = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');
/** Sin tildes y con el mismo largo, para copiar la frase como está escrita. */
const mismoLargo = (t: string) => Array.from(t, (c) => (c.length > 1 ? c : c.normalize('NFD')[0].toLowerCase())).join('');

const COSA = '(?:capturas?|imagen(?:es)?|fotos?|fotografias?|pantallazos?|evidencias?|archivos?|documentos?|certificados?|anexos?|diagramas?|flujogramas?|registros?|contenido|informacion|texto|seccion)';
/** Lo que no se terminó: falta la evidencia en el propio documento. */
const SIN_TERMINAR = new RegExp(
  [
    `\\b${COSA}(?: de [a-z]+){0,3} (?:pendientes?|por (?:adjuntar|insertar|completar|agregar|incluir|colocar))\\b(?! de (?:pago|cobro))`,
    `\\bpendientes? de (?:adjuntar|insertar|completar|agregar|incluir|incorporar|elaborar|desarrollar)\\b`,
    // «No se acepta insertar la imagen de una firma» viene impreso en los anexos oficiales.
    `(?<!(?:no se acepta|no se permite|no se admite|no) )\\b(?:insertar|pegar|colocar|adjuntar|agregar|incluir) (?:aqui|(?:la |el |una? )?(?:captura|imagen|foto|fotografia|pantallazo|logo) (?:aqui|de))`,
    `\\bespacios? reservados? (?:para|a) `,
    `\\[\\s*(?:completar|insertar|adjuntar|agregar|pegar|colocar)\\b[^\\]]{0,80}\\]`,
    `\\bpor completar\\b`,
  ].join('|'),
);
/** Lo que se presenta como evidencia y dice ser simulado. */
const SIMULADO = new RegExp(`\\b(?:${COSA}|datos?|interfaz|pantallas?|vistas?|reportes?|tableros?|dashboard)(?: [a-z]+){0,3} (?:es |son |fue |fueron )?simulad[oa]s?\\b`);
/**
 * Puede ser normal en una propuesta: se avisa y no cambia nada. También el
 * «[CONSIGNAR CIUDAD Y FECHA]» que quedó del formato: es de forma.
 */
const SENAL = /\b(?:imagen(?:es)?|fotos?|fotografias?|capturas?|graficos?) (?:es |son )?(?:solo |meramente )?referencial(?:es)?\b|\bse (?:adjuntara|presentara|implementara|desarrollara)n? (?:posteriormente|durante la ejecucion|en la ejecucion|al inicio del (?:servicio|contrato))|\b(?:documento|version) (?:preliminar|borrador)\b|\[\s*(?:consignar|indicar)\b[^\]]{0,80}\]/;

interface Hoja {
  n: number;
  texto: string;
}
const hojasDe = (texto: string): Hoja[] =>
  texto
    .split(/(?==== P[áa]gina \d+ ===)/)
    .map((t) => ({ n: Number(/^=== P[áa]gina (\d+)/.exec(t)?.[1]), texto: t.replace(/^=== P[áa]gina \d+ ===/, '') }))
    .filter((h) => Number.isFinite(h.n));

/** Las páginas que cita la ficha: «Página 437», «págs. 437 a 457», «páginas 12, 14 y 15». */
export function paginasCitadas(f: Pick<FichaRequisito, 'evidencia' | 'documentoPresentado'>): number[] {
  const salida = new Set<number>();
  for (const t of [f.documentoPresentado ?? '', ...(f.evidencia ?? []).map((e) => `${e.ubicacion ?? ''}; ${e.documento ?? ''}`)]) {
    for (const m of plano(t).matchAll(/\bpag(?:ina)?s?\b[. ]*(?:n[°º.]* *)?((?:\d{1,4}(?:\s*(?:,|y|a|al|-|–)\s*)?)+)/g)) {
      const partes = [...m[1].matchAll(/(\d{1,4})\s*(a|al|-|–)?/g)];
      partes.forEach((p, i) => {
        const desde = Number(p[1]);
        salida.add(desde);
        const hasta = p[2] && partes[i + 1] ? Number(partes[i + 1][1]) : 0;
        if (hasta > desde && hasta - desde <= 60) for (let n = desde; n <= hasta; n++) salida.add(n);
      });
    }
  }
  return [...salida].sort((a, b) => a - b);
}

/** Las hojas del documento que sustenta el factor: las citadas, las de en medio y las que siguen hasta el próximo anexo o factor. */
function hojasDelSustento(f: FichaRequisito, hojas: Hoja[]): Hoja[] {
  const citadas = paginasCitadas(f);
  if (citadas.length === 0) return [];
  const todas = new Set(citadas);
  citadas.slice(1).forEach((n, i) => {
    if (n - citadas[i] <= 40) for (let k = citadas[i]; k < n; k++) todas.add(k);
  });
  const ultima = citadas[citadas.length - 1];
  for (let n = ultima + 1; n <= ultima + 15; n++) {
    const h = hojas.find((x) => x.n === n);
    if (!h || /^.{0,200}\b(?:anexo n|factor(?:es)? de evaluacion|declaracion jurada|contrato n|certificado de|curriculum)/.test(plano(h.texto))) break;
    todas.add(n);
  }
  return hojas.filter((h) => todas.has(h.n));
}

function fraseEn(h: Hoja, rx: RegExp): string | null {
  const linea = h.texto.replace(/\s+/g, ' ');
  const m = rx.exec(mismoLargo(linea));
  if (!m) return null;
  const desde = Math.max(linea.lastIndexOf('. ', m.index) + 1, m.index - 60, 0);
  return linea.slice(desde, m.index + m[0].length + 50).trim().slice(0, 170);
}
const lasHojas = (l: Array<{ n: number; frase: string }>) => l.slice(0, 3).map((x) => `«${x.frase}» (página ${x.n})`).join('; ') + (l.length > 3 ? `; y ${l.length - 3} más` : '');

/** Las Bases piden justamente un ejercicio: ahí lo simulado es lo pedido. */
const PIDE_SIMULACION = /simula|caso practico|caso hipotetico|prueba de concepto|maqueta|prototipo|demostracion/;
/** En la experiencia y en el precio esas palabras hablan de otra cosa. */
const NO_VA = /experiencia|precio|oferta econ[óo]mica|entrevista|desempe[ñn]o del proveedor/i;

export function evidenciaIncompleta(f: FichaRequisito, textoOferta: string): FichaRequisito {
  if (NO_VA.test(f.requisito) || !((f.puntaje ?? 0) > 0) || f.resultado !== 'cumple') return f;
  const hojas = hojasDelSustento(f, hojasDe(textoOferta));
  const busca = (rx: RegExp) => hojas.flatMap((h) => { const frase = fraseEn(h, rx); return frase ? [{ n: h.n, frase }] : []; });
  const sinTerminar = busca(SIN_TERMINAR);
  const simulado = PIDE_SIMULACION.test(plano(f.reglaBases ?? '')) ? [] : busca(SIMULADO);
  if (sinTerminar.length || simulado.length) {
    const que = [
      sinTerminar.length ? `el documento tiene partes sin terminar: ${lasHojas(sinTerminar)}` : '',
      simulado.length ? `lo que muestra es simulado: ${lasHojas(simulado)}` : '',
    ].filter(Boolean);
    return {
      ...f,
      puntaje: 0,
      resultado: 'no_cumple',
      naturalezaDefecto: 'sustancial',
      subsanable: false,
      verificada: true,
      confianza: 'media',
      evidencia: [...[...sinTerminar, ...simulado].slice(0, 3).map((x) => ({ documento: 'Lo que está sin terminar o es simulado', ubicacion: `Página ${x.n}`, cita: x.frase })), ...(f.evidencia ?? [])],
      hallazgo:
        `${que.join('; además, ').replace(/^./, (c) => c.toUpperCase())}. Lo que da puntaje tiene que estar acreditado al presentar la oferta, y completarlo después sería cambiarla: no se subsana. ` +
        `Puntaje del factor: 0.00${f.puntajeMaximo ? ` de ${f.puntajeMaximo}` : ''}. El motivo y la página constan en el acta, porque un cero sin explicación puede anular la evaluación (Resoluciones N° 9425-2026-TCP-S1 y N° 5423-2026-TCP-S2). ` +
        `Lo demás que se leyó: ${f.hallazgo}`,
    };
  }
  const senal = busca(SENAL);
  if (senal.length === 0) return f;
  return { ...f, hallazgo: `${f.hallazgo} Para tener en cuenta: ${lasHojas(senal)}. No le quita puntaje; conviene ver si las Bases piden en ese punto una evidencia real.` };
}

const DE_ISO = /\bISO\b|\bNTP\b|sistema de gesti[óo]n/i;
/** El certificado se leyó en la oferta; nadie consultó el registro de quien lo emite. */
export function conformidadDocumental(f: FichaRequisito): FichaRequisito {
  if (!((f.puntaje ?? 0) > 0) || NO_VA.test(f.requisito) || !DE_ISO.test(`${f.requisito} ${f.reglaBases} ${f.documentoPresentado}`) || !/certificad/i.test(`${f.documentoPresentado} ${f.hallazgo}`)) return f;
  if (/conformidad (?:es )?documental/i.test(f.hallazgo)) return f;
  return { ...f, hallazgo: `${f.hallazgo.trim()} La conformidad es documental: se leyó el certificado de la oferta y no se consultó el registro del organismo que lo emite.` };
}

const TITULOS = /^(?:ing|arq|abog|lic|econ|cpc|dr|dra|sr|sra|don|dona|del?|las?|los)$/;
/**
 * Los números de CIP que la oferta le pone a una persona: los que siguen a su
 * nombre, sin otro nombre ni otro número de por medio. Dos distintos se avisan.
 */
export function cipDe(textoOferta: string, persona: string): Array<{ cip: string; pagina: number }> {
  const suyas = new Set(plano(persona).split(/[^a-zñ]+/).filter((w) => w.length >= 3 && !TITULOS.test(w)));
  if (suyas.size < 3) return [];
  const salida: Array<{ cip: string; pagina: number }> = [];
  for (const h of hojasDe(textoOferta)) {
    const t = plano(h.texto);
    if (!t.includes('cip')) continue;
    const palabras = [...t.matchAll(/[a-zñ]+/g)];
    for (let i = 0; i < palabras.length; i++) {
      let j = i;
      while (j < palabras.length && suyas.has(palabras[j][0])) j++;
      if (j - i >= Math.min(3, suyas.size)) {
        const fin = palabras[j - 1].index! + palabras[j - 1][0].length;
        const m = t.slice(fin, fin + 90).match(/^[^0-9]{0,50}\bcip\b[^0-9]{0,12}(\d{4,6})\b/);
        if (m && !/\b(?:ing|arq|sr|sra|gerente|supervisor|firma)\b/.test(m[0].slice(0, m[0].indexOf('cip')).replace(/^\W*(?:ing\w*|arq\w*)?/, ''))) salida.push({ cip: m[1].replace(/^0+/, ''), pagina: h.n });
      }
      i = Math.max(i, j - 1);
    }
  }
  return salida.filter((x, i, todos) => todos.findIndex((y) => y.cip === x.cip) === i);
}

/** El CIP que no es el mismo en todos los documentos de una persona: se avisa en su ítem y no cambia el resultado. */
export function conCipDistinto(f: FichaRequisito, textoOferta: string): FichaRequisito {
  const personas = [...new Set((f.items ?? []).map((i) => i.persona?.trim() ?? '').filter(Boolean))];
  const avisos = new Map<string, string>();
  for (const p of personas) {
    const c = cipDe(textoOferta, p);
    if (c.length > 1) avisos.set(p, `El número de CIP de ${p} no es el mismo en toda la oferta: ${c.map((x) => `${x.cip} (página ${x.pagina})`).join(' y ')}. El comité comprueba si es un error de escritura o de lectura, o si son personas distintas.`);
  }
  if (avisos.size === 0) return f;
  return {
    ...f,
    items: f.items!.map((i) => (i.persona && avisos.has(i.persona.trim()) ? { ...i, observaciones: [...i.observaciones, avisos.get(i.persona.trim())!] } : i)),
    hallazgo: `${f.hallazgo.trim().replace(/(?<=[^.;:!?])$/, '.')} ${[...avisos.values()].join(' ')}`.trim(),
  };
}

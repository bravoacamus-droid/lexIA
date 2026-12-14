/**
 * El certificado de vigencia de poder, buscado por código en la oferta.
 *
 * POR QUÉ
 *
 * Prueba con IA del 14/12/2026, LP abreviada de medicamentos: un postor
 * presentó su ficha RUC y no el certificado que piden las Bases. En cuatro
 * de cinco corridas el modelo dio el requisito por cumplido con la ficha y
 * con la partida que el propio postor declaró en el Anexo N° 1, y en la
 * quinta dijo «subsanable». Que el documento esté o no está en el texto: lo
 * dice el código, y siempre igual.
 *
 * LA REGLA (documento 22 de César, «Acreditación de la representación»)
 *
 *   · Supuestos 2 y 5: sin certificado, la entidad consulta primero el poder
 *     en la PIDE, si tiene el servicio; mientras no se sepa, queda
 *     pendiente de verificación. Si no puede consultarlo, es subsanable con
 *     un certificado expedido antes de la presentación de ofertas. La
 *     omisión, por sí sola, no lleva a la no admisión de plano.
 *   · Supuesto 15: la ficha RUC corrobora identidad y cargo, no el alcance
 *     ni la vigencia de las facultades.
 *   · Supuesto 18: en consorcio, el certificado de un integrante no suple el
 *     del otro.
 *
 * También al revés: si la ficha dice que falta y el certificado está, se
 * señala la página (Resolución N° 7189-2026-TCP-S3: el comité lo dio por
 * omitido y obraba en los folios 3 a 5).
 */
import type { FichaRequisito } from './etapas';

export interface Sujeto {
  nombre: string;
  ruc?: string;
}

interface Hoja {
  /** «página 3» o «tomo 2, página 3». */
  etiqueta: string;
  texto: string;
}

const plano = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

function hojasDe(texto: string): Hoja[] {
  const tomos = texto.split(/^=== TOMO \d+[^\n]*/m);
  return tomos.flatMap((tomo, k) =>
    [...tomo.matchAll(/=== P[áa]gina (\d+) ===([\s\S]*?)(?==== P[áa]gina \d+ ===|$)/g)].map((m) => ({
      etiqueta: `${k ? `tomo ${k + 1}, ` : ''}página ${m[1]}`,
      texto: plano(m[2]).replace(/\s+/g, ' '),
    })),
  );
}

const VIGENCIA = /certificado de vigencia|vigencia de(?:l)? poder/;
const REGISTRO = /sunarp|registros publicos|(?:zona|oficina) registral|registro de (?:personas juridicas|sociedades|mandatos)|partida (?:electronica|registral)/;
/** Lo que trae un certificado y no un índice ni una cláusula que lo pide. */
const CERTIFICA = /\basiento|nombramiento|\bconsta\b|certifica:|certifica que|codigo de verificacion/;
/** Copia literal u otra publicidad registral: puede valer, lo aprecia la evaluación. */
const OTRO_REGISTRAL = /copia literal|publicidad (?:registral|n)|abogado certificador|codigo de verificacion/;

const esCertificado = (h: Hoja) => VIGENCIA.test(h.texto) && REGISTRO.test(h.texto) && CERTIFICA.test(h.texto);
const esOtroRegistral = (h: Hoja) =>
  /sunarp|registros publicos|(?:zona|oficina) registral/.test(h.texto) && OTRO_REGISTRAL.test(h.texto) && /facultad|apoderad|gerente|nombra/.test(h.texto);

const SOCIETARIO =
  /\b(?:s\.? ?a\.? ?c|s\.? ?r\.? ?l(?:tda)?|e\.? ?i\.? ?r\.? ?l|s\.? ?a\.? ?a|s\.? ?a)\b\.?|\b(?:sociedad|anonima|cerrada|abierta|comercial|empresa|individual|responsabilidad|limitada|ltda)\b/g;

/** Una persona natural presenta su DNI, no un certificado: aquí no entra. */
export function esPersonaJuridica(s: Sujeto): boolean {
  const ruc = (s.ruc ?? '').replace(/\D/g, '');
  if (ruc.length === 11) return ruc.startsWith('20');
  return /\b(?:s\.? ?a\.? ?c|s\.? ?r\.? ?l(?:tda)?|e\.? ?i\.? ?r\.? ?l|s\.? ?a\.? ?a|s\.? ?a)\b\.?\s*$|sociedad anonima|responsabilidad limitada/.test(plano(s.nombre).trim());
}

const palabrasDe = (s: Sujeto) => [
  ...new Set(plano(s.nombre).replace(SOCIETARIO, ' ').replace(/[^a-z0-9]+/g, ' ').split(' ').filter((w) => w.length >= 3)),
];

/**
 * Por las palabras que solo tiene ese integrante: dos consorciados pueden
 * compartir casi todo el nombre. Basta la mitad, porque el postor se
 * identifica a veces con el nombre largo y el abreviado a la vez, y el
 * certificado trae uno.
 */
function loNombra(h: Hoja, s: Sujeto, otros: Sujeto[]): boolean {
  const ruc = (s.ruc ?? '').replace(/\D/g, '');
  if (ruc.length === 11 && h.texto.includes(ruc)) return true;
  const ajenas = new Set(otros.flatMap(palabrasDe));
  const todas = palabrasDe(s);
  const propias = todas.filter((w) => !ajenas.has(w));
  const buscadas = propias.length ? propias : todas;
  // Sin espacios: la transcripción a veces parte una palabra.
  const junto = h.texto.replace(/[^a-z0-9]/g, '');
  return buscadas.length === 0 || buscadas.filter((w) => junto.includes(w)).length >= buscadas.length / 2;
}

export interface Certificados {
  /** Las páginas con un certificado de vigencia de poder. */
  paginas: string[];
  /** Personas jurídicas de las que no se halló el suyo. */
  sinCertificado: Sujeto[];
  /** Hay otra publicidad registral (copia literal…) y hay que apreciarla. */
  otroRegistral: string[];
  fichaRuc: string[];
  sinLeer: string[];
}

export function certificadosDePoder(textoOferta: string, sujetos: Sujeto[]): Certificados {
  const hojas = hojasDe(textoOferta);
  const certificados = hojas.filter(esCertificado);
  const etiquetas = (x: Hoja[]) => x.map((h) => h.etiqueta);
  return {
    paginas: etiquetas(certificados),
    sinCertificado: sujetos.filter(esPersonaJuridica).filter((s) => !certificados.some((h) => loNombra(h, s, sujetos.filter((x) => x !== s)))),
    otroRegistral: etiquetas(hojas.filter((h) => !esCertificado(h) && esOtroRegistral(h))),
    fichaRuc: etiquetas(hojas.filter((h) => /ficha ruc/.test(h.texto) && /sunat/.test(h.texto))),
    sinLeer: etiquetas(hojas.filter((h) => /no se pudo leer|pagina sin texto legible/.test(h.texto))),
  };
}

export const esFichaDeRepresentacion = (f: Pick<FichaRequisito, 'requisito'>) =>
  /representacion de quien|acredit\w* la representacion|vigencia de poder/.test(plano(f.requisito)) && !/^\W*promesa/.test(plano(f.requisito));

/** «páginas 82 y 83», «páginas 82, 83 y 84»; con tomo, cada una con el suyo. */
function enumerar(etiquetas: string[]): string {
  const cortas = etiquetas.every((e) => e.startsWith('página ')) && etiquetas.length > 1;
  const x = cortas ? etiquetas.map((e) => e.slice(7)) : etiquetas;
  const lista = x.length > 1 ? `${x.slice(0, -1).join(', ')} y ${x[x.length - 1]}` : x[0] ?? '';
  return cortas ? `páginas ${lista}` : lista;
}

/** La partida que el postor declaró: con ella se consulta el poder. */
function partidaDeclarada(textoOferta: string): string | null {
  // Solo del Anexo N° 1: un contrato de la experiencia trae la de otro.
  const anexo = textoOferta.split(/(?==== P[áa]gina \d+ ===)/).find((h) => /declaraci[óo]n\s+jurada\s+de\s+datos\s+del\s+postor/i.test(h) && /\b(?:ficha|partida)\b[^\d]{0,40}\d{6}/i.test(h));
  const m = (anexo ?? '').replace(/\s+/g, ' ').match(/(?:Ficha|Partida(?:\s+(?:Electr[óo]nica|Registral))?)\s*(?:N[°ºo.]*)?\s*(\d{6,9})(?:\s*,?\s*(?:en\s+el\s+)?Asiento\s*(?:N[°ºo.]*)?\s*([A-Z]\s?\d{3,6}))?/i);
  return m ? `partida N° ${m[1]}${m[2] ? `, asiento ${m[2].replace(/\s/g, '')}` : ''}` : null;
}

const DICE_QUE_FALTA = /\bno\s+(?:se\s+)?(?:adjunt|present|incluy|acompañ|obra\b|consta\b|aport)|omiti|omisi[óo]n|\bfalta\s+(?:el|la|de)\b/i;

/** La ficha de la representación, con lo que de verdad hay en la oferta. */
export function revisarRepresentacion(f: FichaRequisito, textoOferta: string, textoBases: string, sujetos: Sujeto[]): FichaRequisito {
  if (!esFichaDeRepresentacion(f)) return f;
  // Solo si las Bases lo piden, y si la oferta vino con sus páginas marcadas.
  if (!/vigencia de(?:l)? poder/.test(plano(`${textoBases} ${f.requisito} ${f.reglaBases}`).replace(/\s+/g, ' ')) || !/=== P[áa]gina \d+ ===/.test(textoOferta)) return f;
  if (!sujetos.some(esPersonaJuridica)) return f;
  const c = certificadosDePoder(textoOferta, sujetos);

  if (c.sinCertificado.length === 0) {
    if (f.resultado === 'cumple' || f.resultado === 'revision_humana' || !DICE_QUE_FALTA.test(f.hallazgo)) return f;
    return {
      ...f,
      resultado: 'revision_humana',
      subsanable: undefined,
      confianza: 'media',
      verificada: true,
      hallazgo: `El certificado de vigencia de poder sí está en la oferta (${enumerar(c.paginas)}): el comité lo revisa antes de observarlo, porque la evaluación lo dio por omitido. Dijo: ${f.hallazgo}`,
    };
  }
  // Una copia literal puede acreditarlo: eso se aprecia, no se cuenta.
  if (c.otroRegistral.length && c.paginas.length === 0) return f;

  const quienes = c.sinCertificado.map((s) => s.nombre.trim()).join(' y ');
  const pide = /interoperabilidad/.test(plano(textoBases));
  const partida = sujetos.length === 1 ? partidaDeclarada(textoOferta) : null;
  const partes = [
    c.paginas.length
      ? `En la oferta hay certificado de vigencia de poder (${enumerar(c.paginas)}), pero ninguno nombra a ${quienes}. En un consorcio, el de un integrante no suple el de otro.`.replace(
          / En un consorcio.*$/,
          (x) => (sujetos.length > 1 ? x : ''),
        )
      : `No se halló en la oferta el certificado de vigencia de poder de ${quienes}, que piden las Bases.`,
    c.fichaRuc.length ? `La ficha RUC (${enumerar(c.fichaRuc)}) identifica al representante, pero no acredita el alcance ni la vigencia de sus facultades.` : '',
    pide
      ? `Antes de pedirlo, el comité consulta el poder en la Plataforma de Interoperabilidad del Estado (PIDE), si la entidad tiene ese servicio${partida ? ` (el postor declara la ${partida})` : ''}: si confirma las facultades a la fecha de presentación de ofertas, el requisito se cumple. Si no puede consultarlo, es subsanable con un certificado expedido antes de esa fecha; uno expedido después no sirve (numeral 78.2 del Reglamento).`
      : 'Es subsanable con un certificado expedido antes de la fecha de presentación de ofertas; uno expedido después no sirve (numeral 78.2 del Reglamento).',
    c.sinLeer.length ? `Hay hojas que no se pudieron leer (${enumerar(c.sinLeer)}): conviene mirarlas en el PDF, por si está ahí.` : '',
  ];
  return {
    ...f,
    // Con la advertencia de la PIDE falta un hecho que la app no conoce: si la
    // entidad puede consultarlo. También si alguna hoja no se leyó.
    resultado: pide || c.sinLeer.length || c.paginas.length ? 'revision_humana' : 'subsanable',
    naturalezaDefecto: 'formal',
    subsanable: pide || c.sinLeer.length || c.paginas.length ? undefined : true,
    confianza: 'alta',
    verificada: true,
    conflicto: undefined,
    documentoPresentado: c.paginas.length ? f.documentoPresentado : `Sin certificado de vigencia de poder${c.fichaRuc.length ? `; ficha RUC (${enumerar(c.fichaRuc)})` : ''}`,
    hallazgo: partes.filter(Boolean).join(' '),
  };
}

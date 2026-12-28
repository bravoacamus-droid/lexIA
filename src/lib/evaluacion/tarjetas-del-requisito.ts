/**
 * Cada requisito de calificación, documento por documento.
 *
 * César, 28/12/2026, para los ocho requisitos: «debe revisar cada uno de los
 * documentos para acreditar», con sus datos, su observación y su «Sustento en
 * la biblioteca», y una cabecera con lo exigido y lo acreditado.
 *
 * Aquí se arma lo que se muestra: en las evaluaciones nuevas, con lo que se
 * leyó de cada documento; en las anteriores, con los ítems y la evidencia que
 * ya estaban guardados, sin volver a evaluar ni a cobrar. Lo que no se sabe no
 * se completa. Es puro: lo usan la pantalla y los anexos del acta.
 */
import { grupoDeCalificacion, type GrupoDeCalificacion } from './calificacion-por-requisito';
import { diasSinTraslape, enTiempo } from './dias';
import { NOMBRE_ESPECIALIDAD, clasificarObra } from './especialidades-de-obra';
import type { CertificadoEvaluado, ContratacionEvaluada, DocumentoEvaluado, EstadoDeLaPieza, Evidencia, FichaRequisito, ItemDeFicha, Resultado } from './etapas';
import { porPersonaOEquipo, sustentoDeLaFicha, type SustentoDeLaFicha } from './items-de-ficha';
import {
  conCriteriosDeCertificados,
  conCriteriosDeContratos,
  esDeObra,
  especialidadDeLaSubespecialidad,
  sustentoDelCertificado,
  sustentoDelContrato,
  sustentoDeOtroDocumento,
  type ObjetoDelSustento,
} from './sustento-del-documento';

type Dato = [etiqueta: string, valor: string];

/** Lo de una persona, un equipo o un local; sin título si el requisito es uno solo. */
export interface GrupoDeTarjetas {
  titulo: string;
  persona?: string;
  resultado?: Resultado;
  exigido?: string;
  acreditado?: string;
  /** Lo que se concluyó del conjunto, no de un documento. */
  observaciones: string[];
  cabecera: Dato[];
  certificados: CertificadoEvaluado[];
  documentos: DocumentoEvaluado[];
  /** Hojas citadas que no son de un documento evaluado. */
  otras: Evidencia[];
}

export interface TarjetasDelRequisito {
  grupo: GrupoDeCalificacion;
  /** La cabecera: exigido, acreditado, cuántos documentos y cuántos observados. */
  resumen: Dato[];
  sustento: SustentoDeLaFicha;
  contratos: ContratacionEvaluada[];
  grupos: GrupoDeTarjetas[];
}

export interface DatosDelPostor {
  nombre: string;
  esConsorcio: boolean;
}

const RESULTADO: Record<Resultado, string> = { cumple: 'Cumple', no_cumple: 'No cumple', subsanable: 'Observado', revision_humana: 'Por decidir' };
const SIN_PORCENTAJE = /se ejecutó en un consorcio y no se adjunta la promesa/i;

export const participacionSinAcreditar = (c: ContratacionEvaluada) => c.observaciones.some((o) => SIN_PORCENTAJE.test(o));

/** «60 % – Nombre», «100 % – Nombre» o que no se acredita. */
export function participacionDe(c: ContratacionEvaluada): string {
  if (participacionSinAcreditar(c)) return 'No acreditada con la promesa o el contrato de consorcio';
  return `${c.participacion.toLocaleString('es-PE')} %${c.participacionDe ? ` – ${c.participacionDe}` : ''}`;
}

/** La especialidad de una obra por su nombre; nada si el nombre no alcanza para saberlo. */
function deLaObra(texto: string): { especialidad: string; subespecialidad: string } | undefined {
  const clases = clasificarObra(texto);
  if (!clases.length) return undefined;
  const unicos = (xs: string[]) => [...new Set(xs)].join(' / ');
  return { especialidad: unicos(clases.map((c) => NOMBRE_ESPECIALIDAD[c.especialidad])), subespecialidad: unicos(clases.map((c) => c.subespecialidad)) };
}

function contratosDe(f: FichaRequisito, lista: ContratacionEvaluada[], postor: DatosDelPostor, objeto: ObjetoDelSustento): ContratacionEvaluada[] {
  return conCriteriosDeContratos(f.sustentoPorDocumento ? [] : f.jurisprudencia, lista).map((c) => {
    const clasificacion = !esDeObra(objeto)
      ? undefined
      : (c.clasificacion ?? (c.especialidad ? { especialidad: especialidadDeLaSubespecialidad(c.especialidad), subespecialidad: c.especialidad } : deLaObra(c.objeto)));
    // En un consorcio no se sabe cuál integrante la aporta si no quedó dicho.
    const de = c.participacionDe ?? (postor.esConsorcio ? undefined : postor.nombre);
    const x: ContratacionEvaluada = { ...c, ...(clasificacion ? { clasificacion } : {}), ...(de && !participacionSinAcreditar(c) ? { participacionDe: de } : {}) };
    return { ...x, sustento: sustentoDelContrato(x, objeto) };
  });
}

function certificadosDe(f: FichaRequisito, lista: CertificadoEvaluado[], objeto: ObjetoDelSustento): CertificadoEvaluado[] {
  return conCriteriosDeCertificados(f.sustentoPorDocumento ? [] : f.jurisprudencia, lista).map((c) => {
    const clase = esDeObra(objeto) && !c.subespecialidad ? deLaObra(c.obra) : undefined;
    const x: CertificadoEvaluado = { ...c, ...(clase ?? {}), ...(c.dias === undefined && c.estado === 'no_computa' ? { dias: 0 } : {}) };
    return { ...x, sustento: sustentoDelCertificado(x, objeto) };
  });
}

/** Los días del período tal como constan, del primero al último. */
export const diasDelPeriodo = (c: Pick<CertificadoEvaluado, 'desde' | 'hasta'>) => diasSinTraslape([c]);

const DEL_RESULTADO: Partial<Record<Resultado, EstadoDeLaPieza>> = { cumple: 'computa', no_cumple: 'no_computa', revision_humana: 'por_verificar', subsanable: 'por_verificar' };

/** Una hoja citada en una evaluación anterior, como tarjeta. Solo se sabe su resultado si es la única o si todo cumple. */
function deLaEvidencia(lista: Evidencia[], de: { resultado?: Resultado; titulo?: string; persona?: string; observaciones: string[] }): DocumentoEvaluado[] {
  const sola = lista.length === 1;
  return lista.map((e, i) => ({
    n: String(i + 1),
    documento: e.documento || 'Documento de la oferta',
    folio: e.ubicacion ?? '',
    ...(de.persona ? { de: de.persona } : {}),
    datos: e.cita ? [['Lo que dice', `«${e.cita}»`] as Dato] : [],
    ...(de.resultado && (sola || de.resultado === 'cumple') ? { estado: DEL_RESULTADO[de.resultado] } : {}),
    observacion: sola ? de.observaciones.join(' ') : '',
  }));
}

const hoja = (t = '') => t.match(/\d+/)?.[0]?.replace(/^0+/, '') ?? '';

type Item = Omit<ItemDeFicha, 'resultado'> & { resultado?: Resultado };

const horasDe = (n: number) => `${n.toLocaleString('es-PE')} ${n === 1 ? 'hora' : 'horas'}`;

/** Las horas que piden las Bases, si es una sola cantidad. */
export function horasExigidas(regla: string): number | null {
  const ns = new Set([...regla.matchAll(/(\d{1,4})\s*\)?\s*horas/gi)].map((m) => Number(m[1])));
  return ns.size === 1 ? [...ns][0] : null;
}

const aceptadas = (ds: DocumentoEvaluado[]) => ds.filter((d) => d.estado === 'computa');
/** Las horas de lo aceptado; null si a alguno no se le leyeron. */
export function horasAcreditadas(ds: DocumentoEvaluado[]): number | null {
  const buenos = aceptadas(ds);
  return buenos.length && buenos.every((d) => d.horas) ? buenos.reduce((t, d) => t + d.horas!, 0) : null;
}

/** Lo de cada persona según sus certificados, para su cabecera. */
function cabeceraDeLaPersona(x: Item): Dato[] {
  const m = x.meses;
  return [
    ...(m ? [['Experiencia exigida', enTiempo(m.exigidos)] as Dato] : []),
    ...(m ? [['Experiencia total computable', `${enTiempo(m.acreditados)}${m.dias ? ` (${m.dias.toLocaleString('es-PE')} días)` : ''}`] as Dato] : []),
    ...(x.exigencia?.computaDesde ? [['Se computa desde', x.exigencia.computaDesde] as Dato] : []),
    ...(x.exigencia?.cargosValidos ? [['Cargos válidos', x.exigencia.cargosValidos] as Dato] : []),
    ...(x.exigencia?.actividadesValidas ? [['Materias o actividades válidas', x.exigencia.actividadesValidas] as Dato] : []),
  ];
}

/** Lo que se muestra de una ficha de calificación. */
export function tarjetasDelRequisito(f: FichaRequisito, postor: DatosDelPostor, objeto: ObjetoDelSustento): TarjetasDelRequisito {
  const grupo = grupoDeCalificacion(f.requisito);
  const sustento = sustentoDeLaFicha(f);
  const contratos = contratosDe(f, sustento.contrataciones ?? [], postor, objeto);
  const vacio = { grupo, sustento, contratos, resumen: [] as Dato[], grupos: [] as GrupoDeTarjetas[] };
  if (contratos.length) return vacio;

  const conSustento = (ds: DocumentoEvaluado[]) => ds.map((d, i) => ({ ...d, n: String(i + 1), sustento: sustentoDeOtroDocumento(grupo, d, objeto) }));
  const { items, comunes } = porPersonaOEquipo(f);
  const evaluados = f.documentosEvaluados ?? [];
  let grupos: GrupoDeTarjetas[];

  if (items.length) {
    grupos = items.map((x): GrupoDeTarjetas => {
      const certificados = certificadosDe(f, x.certificados ?? [], objeto);
      const suyos = evaluados.filter((d) => d.de === x.item || (!!x.persona && d.de === x.persona));
      const yaEsta = new Set([...certificados.map((c) => hoja(c.folio)), ...suyos.map((d) => hoja(d.folio))].filter(Boolean));
      const resto = x.documentos.filter((e) => !yaEsta.has(hoja(e.ubicacion)));
      const documentos = suyos.length ? suyos : certificados.length ? [] : deLaEvidencia(x.documentos, { resultado: x.resultado, persona: x.persona, observaciones: x.observaciones });
      // Con un solo documento, lo observado ya está en su tarjeta.
      const enSuTarjeta = !suyos.length && documentos.length === 1;
      const yaDicho = new Set(suyos.length === 1 ? [suyos[0].observacion.trim()] : []);
      const deTodos = yaDicho.has(x.observaciones.join(' ').trim()) ? [] : x.observaciones;
      return {
        titulo: x.item,
        persona: x.persona,
        resultado: x.resultado,
        exigido: x.exigido,
        acreditado: x.acreditado,
        observaciones: enSuTarjeta ? [] : deTodos,
        cabecera: cabeceraDeLaPersona(x),
        certificados,
        documentos: conSustento(documentos),
        otras: suyos.length || certificados.length ? resto : [],
      };
    });
    if (comunes.length) grupos.push({ titulo: 'Documentos que tratan de varios', observaciones: [], cabecera: [], certificados: [], documentos: [], otras: comunes });
  } else {
    // Formación y capacitación, por persona; lo demás, en una sola lista.
    const porPersona = (grupo === 'formacion_academica' || grupo === 'capacitacion_personal_clave') && evaluados.some((d) => d.de);
    const nombres = porPersona ? [...new Set(evaluados.map((d) => d.de ?? ''))] : [''];
    const documentos = evaluados.length ? evaluados : deLaEvidencia(f.evidencia, { resultado: f.resultado, observaciones: [] });
    const hojas = new Set(evaluados.map((d) => hoja(d.folio)));
    grupos = nombres.map((n) => {
      const suyos = porPersona ? documentos.filter((d) => (d.de ?? '') === n) : documentos;
      const horas = grupo === 'capacitacion_personal_clave' ? horasAcreditadas(suyos) : null;
      return {
        titulo: porPersona ? n || 'Sin persona identificada' : '',
        observaciones: [],
        cabecera: [
          ...(porPersona && suyos[0]?.cargo ? [['Cargo propuesto', suyos[0].cargo] as Dato] : []),
          ...(horas ? [['Horas acreditadas', horasDe(horas)] as Dato] : []),
        ],
        certificados: [],
        documentos: conSustento(suyos),
        otras: [],
      };
    });
    const otras = evaluados.length ? f.evidencia.filter((e) => !hojas.has(hoja(e.ubicacion))) : [];
    if (otras.length) grupos[grupos.length - 1].otras = otras;
  }

  const estados = grupos.flatMap((g) => [...g.certificados.map((c) => c.estado as EstadoDeLaPieza | undefined), ...g.documentos.map((d) => d.estado)]);
  const n = (e: EstadoDeLaPieza) => estados.filter((x) => x === e).length;
  const conResultado = estados.length > 0 && estados.every(Boolean);
  const personas = grupos.filter((g) => g.certificados.length || g.documentos.length).length;
  const exigidas = grupo === 'capacitacion_personal_clave' ? horasExigidas(f.reglaBases) : null;
  const DE: Partial<Record<GrupoDeCalificacion, [string]>> = { formacion_academica: ['Personas evaluadas'], experiencia_personal_clave: ['Personas evaluadas'], capacitacion_personal_clave: ['Personas evaluadas'], equipamiento: ['Equipos evaluados'], infraestructura: ['Locales evaluados'] };
  const deQue = DE[grupo]?.[0];
  const resumen: Dato[] = [
    ...(exigidas ? [['Horas exigidas', horasDe(exigidas)] as Dato] : []),
    ...(deQue && personas && (items.length || grupos.some((g) => g.titulo)) ? [[deQue, String(personas)] as Dato] : []),
    ...(estados.length ? [['Documentos evaluados', String(estados.length)] as Dato] : []),
    ...(conResultado ? ([['Aceptados', String(n('computa'))], ['Observados', String(n('por_verificar') + n('no_computa'))]] as Dato[]) : []),
    ['Resultado', RESULTADO[f.resultado]],
  ];
  return { ...vacio, grupos, resumen };
}

/** Los criterios generales solo se muestran si ningún documento lleva el suyo. */
export const sinSustentoPropio = (t: TarjetasDelRequisito) => !t.contratos.length && !t.grupos.some((g) => [...g.certificados, ...g.documentos].some((d) => d.sustento?.length));

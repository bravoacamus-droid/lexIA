/**
 * El diagnóstico de cada registro y del pliego (prototipo de César,
 * 21/12/2026): qué le falta para darlo por revisado.
 *
 * Su prototipo exige «fuente identificable, cita relevante, aplicación al
 * caso, finalidad pública y principios», y no deja marcar «revisado» mientras
 * falte algo. Aquí lo que falta se separa de lo que conviene: sin decisión o
 * sin fuente no hay respuesta; que no nombre la finalidad pública se señala,
 * pero lo decide quien firma. Por código.
 */
import {
  faltasDeAbsolucion,
  faltasDeFormulacion,
  textoDelEscrito,
  tramoTieneTexto,
  TRAMOS_DE_CONSULTA,
  TRAMOS_DE_OBSERVACION,
  type Absolucion,
  type Formulacion,
} from './tipos';
import { faltasParaSeace, faltasParaSeaceDeLaAbsolucion } from './seace';

export type EntradaDelPliego = Formulacion & { absolucion: Absolucion | null };

export interface Diagnostico {
  /** Sin esto no se puede dar por revisado. */
  faltan: string[];
  /** Lo que mejora el escrito y no lo detiene. */
  conviene: string[];
}

const FUENTE = /\bart[íi]culos?\b|\bart\.|\bley\b|\breglamento\b|\bdecreto\b|\bdirectiva\b|\bopini[óo]n\b|\bresoluci[óo]n\b|\bacuerdo de sala\b|\bpronunciamiento\b|\bdictamen\b|\bbases est[áa]ndar\b|\bnorma t[ée]cnica\b|\bNTP\b|\binforme\b|\bnumeral\b/i;
const PRINCIPIO = /\bprincipios?\b|libertad de concurrencia|igualdad de trato|competencia|transparencia|valor por dinero|eficacia y eficiencia|razonabilidad|proporcionalidad|integridad/i;
const FINALIDAD = /finalidad p[úu]blica|inter[ée]s p[úu]blico|necesidad p[úu]blica|fin p[úu]blico/i;
/** Lo que A-LexIA o una plantilla dejó por completar. */
const MARCADOR = /\[(?:precisar|transcribir|identificar|indicar|explicar|consignar|completar)[^\]]{0,200}\]/i;

const sinRepetir = (l: string[]) => [...new Set(l)];

export function diagnosticar(e: EntradaDelPliego, esAbsolucion: boolean): Diagnostico {
  const faltan: string[] = [];
  const conviene: string[] = [];
  const marcador = (t: string) => {
    const m = MARCADOR.exec(t)?.[0];
    if (m) faltan.push(`completar «${m.length > 80 ? `${m.slice(0, 78)}…` : m}»`);
  };
  const fundamentacion = (texto: string) => {
    if (!FINALIDAD.test(texto)) conviene.push('relacionar la respuesta con la finalidad pública de la contratación');
    if (!PRINCIPIO.test(texto)) conviene.push('indicar el principio que la sustenta');
  };

  if (!esAbsolucion) {
    if (!e.cuerpo.some(tramoTieneTexto)) return { faltan: ['el escrito'], conviene: [] };
    faltan.push(...faltasDeFormulacion(e), ...faltasParaSeace(e));
    const texto = textoDelEscrito(e.cuerpo);
    // Los corchetes de las bases transcritas son suyos, no algo por completar.
    marcador(textoDelEscrito(e.cuerpo.filter((t) => !/^qué dicen? /i.test(t.rotulo ?? ''))));
    if (e.tipo === 'consulta' && !e.cuerpo.some((t) => t.rotulo === TRAMOS_DE_CONSULTA[1] && tramoTieneTexto(t))) conviene.push('transcribir lo que dicen las bases');
    if (e.tipo === 'observacion' && !e.cuerpo.some((t) => t.rotulo === TRAMOS_DE_OBSERVACION[4] && tramoTieneTexto(t))) conviene.push('explicar qué puede pasar si queda así');
    if (e.tipo === 'observacion') fundamentacion(`${texto}\n${e.normaVulnerada}`);
    return { faltan: sinRepetir(faltan), conviene };
  }

  if (!e.cuerpo.some(tramoTieneTexto)) faltan.push('el texto que presentó el participante');
  const u = e.ubicacion;
  if (![u.numeral, u.literal, u.pagina, u.capitulo ?? ''].some((x) => x.trim())) conviene.push('indicar el numeral o la página de las bases');
  if (!e.participante.trim()) conviene.push('indicar el participante');
  const a = e.absolucion;
  if (!a) return { faltan: [...faltan, 'la decisión', 'el análisis y la respuesta motivada'], conviene };
  const respuesta = `${textoDelEscrito(a.fundamentos)}\n${a.conclusion}`;
  faltan.push(...faltasDeAbsolucion(a), ...faltasParaSeaceDeLaAbsolucion(a));
  if (a.fundamentos.some(tramoTieneTexto) && !FUENTE.test(respuesta)) faltan.push('una fuente identificable: norma, opinión, resolución o las propias bases');
  // Una pregunta a la entidad sin responder ya dice qué falta precisar.
  if (!(a.precisiones ?? []).some((p) => !p.respuesta.trim())) marcador(`${respuesta}\n${a.precisionEnBases}`);
  if (a.fundamentos.some(tramoTieneTexto)) fundamentacion(respuesta);
  return { faltan: sinRepetir(faltan), conviene };
}

/** Lo que falta, dicho como tarea: no todo «falta», algo se corrige o se comprueba. */
export function comoTarea(falta: string): string {
  if (/^completar /.test(falta)) return `C${falta.slice(1)}`;
  if (/^la cita /.test(falta)) return `Comprobar ${falta}`;
  if (/ dice .* y la conclusi[óo]n /.test(falta)) return `Corregir: ${falta}`;
  if (/ caracteres, el SEACE admite /.test(falta)) return `Acortar ${falta}`;
  if (/no se acoge, as[íi] que/.test(falta)) return `Quitar ${falta}`;
  return `${/^(?:los|las) /.test(falta) ? 'Faltan' : 'Falta'} ${falta}`;
}

export type EstadoDelRegistro = 'pendiente' | 'por_validar' | 'revisado';

export const TEXTO_ESTADO: Record<EstadoDelRegistro, string> = {
  pendiente: 'Pendiente',
  por_validar: 'Por validar',
  revisado: 'Revisado',
};

/** Pendiente: le falta algo. Por validar: completo, sin el visto de la persona. */
export function estadoDelRegistro(e: EntradaDelPliego, esAbsolucion: boolean): EstadoDelRegistro {
  if (diagnosticar(e, esAbsolucion).faltan.length) return 'pendiente';
  return e.revisadaEn ? 'revisado' : 'por_validar';
}

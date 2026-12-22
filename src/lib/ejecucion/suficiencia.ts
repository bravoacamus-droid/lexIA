/**
 * Qué hay y qué falta, y cuánto pesa lo que falta (secciones 2, 11 y 12).
 *
 * La suficiencia se calcula sobre los requisitos que aplican al caso, no
 * sobre cuántos archivos se subieron: veinte documentos irrelevantes no
 * suben la cifra; cinco decisivos la llevan arriba. Cada requisito pesa
 * según su nivel y según esté acreditado, solo declarado o ausente, y un
 * requisito indispensable que falta pone techo a la cifra: sin él no
 * hay análisis confiable, por muchos complementarios que haya.
 */
import type { Contexto, ReglaRequisito } from './matriz';
import { nivelDe } from './matriz';
import type { Perfil } from './catalogo';
import type {
  AnalisisDeActuacion,
  DocumentoDelExpediente,
  Ficha,
  NivelDeSalida,
  RequisitoEvaluado,
  SemaforoInformacion,
  SemaforoProcedencia,
} from './tipos';

const PESO = { 1: 3, 2: 2, 3: 1 } as const;
const VALOR = { acreditado: 1, declarado: 0.35, falta: 0, no_aplica: 0 } as const;

export interface EvaluacionDeHecho {
  estado: 'acreditado' | 'declarado' | 'falta';
  documento?: string;
  declaracion?: string;
}

export function evaluarRequisitos(
  reglas: ReglaRequisito[],
  c: Contexto,
  documentos: DocumentoDelExpediente[],
  ficha: Ficha,
  porHecho: Record<string, EvaluacionDeHecho>,
): RequisitoEvaluado[] {
  const cargados = documentos.filter((d) => d.origen === 'cargado' && d.lectura === 'leido');
  // La versión vigente: las sustituidas quedan solo para volver a bajarlas.
  // Una simulación o un análisis preventivo no antecede a nada.
  const borradores = documentos.filter(
    (d) => d.origen === 'lexia' && !d.generacion?.sustituida && (d.generacion?.finalidad ?? 'proyecto') === 'proyecto',
  );
  return reglas.map((r) => {
    const base: RequisitoEvaluado = {
      id: r.id,
      texto: r.texto,
      nivel: nivelDe(r, c),
      estado: 'falta',
      porQue: r.porQue,
      base: c.regimen === 'ley_30225' ? undefined : r.base,
    };
    if (r.acreditaCon.length) {
      const doc = cargados.find(
        (d) => (d.clase && r.acreditaCon.includes(d.clase)) || (d.datos.contiene ?? []).some((x) => r.acreditaCon.includes(x)),
      );
      if (doc) return { ...base, estado: 'acreditado', documento: doc.nombre };
      const borrador = borradores.find((d) => d.clase && r.acreditaCon.includes(d.clase));
      if (borrador) {
        // «¿Puede usar su propio borrador anterior como antecedente (marcado
        // «borrador») y pedir la versión firmada solo para dejarlo listo para
        // firma? Sí» (César, doc 30, respuesta 3, 22/12/2026).
        base.estado = 'declarado';
        base.borrador = true;
        base.documento = borrador.nombre;
        base.declaracion = `Se usa el borrador de A-LexIA «${borrador.nombre}» como antecedente de trabajo: para dejar este documento listo para firma, adjunta la versión oficialmente emitida, con número, fecha, firmante y fecha de presentación.`;
      }
    }
    if (r.bastanLosDatos?.length) {
      const datos = r.bastanLosDatos.map((k) => ficha[k]);
      if (datos.every(Boolean)) {
        const todosLeidos = datos.every((d) => !d!.delUsuario);
        const fuentes = [...new Set(datos.map((d) => d!.documento).filter(Boolean))];
        return {
          ...base,
          estado: todosLeidos ? 'acreditado' : 'declarado',
          documento: todosLeidos ? `Datos identificados en ${fuentes.join(', ')}` : undefined,
          declaracion: todosLeidos ? undefined : 'Datos declarados o corregidos por el usuario.',
        };
      }
    }
    if (r.porHecho) {
      const h = porHecho[r.id];
      if (h) return { ...base, estado: h.estado, documento: h.documento, declaracion: h.declaracion ?? base.declaracion };
    }
    return base;
  });
}

export interface Suficiencia {
  porcentaje: number;
  semaforo: SemaforoInformacion;
  niveles: NivelDeSalida[];
  mensaje: string;
  faltantes: Array<{ texto: string; nivel: 1 | 2 | 3; porQue: string }>;
}

/**
 * ¿El perfil puede concluir que lo pedido no procede? El contratista no:
 * es quien lo pide.
 */
const puedeDeclararImprocedente = (perfil?: Perfil) => perfil !== 'contratista';

/**
 * César, doc 30, respuesta 17 (22/12/2026). El porcentaje mide la
 * documentación, no la procedencia:
 *  - 100 % completo y con sustento → documento concluido;
 *  - 100 % completo e improcedencia acreditada → documento de improcedencia;
 *  - condicionado, o falta un documento → borrador condicionado.
 * Antes, lo que no procedía nunca pasaba de borrador, y un caso con la
 * procedencia pendiente sí podía salir concluido.
 */
export function calcularSuficiencia(reqs: RequisitoEvaluado[], procedencia: SemaforoProcedencia, perfil?: Perfil): Suficiencia {
  const aplican = reqs.filter((r) => r.estado !== 'no_aplica');
  // Lo complementario «puede mejorar el documento, pero no debe bloquear»
  // (sección 2): no entra en la cifra, solo en el semáforo de información.
  // Si todo lo aplicable es complementario, entonces sí cuenta.
  const cuentan = aplican.some((r) => r.nivel < 3) ? aplican.filter((r) => r.nivel < 3) : aplican;
  const total = cuentan.reduce((s, r) => s + PESO[r.nivel], 0);
  const logrado = cuentan.reduce((s, r) => s + PESO[r.nivel] * VALOR[r.estado], 0);
  let pct = total ? Math.round((logrado / total) * 100) : 0;

  const falta = (n: 1 | 2 | 3) => aplican.some((r) => r.nivel === n && r.estado === 'falta');
  const declarado = (n: 1 | 2 | 3) => aplican.some((r) => r.nivel === n && r.estado === 'declarado');

  // Un borrador de A-LexIA deja seguir, pero no concluir: falta la versión firmada.
  const enBorrador = aplican.some((r) => r.borrador && r.nivel < 3);

  if (falta(1)) pct = Math.min(pct, 39);
  else if (declarado(1)) pct = Math.min(pct, 69);
  else if (falta(2) || enBorrador) pct = Math.min(pct, 89);

  const semaforo: SemaforoInformacion = falta(1)
    ? 'rojo'
    : falta(2) || declarado(1)
      ? 'naranja'
      : falta(3) || declarado(2)
        ? 'amarillo'
        : 'verde';

  const niveles: NivelDeSalida[] = ['diagnostico'];
  if (pct >= 40) niveles.push('borrador_condicionado');
  const improcedente = procedencia === 'rojo' || procedencia === 'negro';
  if (pct >= 90 && (procedencia === 'verde' || (improcedente && puedeDeclararImprocedente(perfil)))) niveles.push('revision_final');

  const faltantes = aplican
    .filter((r) => r.estado !== 'acreditado')
    .sort((a, b) => a.nivel - b.nivel)
    .map((r) => ({
      texto: r.borrador ? `${r.texto} (hay un borrador de A-LexIA; falta la versión firmada)` : r.estado === 'declarado' ? `${r.texto} (declarado, no acreditado)` : r.texto,
      nivel: r.nivel,
      porQue: r.porQue,
    }));

  const pendientes = faltantes.filter((f) => f.nivel < 3).map((f) => f.texto.charAt(0).toLowerCase() + f.texto.slice(1));
  let mensaje: string;
  if (pct < 40) {
    mensaje = `Con la documentación actual el expediente es insuficiente para un análisis confiable: falta información indispensable. Aun así, puedo darte un diagnóstico preliminar que deje visibles sus limitaciones. Lo indispensable es: ${lista(faltantes.filter((f) => f.nivel === 1).map((f) => f.texto.charAt(0).toLowerCase() + f.texto.slice(1)))}.`;
  } else if (pct < 70) {
    mensaje = `Con la documentación actual puedo realizar un diagnóstico preliminar. Para emitir una conclusión definitiva, falta únicamente acreditar: ${lista(pendientes)}.`;
  } else if (pct < 90) {
    mensaje = `El expediente permite un análisis técnico o administrativo. Puedes generar un borrador condicionado, pero no se recomienda usarlo como sustento definitivo hasta incorporar: ${lista(pendientes)}.`;
  } else if (improcedente) {
    mensaje = niveles.includes('revision_final')
      ? 'La documentación está completa y alcanza para concluir que lo solicitado no procede: puedo generar el documento de improcedencia, sujeto a validación humana.'
      : 'La documentación está completa, pero el análisis concluye que lo solicitado no procede.';
  } else if (procedencia !== 'verde') {
    mensaje = 'La documentación está completa, pero la procedencia todavía tiene condiciones por acreditar: por ahora corresponde un borrador condicionado.';
  } else {
    mensaje = 'Los requisitos esenciales están acreditados: puedo generar el documento para revisión final, sujeto a validación humana.';
  }
  return { porcentaje: pct, semaforo, niveles, mensaje, faltantes };
}

function lista(xs: string[]): string {
  if (xs.length === 0) return 'nada esencial';
  if (xs.length === 1) return xs[0];
  return `${xs.slice(0, -1).join('; ')} y ${xs[xs.length - 1]}`;
}

/** El peor de los dos semáforos de procedencia. */
const GRAVEDAD: SemaforoProcedencia[] = ['verde', 'amarillo', 'naranja', 'rojo', 'negro'];
export function peor(a: SemaforoProcedencia, b: SemaforoProcedencia): SemaforoProcedencia {
  return GRAVEDAD.indexOf(a) >= GRAVEDAD.indexOf(b) ? a : b;
}

export const TEXTO_PROCEDENCIA: Record<SemaforoProcedencia, string> = {
  verde: 'Procedente',
  amarillo: 'Procedente con subsanaciones',
  naranja: 'Riesgo técnico o jurídico relevante',
  rojo: 'No procedente',
  negro: 'La figura solicitada no corresponde',
};

export const TEXTO_INFORMACION: Record<SemaforoInformacion, string> = {
  verde: 'Información suficiente',
  amarillo: 'Falta información no determinante',
  naranja: 'Falta evidencia relevante',
  rojo: 'Falta información indispensable',
};

export const TEXTO_NIVEL: Record<NivelDeSalida, string> = {
  diagnostico: 'Diagnóstico preliminar',
  borrador_condicionado: 'Borrador condicionado',
  revision_final: 'Documento listo para revisión final',
};

// ── El resultado que se muestra ──────────────────────────────────────

export type TonoDeControl = 'verde' | 'ambar' | 'naranja' | 'rojo' | 'gris';

export interface ResultadoDelDiagnostico {
  /** Control documental: ¿están los documentos? */
  documental: { titulo: string; detalle: string; tono: TonoDeControl };
  /** Control técnico-normativo: ¿procede? */
  normativo: { titulo: string; detalle: string; tono: TonoDeControl };
  clave: 'concluido' | 'improcedencia' | 'condicionado' | 'insuficiente';
  /** «Resultado: borrador condicionado». */
  titulo: string;
  texto: string;
  /**
   * El estado que ve el usuario en lugar de la rúbrica de 100 puntos, que
   * es interna (César, doc 30, respuesta 22).
   */
  estado: { titulo: string; texto: string };
}

const ANALISIS_COMPLETADO = { titulo: 'Análisis completado', texto: 'Cuenta con sustento documental y normativo suficiente para su revisión.' };
const REQUIERE_INFORMACION = { titulo: 'Requiere información adicional', texto: 'Existen aspectos técnicos o documentales pendientes de precisar.' };
const SUSTENTO_INSUFICIENTE = { titulo: 'Sustento insuficiente', texto: 'Se requiere completar o revisar la fundamentación antes de concluir.' };

/**
 * Los dos controles y el resultado del diagnóstico, con las palabras de la
 * tabla de César (doc 30, respuesta 17). Se calcula al mostrar, así vale
 * también para los diagnósticos guardados antes.
 */
export function resultadoDelDiagnostico(
  a: Pick<AnalisisDeActuacion, 'suficiencia' | 'semaforoInformacion' | 'procedencia' | 'nivelesPermitidos' | 'contradicciones' | 'faltantes'>,
): ResultadoDelDiagnostico {
  const pendientes = a.faltantes.filter((f) => f.nivel < 3);
  const primero = pendientes[0] ? `Falta: ${pendientes[0].texto.charAt(0).toLowerCase()}${pendientes[0].texto.slice(1)}${pendientes.length > 1 ? ` y ${pendientes.length - 1} más` : ''}.` : '';
  const documental: ResultadoDelDiagnostico['documental'] = a.contradicciones.length
    ? { titulo: 'Con inconsistencias', detalle: a.contradicciones[0].descripcion, tono: 'naranja' }
    : a.semaforoInformacion === 'rojo'
      ? { titulo: 'Falta un documento indispensable', detalle: primero, tono: 'rojo' }
      : pendientes.length
        ? { titulo: 'Documentación incompleta', detalle: primero, tono: 'ambar' }
        : { titulo: 'Completo', detalle: 'Están los documentos que la actuación exige.', tono: 'verde' };

  const p = a.procedencia.semaforo;
  const concluye = a.nivelesPermitidos.includes('revision_final');
  const improcedente = p === 'rojo' || p === 'negro';
  const normativo: ResultadoDelDiagnostico['normativo'] = improcedente
    ? {
        titulo: p === 'negro' ? 'La figura solicitada no corresponde' : concluye ? 'Improcedencia acreditada' : 'No procedente',
        detalle: a.procedencia.razon,
        tono: 'rojo',
      }
    : p === 'verde'
      ? { titulo: 'Con sustento', detalle: a.procedencia.razon || 'Se cumplen las condiciones que exige la norma.', tono: 'verde' }
      : {
          titulo: 'Condicionado',
          detalle: a.procedencia.razon || 'Procedencia pendiente de acreditar.',
          tono: p === 'naranja' ? 'naranja' : 'ambar',
        };

  if (a.suficiencia < 40)
    return {
      documental,
      normativo,
      clave: 'insuficiente',
      titulo: 'Diagnóstico preliminar',
      texto: 'Todavía no hay base para proyectar el documento: completa lo indispensable.',
      estado: SUSTENTO_INSUFICIENTE,
    };
  if (concluye && improcedente)
    return {
      documental,
      normativo,
      clave: 'improcedencia',
      titulo: 'Documento de improcedencia',
      texto: 'La documentación alcanza para sustentar, de forma motivada, que lo solicitado no procede.',
      estado: ANALISIS_COMPLETADO,
    };
  // Un diagnóstico guardado antes del doc 30 puede traer la revisión final
  // con la procedencia pendiente: hoy eso es un borrador condicionado.
  if (concluye && p === 'verde')
    return {
      documental,
      normativo,
      clave: 'concluido',
      titulo: 'Documento concluido',
      texto: 'Puede proyectarse el documento completo para la revisión y firma de quien corresponda.',
      estado: ANALISIS_COMPLETADO,
    };
  return {
    documental,
    normativo,
    clave: 'condicionado',
    titulo: 'Borrador condicionado',
    texto: 'Puede proyectarse el documento, identificando expresamente los aspectos pendientes de sustento.',
    estado: REQUIERE_INFORMACION,
  };
}

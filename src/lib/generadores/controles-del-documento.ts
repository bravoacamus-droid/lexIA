/**
 * Los controles de la propuesta v4 de César (14/12/2026) que se comprueban
 * sobre el documento ya armado, por código.
 *
 * POR QUÉ
 *
 * Los controles de la vía y de las fichas (R01, R03, R26, R33 a R40) miran el
 * expediente antes de generar (`fichas/reglas.ts`). Estos miran lo que quedó
 * escrito, que es lo que la DEC va a revisar:
 *   · R07: marca, modelo, origen u «o similar» en las características.
 *   · R10: las entregas parciales no suman la cantidad pedida.
 *   · R16: otra penalidad sin forma de cálculo o sin procedimiento.
 *   · R17: los porcentajes de pago no suman 100.
 *   · R24: texto de ejemplo, marcas para completar o datos por confirmar que
 *     quedaron en el documento.
 *
 * Como los del expediente, solo avisan: nunca bloquean ni corrigen el texto.
 * Los que necesitan juicio (R08, R13, R14…) no se fingen con una expresión:
 * los ve la revisión con IA y la DEC.
 *
 * Prueba sin red: `scripts/pruebas/generador-v4.ts`.
 */
import type { Aviso, RespuestasRequerimiento } from './ensamblador';
import { esFormatoDeConcurso, ID_CONCURSO_OBRA } from './concurso-arquitectonico';
import { claseDeLaObra, detectarEncargo, esEncargo, esSupervision } from './consultoria-de-obra';
import { detectarEncargoVial, esEncargoVial, podriaSerObra } from './encargo-vial';
import { esFormatoVial } from './encargo';
import { esEquipamientoMedico, NORMA_EQUIPAMIENTO_MEDICO } from './equipamiento-medico';
import { detectarEncargoDeInstalaciones, esEncargoDeInstalaciones, esFormatoDeInstalaciones, esObraConOperacionFormato } from './operacion-y-mantenimiento';
import type { Bloque, BloqueTabla, PlantillaRequerimiento, Seccion } from './plantilla-tipos';

const FUNDAMENTO = 'Propuesta v4 de César (14/12/2026)';
const aviso = (control: string, mensaje: string, bloque?: string): Aviso => ({
  validacion: control,
  mensaje,
  fundamento: `${FUNDAMENTO}, ${control}`,
  nivel: 'advertencia',
  ...(bloque ? { bloque } : {}),
});
const numero = (t: string): number | null => {
  const m = /\d+(?:[ ,.]\d+)*/.exec(t.replace(/\s+/g, ' '));
  if (!m) return null;
  const crudo = m[0];
  // «1,500» y «1.500» son miles; «2,5» y «2.5», decimales.
  const conMiles = /^\d{1,3}([ ,.])\d{3}(?:\1\d{3})*$/.test(crudo);
  const n = Number(conMiles ? crudo.replace(/[ ,.]/g, '') : crudo.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};
const plano = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

function tablas(secciones: Seccion[]): BloqueTabla[] {
  const salida: BloqueTabla[] = [];
  const ver = (bs: Bloque[]) => bs.forEach((b) => b.clase === 'tabla' && salida.push(b));
  const recorrer = (ss: Seccion[]) => ss.forEach((s) => (ver(s.bloques), recorrer(s.subsecciones ?? [])));
  recorrer(secciones);
  return salida;
}

const filasDe = (r: RespuestasRequerimiento, id: string) => (r.tablas[id] ?? []).filter((f) => f.some((c) => c?.trim()));
const columna = (t: BloqueTabla, re: RegExp) => t.columnas.findIndex((c) => re.test(plano(c)));

/** R16: cada otra penalidad con su cálculo y su procedimiento. */
function penalidades(p: PlantillaRequerimiento, r: RespuestasRequerimiento, enElDocumento: (id: string) => boolean): Aviso[] {
  const salida: Aviso[] = [];
  for (const t of tablas(p.secciones)) {
    const [supuesto, calculo, procedimiento] = [columna(t, /supuesto/), columna(t, /forma de calculo/), columna(t, /procedimiento/)];
    if (supuesto < 0 || calculo < 0 || !enElDocumento(t.id)) continue;
    filasDe(r, t.id).forEach((f, i) => {
      const n = f[0]?.trim() && /^\d+$/.test(f[0].trim()) ? f[0].trim() : String(i + 1);
      if (!f[supuesto]?.trim()) return;
      // «Según informe del área» no dice cuánto: falta una cifra o un porcentaje.
      if (!/\d/.test(f[calculo] ?? '')) salida.push(aviso('R16', `La otra penalidad N.° ${n} no dice cómo se calcula: falta el monto o el porcentaje y sobre qué se aplica.`, t.id));
      if (procedimiento >= 0 && !f[procedimiento]?.trim()) salida.push(aviso('R16', `La otra penalidad N.° ${n} no dice cómo se verifica ni cómo se aplica.`, t.id));
    });
  }
  return salida;
}

/**
 * Lo que César respondió el 22/12/2026: la supervisión se paga por tarifas o
 * con esquema mixto (161.2) y los vicios ocultos no bajan del mínimo de la Ley
 * (69.2). En obras el mínimo ya lo mira la validación de su formato.
 */
function pagoYVicios(p: PlantillaRequerimiento, r: RespuestasRequerimiento, titulo: string): Aviso[] {
  const salida: Aviso[] = [];
  const poner = (mensaje: string, fundamento: string, bloque: string) => salida.push({ validacion: 'minimos_de_ley', mensaje, fundamento, nivel: 'advertencia', bloque });
  const elegido = r.opciones.tipo_consultoria;
  const supervisa = p.objeto === 'consultoria_obras' && (esEncargo(elegido) ? esSupervision(elegido) : /supervis/.test(plano(titulo)));
  if (p.objeto === 'consultoria_obras' && esEncargo(elegido)) {
    const sistema = r.opciones.sistema_entrega;
    const debe = supervisa ? 'no_aplica' : elegido === 'formulacion_diseno' ? 'formulacion_diseno' : 'solo_formulacion';
    if (sistema && sistema !== debe) {
      poner(
        supervisa
          ? 'Es una supervisión: en el sistema de entrega corresponde «No aplica».'
          : 'El sistema de entrega no es el del servicio que se contrata. Revisa uno de los dos.',
        'Reglamento, arts. 159 y 160',
        'sistema_entrega',
      );
    }
    // Un cambio en el nombre o en el servicio después de generar.
    const delTitulo = detectarEncargo(titulo.match(/\*\*(.+?)\*\*/)?.[1] ?? '');
    if (delTitulo && delTitulo !== elegido) poner('La denominación habla de otro servicio que el elegido en la descripción general.', 'Formato de consultoría de obras', 'tipo_consultoria');
  }
  const modalidad = r.opciones.modalidad_pago;
  if (supervisa && modalidad && !/^(?:tarifas|esquema_mixto)$/.test(modalidad)) {
    poner('La supervisión se paga por tarifas o con esquema mixto. Cambia la modalidad de pago.', 'Reglamento, art. 161.2', 'modalidad_pago');
  }
  if (p.objeto === 'consultoria_obras' && !supervisa && modalidad === 'tarifas') {
    poner('Las tarifas son para la supervisión. En las demás consultorías de obras corresponde suma alzada, precios unitarios, esquema mixto o costo reembolsable.', 'Reglamento, art. 161.1', 'modalidad_pago');
  }
  const consultoria = p.objeto === 'consultoria_obras';
  const m = /(\d+)\)?\s*(dias?|mes(?:es)?|anos?)\b/.exec(plano(r.campos[consultoria ? 'plazo_responsabilidad' : 'vicios_ocultos_plazo'] ?? ''));
  if (m && p.objeto !== 'obras') {
    const anios = Number(m[1]) / (/^dia/.test(m[2]) ? 365 : /^mes/.test(m[2]) ? 12 : 1);
    if (consultoria && anios < 3) {
      poner('El plazo de responsabilidad del consultor es menor de tres años.', 'Ley N° 32069, art. 69.2.d', 'plazo_responsabilidad');
    } else if (supervisa && anios < 7 && (esEncargo(elegido) ? elegido !== 'supervision_expediente' : !/expediente|estudio/.test(plano(titulo)))) {
      poner('En supervisión de obra el plazo no puede ser menor que el del ejecutor de la obra, que es de siete años como mínimo.', 'Ley N° 32069, art. 69.2.e', 'plazo_responsabilidad');
    } else if (!consultoria && anios < 1) {
      poner('El plazo por vicios ocultos es menor de un año. Solo puede serlo en bienes fungibles o perecibles, si la estrategia de contratación lo determinó.', 'Ley N° 32069, art. 69.2.c', 'vicios_ocultos_plazo');
    }
  }
  return salida;
}

/** El equipamiento médico se compra llave en mano con mantenimiento (art. 129.b). */
function equipamientoMedico(p: PlantillaRequerimiento, r: RespuestasRequerimiento, titulo: string): Aviso[] {
  const sistema = r.opciones.sistema_entrega;
  if (p.objeto !== 'bienes' || p.familia === 'menor_8_uit' || !sistema || sistema === 'llave_en_mano_mantenimiento') return [];
  if (!esEquipamientoMedico(r.campos.denominacion?.trim() || (titulo.match(/\*\*(.+?)\*\*/)?.[1] ?? ''))) return [];
  return [
    {
      validacion: 'equipamiento_medico',
      mensaje: 'Se compra equipamiento médico: el sistema de entrega obligatorio es «llave en mano con mantenimiento». Cámbialo y detalla la instalación, la puesta en funcionamiento y el mantenimiento.',
      fundamento: NORMA_EQUIPAMIENTO_MEDICO,
      nivel: 'advertencia',
      bloque: 'sistema_entrega',
    },
  ];
}

/** El mantenimiento vial, según lo que comprende (v5 de César, 15/12/2026). */
function mantenimientoVial(p: PlantillaRequerimiento, r: RespuestasRequerimiento, titulo: string): Aviso[] {
  if (!esFormatoVial(p)) return [];
  const salida: Aviso[] = [];
  const poner = (mensaje: string, fundamento: string, bloque: string) => salida.push({ validacion: 'encargo_vial', mensaje, fundamento, nivel: 'advertencia', bloque });
  const BASES = 'Bases estándar de mantenimiento vial, Capítulo III';
  const nombre = titulo.match(/\*\*(.+?)\*\*/)?.[1] ?? '';
  const obra = podriaSerObra(nombre);
  if (obra) poner(`La denominación dice «${obra}». Si se va a construir o rehabilitar la vía, corresponde una obra y no un servicio de mantenimiento: confírmalo con el área técnica.`, 'Propuesta v5 de César (15/12/2026)', 'encargo_vial');
  // «Como mínimo, debe incluirse la información de la situación actual».
  const escrito = plano([...Object.values(r.redacciones), ...Object.values(r.campos)].join('\n'));
  if ((r.redacciones.antecedentes ?? '').trim() && !/situacion actual|estado (?:actual|de conservacion|situacional)|inventario vial|diagnostico|inspeccion(?:es)? vial|se encuentra en (?:mal|regular|buen)/.test(escrito)) {
    poner('No se describe la situación actual de la vía. Es lo mínimo que piden las bases: estado de cada tramo, con sus progresivas, la fecha y la fuente.', BASES, 'antecedentes');
  }
  // El cuadro trae el nombre de cada fila: en blanco no cuenta como faltante.
  const datos = r.tablas.datos_tramo ?? [['Tipo de mantenimiento', ''], ['Longitud', ''], ['Ubicación', '']];
  const huecos = datos.filter((f) => f[0]?.trim() && !f[1]?.trim()).map((f) => f[0].trim().toLowerCase());
  if (huecos.length) poner(`En los datos de la vía falta: ${huecos.join(', ')}.`, 'Formato de mantenimiento vial', 'datos_tramo');
  const e = r.opciones.encargo_vial;
  if (!esEncargoVial(e)) return salida;
  const delNombre = detectarEncargoVial(nombre);
  // Solo si el nombre lo dice: «mantenimiento» a secas no excluye el plan.
  if (delNombre && delNombre !== e && !(delNombre === 'ejecucion' && e === 'plan_y_ejecucion')) {
    poner('La denominación habla de otro servicio que el elegido en «Qué comprende el servicio».', BASES, 'encargo_vial');
  }
  const sistema = r.opciones.sistema_entrega;
  if (sistema && (e === 'plan') !== (sistema === 'diseno_operacion')) {
    poner(e === 'plan' ? 'Solo se contrata el plan de gestión vial: su sistema de entrega es el diseño de la operación y mantenimiento.' : 'El sistema de entrega elegido es el de quien solo elabora el plan de gestión vial, y aquí también se ejecuta el mantenimiento.', 'Reglamento, art. 129', 'sistema_entrega');
  }
  const entregables = filasDe(r, 'entregables').map((f) => plano(f.join(' ')));
  if (e === 'plan' && (entregables.some((f) => /valorizaci/.test(f)) || /valorizaci/.test(plano(r.campos.modalidad_pago_detalle ?? '')))) {
    poner('Se contrata solo el plan y el documento pide valorizaciones. El plan se paga por entregable.', BASES, 'entregables');
  }
  if (e === 'plan_y_ejecucion' && entregables.length > 0 && !entregables.some((f) => /plan(?:es)? (?:de (?:gestion|conservacion|mantenimiento)|vial)|diseno de la operacion/.test(f))) {
    poner('El servicio incluye elaborar el plan de gestión vial, pero no está entre los entregables.', BASES, 'entregables');
  }
  return salida;
}

/** El concurso arquitectónico (v5 de César, 15/12/2026; artículo 135 del Reglamento). */
function concurso(p: PlantillaRequerimiento, r: RespuestasRequerimiento, titulo: string): Aviso[] {
  if (!esFormatoDeConcurso(p)) return [];
  const salida: Aviso[] = [];
  const poner = (mensaje: string, fundamento: string, bloque: string) => salida.push({ validacion: 'concurso_arquitectonico', mensaje, fundamento, nivel: 'advertencia', bloque });
  const BASES = 'Bases estándar del concurso de proyectos arquitectónicos y urbanísticos, Capítulo III';
  const nombre = titulo.match(/\*\*(.+?)\*\*/)?.[1] ?? '';
  const conObra = p.id === ID_CONCURSO_OBRA;

  // El personal mínimo de cada componente.
  const cuadros = ['personal_clave', 'calificaciones_personal_clave', 'experiencia_personal_clave'];
  const con = cuadros.filter((id) => filasDe(r, id).length > 0);
  const cargos = (id: string) => filasDe(r, id).map((f) => plano(f[0] ?? ''));
  const todos = con.flatMap(cargos);
  if (todos.length > 0) {
    const residente = con.find((id) => cargos(id).some((c) => /residente/.test(c)));
    if (!todos.some((c) => /(?:jefe|responsable|director).*(?:expediente|diseno|proyecto|estudio)/.test(c))) {
      poner('Falta el jefe de elaboración del expediente técnico: es el personal clave mínimo del diseño.', `${BASES}; Reglamento, art. 172`, con[0]);
    }
    if (conObra && !residente) poner('Falta el residente de obra: es el personal clave mínimo de la construcción.', `${BASES}; Reglamento, art. 177`, con[0]);
    if (!conObra && residente) {
      poner('Pides un residente de obra, pero aquí solo se contrata el diseño. Una nota de las bases lo menciona y otra no: quítalo o sustenta por qué hace falta.', BASES, residente);
    }
  }

  // Calificar la propuesta es del jurado.
  if (/se valorara|\bpuntos\b|\bpuntaje/.test(plano(r.redacciones.lineamientos_diseno ?? ''))) {
    poner('Los lineamientos hablan de valorar o de puntajes. Eso va en los factores de evaluación, que aplica el jurado: aquí se dice qué debe lograr el diseño.', 'Reglamento, art. 135', 'lineamientos_diseno');
  }

  if (conObra) {
    // «Obras urbanas, edificaciones y afines», en el cuadro de procedimientos.
    const cuadro = filasDe(r, 'especialidades').map((f) => plano(f.slice(1).join(' ')));
    const clase = claseDeLaObra(nombre);
    const clases = cuadro.length > 0 ? cuadro : clase ? [plano(`${clase.especialidad} ${clase.subespecialidad ?? ''}`)] : [];
    if (clases.length > 0 && !clases.some((c) => /edificacion|urban/.test(c))) {
      poner('El concurso con construcción es solo para obras urbanas, edificaciones y afines, y esta obra parece de otra especialidad. Confírmalo con el área técnica.', 'Reglamento, cuadro de procedimientos de selección; Directiva N° 0005-2025-EF/54.01', 'especialidades');
    }
  } else {
    if (/(?:diseno|expediente tecnico)(?: de (?:la )?obra)? y (?:la )?(?:ejecucion|construccion)/.test(plano(nombre))) {
      poner('La denominación incluye construir la obra y este formato es solo para el diseño. Corresponde «Concurso arquitectónico con construcción», en Obras.', 'Reglamento, art. 135.1', 'tipo_consultoria');
    }
    const [total, formulacion, diseno] = ['plazo_servicio', 'plazo_formulacion', 'plazo_diseno'].map((id) => numero(r.campos[id] ?? ''));
    if (r.opciones.tipo_consultoria === 'formulacion_diseno' && total && formulacion && diseno && formulacion + diseno !== total) {
      poner(`La formulación y el diseño suman ${formulacion + diseno} días y el plazo del servicio es de ${total}. Las bases piden que concuerden.`, BASES, 'plazo_formulacion');
    }
  }
  return salida;
}

/** La obra con operación y la gestión de instalaciones (v5 de César, 15/12/2026). */
function operacionYMantenimiento(p: PlantillaRequerimiento, r: RespuestasRequerimiento, titulo: string): Aviso[] {
  const instalaciones = esFormatoDeInstalaciones(p);
  if (!instalaciones && !esObraConOperacionFormato(p)) return [];
  const salida: Aviso[] = [];
  const poner = (mensaje: string, fundamento: string, bloque: string) => salida.push({ validacion: 'operacion_mantenimiento', mensaje, fundamento, nivel: 'advertencia', bloque });
  const BASES = instalaciones ? 'Bases estándar de gestión de instalaciones, Capítulo III' : 'Bases estándar de obras con contrato estandarizado, Capítulo III';
  const V5 = 'Propuesta v5 de César (15/12/2026)';
  const nombre = titulo.match(/\*\*(.+?)\*\*/)?.[1] ?? '';

  // «Indicadores sin unidad, fuente, periodicidad o regla de atribución».
  const sinMedir = filasDe(r, 'niveles_servicio').filter((f) => f[0]?.trim() && !(f[2]?.trim() && f[3]?.trim())).map((f) => `«${f[0].trim()}»`);
  if (sinMedir.length) poner(`Falta decir con qué indicador o cómo y cada cuánto se mide: ${sinMedir.slice(0, 3).join(', ')}${sinMedir.length > 3 ? ' y otros' : ''}. Un nivel que no se mide no se puede exigir ni penalizar.`, V5, 'niveles_servicio');

  if (!instalaciones) {
    const plazos = filasDe(r, 'plazo_ejecucion').map((f) => plano(f.join(' ')));
    if (plazos.length > 0 && !plazos.some((f) => /operacion|mantenimiento/.test(f))) poner('El cuadro de plazos no incluye la operación y mantenimiento.', BASES, 'plazo_ejecucion');
    const entregables = filasDe(r, 'entregables_operacion').map((f) => plano(f.join(' ')));
    if (entregables.length > 0 && !entregables.some((f) => /(?:diseno|plan|manual) de (?:la )?operacion/.test(f))) poner('Entre los entregables de la operación falta su diseño, que se presenta antes de la recepción total de la obra.', 'Reglamento, art. 148.2', 'entregables_operacion');
    const cuadro = ['personal_clave', 'calificaciones_personal_clave', 'experiencia_personal_clave'].find((id) => filasDe(r, id).length > 0);
    if (cuadro) {
      const cargos = filasDe(r, cuadro).map((f) => plano(f[0] ?? ''));
      const faltan = [
        !cargos.some((c) => /(?:jefe|responsable|director).*(?:expediente|diseno|proyecto|estudio)/.test(c)) && 'el jefe de elaboración del expediente técnico',
        !cargos.some((c) => /residente/.test(c)) && 'el residente de obra',
      ].filter(Boolean);
      if (faltan.length) poner(`En el personal clave falta ${faltan.join(' y ')}: es el mínimo que piden las bases.`, `${BASES}; Reglamento, arts. 172 y 177`, cuadro);
    }
    return salida;
  }

  if (/\bmantenimiento\b/.test(plano(nombre)) && /ascensor|aire acondicionado|equipos?\b|vehicul|camioneta|impresora|grupo electrogeno/.test(plano(nombre)) && !/instalaciones|edific|infraestructura|operacion/.test(plano(nombre))) {
    poner('La denominación habla de mantener equipos. Un mantenimiento aislado de equipos no es por sí solo una gestión de instalaciones: revisa si corresponde el formato de servicio en general.', V5, 'encargo_instalaciones');
  }
  const e = r.opciones.encargo_instalaciones;
  if (!esEncargoDeInstalaciones(e)) return salida;
  const delNombre = detectarEncargoDeInstalaciones(nombre);
  if (delNombre && delNombre !== e && !(delNombre === 'gestion' && e === 'diseno_y_gestion')) poner('La denominación habla de otro encargo que el elegido en «Qué comprende el servicio».', BASES, 'encargo_instalaciones');
  const sistema = r.opciones.sistema_entrega;
  const suyo = { diseno_gestion: 'diseno_operacion', gestion: 'gestion_instalaciones', diseno_y_gestion: 'gestion_con_diseno' }[e];
  if (sistema && sistema !== suyo) poner('El sistema de entrega elegido no es el de lo que se encarga en «Qué comprende el servicio».', 'Reglamento, art. 129', 'sistema_entrega');
  const entregables = filasDe(r, 'entregables').map((f) => plano(f.join(' ')));
  if (e === 'diseno_gestion' && (entregables.some((f) => /valorizaci/.test(f)) || /valorizaci/.test(plano(r.campos.modalidad_pago_detalle ?? '')))) {
    poner('Se contrata solo el diseño y el documento pide valorizaciones. El diseño se paga por entregable.', BASES, 'entregables');
  }
  if (e === 'diseno_y_gestion' && entregables.length > 0 && !entregables.some((f) => /diseno/.test(f))) poner('El servicio incluye el diseño de la gestión, pero no está entre los entregables.', BASES, 'entregables');
  return salida;
}

/** El comienzo del documento, hasta la primera sección: trae la denominación. */
const tituloDe = (markdown: string) => markdown.split(/\n#{1,3}\s*\d/)[0].slice(0, 800);

/** R10: las entregas parciales suman lo pedido. Solo si todo está en la misma unidad. */
function cuadrosDeEntregas(p: PlantillaRequerimiento, r: RespuestasRequerimiento, enElDocumento: (id: string) => boolean) {
  const todas = tablas(p.secciones).filter((t) => enElDocumento(t.id));
  const items = todas.find((t) => t.id === 'items');
  const cronograma = todas.find((t) => t.id !== 'items' && columna(t, /entrega/) >= 0 && columna(t, /^cantidad$/) >= 0);
  if (!items || !cronograma) return null;
  const [ci, ui] = [columna(items, /^cantidad$/), columna(items, /unidad/)];
  const [ce, ue] = [columna(cronograma, /^cantidad$/), columna(cronograma, /unidad/)];
  if (ci < 0) return null;
  const pedidas = filasDe(r, items.id);
  const parciales = filasDe(r, cronograma.id);
  if (pedidas.length === 0 || parciales.length < 2) return null;
  const unidades = new Set([...pedidas.map((f) => plano(f[ui] ?? '').trim()), ...(ue >= 0 ? parciales.map((f) => plano(f[ue] ?? '').trim()) : [])].filter(Boolean));
  if (unidades.size > 1) return null;
  const suma = (fs: string[][], c: number) => fs.reduce<number | null>((s, f) => (s === null ? null : ((n) => (n === null ? null : s + n))(numero(f[c] ?? ''))), 0);
  const [total, repartido] = [suma(pedidas, ci), suma(parciales, ce)];
  if (total === null || repartido === null || Math.abs(total - repartido) < 0.001) return null;
  return { cronograma, pedidas, parciales, ce, total, repartido };
}

function entregas(p: PlantillaRequerimiento, r: RespuestasRequerimiento, enElDocumento: (id: string) => boolean): Aviso[] {
  const c = cuadrosDeEntregas(p, r, enElDocumento);
  if (!c) return [];
  const { cronograma, total, repartido } = c;
  return [aviso('R10', `Las entregas suman ${repartido.toLocaleString('es-PE')} y lo pedido es ${total.toLocaleString('es-PE')}. Corrige la cantidad que falta o sobra; no se reparte de oficio.`, cronograma.id)];
}

/**
 * Si las entregas eran iguales y la cantidad cambió, cómo quedarían (guía de
 * César, 28/12/2026: de 120 a 150 en tres entregas, de 40 a 50 cada una). Se
 * propone con un botón, no se cambia solo: mientras se escribe «150» la
 * cantidad pasa por 1 y por 15. Con varios bienes, entregas distintas o un
 * reparto que no sale exacto, lo decide la persona.
 */
export function repartoIgual(p: PlantillaRequerimiento, r: RespuestasRequerimiento): { tabla: string; filas: string[][]; entregas: number; cada: number } | null {
  const c = cuadrosDeEntregas(p, r, () => true);
  if (!c || c.pedidas.length !== 1) return null;
  const partes = c.parciales.map((f) => numero(f[c.ce] ?? ''));
  const cada = c.total / partes.length;
  if (partes.some((n) => n !== partes[0]) || !Number.isInteger(cada) || cada <= 0) return null;
  return { tabla: c.cronograma.id, filas: c.parciales.map((f) => f.map((x, i) => (i === c.ce ? x.replace(/\d+(?:[ ,.]\d+)*/, String(cada)) : x))), entregas: partes.length, cada };
}

/** Las líneas del documento, cada una con el apartado en que está. */
function lineas(markdown: string): Array<{ apartado: string; texto: string }> {
  let apartado = '';
  return markdown.split('\n').flatMap((l) => {
    const t = /^#{1,6}\s+(.+)$/.exec(l)?.[1] ?? /^\*\*(\d+(?:\.\d+)*\.?\s+[^*]+)\*\*$/.exec(l.trim())?.[1];
    if (t) {
      apartado = t.replace(/\*+/g, '').trim();
      return [];
    }
    return l.trim() ? [{ apartado, texto: l }] : [];
  });
}

/** R17: los pagos parciales en porcentaje suman 100. */
function porcentajesDePago(markdown: string): Aviso[] {
  const enPago = lineas(markdown).filter((l) => /forma y requisitos de pago|forma de pago/i.test(l.apartado));
  const partes = enPago
    .filter((l) => /\b(?:pago|armada|cuota|entregable|desembolso)\b/i.test(l.texto) && !/adelanto|penalidad|inter[eé]s|retenci|garant[ií]a|detracci|igv/i.test(l.texto))
    .map((l) => [...l.texto.matchAll(/(\d{1,3}(?:[.,]\d{1,2})?)\s*%/g)].map((m) => Number(m[1].replace(',', '.'))))
    .filter((ps) => ps.length === 1)
    .map(([x]) => x);
  if (partes.length < 2 || partes.some((x) => x <= 0 || x >= 100)) return [];
  const suma = Math.round(partes.reduce((s, x) => s + x, 0) * 100) / 100;
  return suma === 100 ? [] : [aviso('R17', `Los pagos parciales suman ${suma.toLocaleString('es-PE')} % y no el 100 %. Revisa los porcentajes de la forma de pago.`)];
}

/** R24: lo que quedó por completar o del ejemplo. Lo «PENDIENTE» del formato ya lo cuenta el índice. */
const RESTOS: Array<[RegExp, string, string]> = [
  [/\[DATO POR CONFIRMAR\]/g, 'un dato por confirmar', 'datos por confirmar'],
  [/\{\{[^}]+\}\}/g, 'una marca sin reemplazar', 'marcas sin reemplazar'],
  [/\[(?:CONSIGNAR|INDICAR|PRECISAR|COMPLETAR|DETALLAR|SEÑALAR|ESPECIFICAR)\b[^\]]*\]/gi, 'una instrucción del formato', 'instrucciones del formato'],
  [/\b(?:XX+|xx+)\b|_{4,}|\.{6,}/g, 'un espacio para completar', 'espacios para completar'],
  [/\blorem ipsum\b/gi, 'un texto de relleno', 'textos de relleno'],
];

/**
 * Los corchetes que el formato oficial trae en un texto fijo, como «Se acredita
 * con copia simple de [consignar constancias…]» en la consultoría en general.
 * El área usuaria no puede tocarlos desde el asistente: avisarlos sería ruido.
 */
function corchetesDelFormato(p: PlantillaRequerimiento): string[] {
  const fuera: string[] = [];
  const ver = (ss: Seccion[]) =>
    ss.forEach((s) => {
      s.bloques.forEach((b) => b.clase === 'fijo' && fuera.push(...(b.texto.match(/\[[^\]]+\]/g) ?? [])));
      ver(s.subsecciones ?? []);
    });
  ver(p.secciones);
  return fuera;
}

function restos(markdown: string, delFormato: string[]): Aviso[] {
  const salida: Aviso[] = [];
  const sinLoDelFormato = (t: string) => delFormato.reduce((x, c) => x.split(c).join(''), t);
  for (const [re, uno, varios] of RESTOS) {
    const donde = new Map<string, number>();
    // Las notas del formato (las que van en cita) son guía, no texto por completar.
    for (const l of lineas(markdown).filter((x) => !x.texto.trimStart().startsWith('>'))) {
      const n = (sinLoDelFormato(l.texto).match(re) ?? []).length;
      if (n) donde.set(l.apartado || 'inicio', (donde.get(l.apartado || 'inicio') ?? 0) + n);
    }
    if (donde.size === 0) continue;
    const total = [...donde.values()].reduce((s, x) => s + x, 0);
    const lugares = [...donde.keys()].slice(0, 3).map((a) => `«${a}»`).join(', ');
    const que = total === 1 ? `Queda ${uno}` : `Quedan ${total} ${varios}`;
    salida.push(aviso('R24', `${que} en ${lugares}${donde.size > 3 ? ' y otros apartados' : ''}. Completa o quita ${total === 1 ? 'ese texto' : 'esos textos'} antes de enviar.`));
  }
  return salida;
}

/** R07: marca, modelo, origen u «o similar» en lo que se describe. */
const DIRECCIONA = /\b(?:de\s+)?marcas?\s*:?\s*[A-Z][\w-]+|\bo\s+(?:similar|equivalente)\b|\bmodelo\s*:?\s*[A-Z0-9][\w-]*\d[\w-]*|\b(?:de\s+)?(?:origen|procedencia|fabricaci[oó]n)\s+(?:japon[eé]s|alem[aá]n|americano|estadounidense|europeo|chino|coreano|italiano|suizo|sueco)/;

function marcas(p: PlantillaRequerimiento, r: RespuestasRequerimiento): Aviso[] {
  const describen = new Set<string>();
  const ver = (ss: Seccion[], dentro: boolean) =>
    ss.forEach((s) => {
      const aqui = dentro || /caracter[ií]sticas|especificaciones|descripci[oó]n/i.test(s.titulo);
      if (aqui) s.bloques.forEach((b) => (b.clase === 'redactado' || b.clase === 'tabla') && describen.add(b.id));
      ver(s.subsecciones ?? [], aqui);
    });
  ver(p.secciones, false);
  const textos = [...describen].flatMap((id) => [r.redacciones[id] ?? '', ...(r.tablas[id] ?? []).flat(), ...(r.gruposTabla?.[id] ?? []).flatMap((g) => g.filas.flat())]);
  const halladas = [...new Set(textos.flatMap((t) => (t.match(new RegExp(DIRECCIONA.source, 'g')) ?? []).map((m) => m.trim())))];
  if (halladas.length === 0) return [];
  return [
    aviso(
      'R07',
      `Las características mencionan ${halladas.slice(0, 3).map((h) => `«${h}»`).join(', ')}${halladas.length > 3 ? ' y otras' : ''}. Una marca, un modelo o un origen solo caben con sustento o con compatibilización aprobada: describe lo que debe hacer el bien (desempeño y función).`,
    ),
  ];
}

export function controlesDelDocumento(
  plantilla: PlantillaRequerimiento,
  respuestas: RespuestasRequerimiento,
  markdown: string,
  /** Si la tabla quedó en el documento (su sección no se omitió). */
  enElDocumento: (tablaId: string) => boolean,
): Aviso[] {
  return [
    ...marcas(plantilla, respuestas),
    ...entregas(plantilla, respuestas, enElDocumento),
    ...penalidades(plantilla, respuestas, enElDocumento),
    ...pagoYVicios(plantilla, respuestas, tituloDe(markdown)),
    ...equipamientoMedico(plantilla, respuestas, tituloDe(markdown)),
    ...mantenimientoVial(plantilla, respuestas, tituloDe(markdown)),
    ...concurso(plantilla, respuestas, tituloDe(markdown)),
    ...operacionYMantenimiento(plantilla, respuestas, tituloDe(markdown)),
    ...porcentajesDePago(markdown),
    ...restos(markdown, corchetesDelFormato(plantilla)),
  ];
}

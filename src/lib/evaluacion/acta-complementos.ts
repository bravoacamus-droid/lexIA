/**
 * Los otros dos documentos de la evaluación de ofertas (César, doc 27,
 * 21/12/2026: «tres formatos de salida»):
 *
 *   · Anexos de evaluación detallada: el sustento individualizado de cada
 *     postor, requisito, contrato, profesional, certificado y factor, con
 *     sus folios y la jurisprudencia separando el criterio de su
 *     aplicación al caso.
 *   · Reporte de control y validación: lo que es de trabajo interno y no
 *     va en el acta que se publica —la confianza del análisis, las
 *     revisiones que no coinciden, las decisiones pendientes y las que
 *     tomaron los evaluadores frente a lo que propuso el análisis—.
 *
 * El acta oficial sigue en `acta.ts`. Los tres comparten el pie con el
 * procedimiento y «Página x de y».
 */
import type { Pieza } from '../documentos/piezas';
import { FORMATO_ACTA, piezasADocx } from '../documentos/word';
import { pieDelActa, type DatosActa } from './acta';
import { NOMBRE_ETAPA, type Etapa, type FichaRequisito, type Resultado, type ResultadoPostor, type SustentoDelDocumento } from './etapas';
import { enSoles, fichasPorDecidir } from './expediente';
import { montoSinHallar } from './experiencia-legible';
import { NOMBRE_DEL_CONTROL, NOMBRE_DEL_RESULTADO } from './hallazgos-de-la-oferta';
import { sustentoDeLaFicha } from './items-de-ficha';
import { GRUPOS_DE_CALIFICACION, grupoDeCalificacion } from './calificacion-por-requisito';
import { fichasSinMotivo, RESOLUCIONES_SOBRE_LA_MOTIVACION } from './motivacion';
import { recortar } from './recortar';
import { cuadroCruzado } from './requisito-y-factor';
import { objetoDelSustento, type ObjetoDelSustento } from './sustento-del-documento';
import { diasDelPeriodo, participacionDe, tarjetasDelRequisito } from './tarjetas-del-requisito';

export type DocumentoDeLaEvaluacion = 'acta' | 'anexos' | 'reporte';

const RESULTADO: Record<Resultado, string> = { cumple: 'Cumple', no_cumple: 'No cumple', subsanable: 'Observado', revision_humana: 'Por decidir' };
const ESTADO = { computa: 'Se computa', por_verificar: 'Por verificar', no_computa: 'No se computa' } as const;
const ORDEN: Etapa[] = ['admision', 'calificacion', 'evaluacion'];

const encabezado = (titulo: string, subtitulo: string): Pieza[] => [
  { clase: 'titulo', rol: 'encabezado', nivel: 0, texto: titulo },
  { clase: 'titulo', rol: 'subtitulo', nivel: 0, texto: subtitulo },
];

const procedimiento = ({ bases, expediente }: DatosActa): Pieza => ({
  clase: 'datos',
  filas: [
    { etiqueta: 'Entidad', valor: bases.procedimiento.entidad ?? '[●]', pendiente: !bases.procedimiento.entidad },
    { etiqueta: 'Procedimiento', valor: expediente?.nomenclatura ?? bases.procedimiento.numero ?? '[●]', pendiente: !(expediente?.nomenclatura ?? bases.procedimiento.numero) },
    { etiqueta: 'Objeto', valor: bases.procedimiento.denominacion ?? '[●]', pendiente: !bases.procedimiento.denominacion },
  ],
});

/** Lo que no se califica o no se evaluó no es «Cumple» (César, doc 27: «No corresponde» ≠ «Cumple»). */
const resultadoDe = (f: FichaRequisito, etapa: Etapa) =>
  etapa === 'evaluacion' ? `${f.puntaje ?? 0} / ${f.puntajeMaximo ?? '[●]'} pts` : RESULTADO[f.resultado];

const filasDeDatos = (datos: Array<[string, string | undefined | null]>): string[][] => datos.filter((x): x is [string, string] => !!x[1]?.trim()).map(([a, b]) => [a, b]);
const sustentoEnTexto = (lista?: SustentoDelDocumento[]) => (lista ?? []).map((s) => `${s.fuente}: ${s.criterio}${s.aplicacion ? ` ${s.aplicacion}` : ''}`).join('\n');

/**
 * La calificación documento por documento, igual que en la pantalla (César,
 * 28/12/2026): los datos de cada uno, su análisis y su sustento.
 */
function calificacionDetallada(f: FichaRequisito, titulo: Pieza, postor: ResultadoPostor, objeto: ObjetoDelSustento): Pieza[] {
  const t = tarjetasDelRequisito(f, { nombre: postor.postor, esConsorcio: !!postor.consorcio?.length }, objeto);
  const piezas: Pieza[] = [titulo];
  const cuadro = (nombre: string, filas: string[][]) => piezas.push({ clase: 'tabla', titulo: nombre, columnas: ['Dato', 'Detalle'], conContenido: 1, filas });
  const deContratos = t.contratos.length > 0;
  if (f.reglaBases && !deContratos) piezas.push({ clase: 'campo', etiqueta: 'Lo que exigen las Bases', valor: f.reglaBases });
  for (const d of t.sustento.despues) piezas.push({ clase: 'campo', etiqueta: d.rotulo, valor: d.texto });
  piezas.push({ clase: 'campo', etiqueta: 'Sustento de la evaluación', valor: t.sustento.analisis || 'Sin observaciones.' });
  if (f.norma) piezas.push({ clase: 'campo', etiqueta: 'Norma', valor: f.norma });
  const m = t.sustento.montos ?? f.montosDeLaExperiencia;
  if (m) piezas.push({ clase: 'campo', etiqueta: 'Montos', valor: `exigido ${m.exigido ? enSoles(m.exigido) : '[●]'}; declarado ${enSoles(m.declarado)}; computable ${enSoles(m.computable)}` });
  for (const c of t.contratos) {
    cuadro(
      `Contratación N.° ${c.n}: ${c.contrato || c.cliente || 'sin identificar'}`,
      filasDeDatos([
        ['Contratante', c.cliente || '—'],
        ['Objeto', c.objeto || '—'],
        ['Folios', c.folios || '—'],
        ['Fecha de inicio', c.fechaInicio],
        ['Fecha de término', c.fechaTermino],
        ['Especialidad (RD N° 0016-2025-EF/54.01)', c.clasificacion?.especialidad],
        ['Subespecialidad', c.clasificacion?.subespecialidad],
        ['Documento de cierre', c.documentoDeCierre || '—'],
        ['Importe declarado', enSoles(c.montoDeclarado)],
        ['Monto que consta', c.montoQueConsta === null ? 'Sin monto' : enSoles(c.montoQueConsta)],
        ['Participación', participacionDe(c)],
        ['Titular original de la experiencia', c.titularidad?.titular],
        ['Quién la aporta', c.titularidad?.aportante],
        ['Tipo de experiencia', c.titularidad?.tipo],
        ['Declaración jurada (numeral 72.3)', c.titularidad?.declaracion],
        ['Resultado documental', c.titularidad?.resultado],
        ['Monto computable', c.estado === 'no_computa' ? enSoles(0) : c.importe === null ? '—' : enSoles(c.importe)],
        ['Resultado', ESTADO[c.estado]],
        ['Análisis', c.observaciones.join(' ') || 'Sin observación.'],
        ['Sustento en la biblioteca', sustentoEnTexto(c.sustento)],
      ]),
    );
  }
  for (const g of t.grupos) {
    if (g.titulo) {
      piezas.push({
        clase: 'campo',
        etiqueta: g.persona ? `${g.titulo} — ${g.persona}` : g.titulo,
        valor: [g.resultado ? RESULTADO[g.resultado] : '', ...g.cabecera.map(([a, b]) => `${a}: ${b}`), g.exigido ? `Lo que exigen las Bases: ${g.exigido}` : '', ...g.observaciones].filter(Boolean).map((x) => x.replace(/\.?$/, '.')).join(' ') || 'Documentos citados.',
      });
    }
    g.certificados.forEach((x, k) => {
      const dias = diasDelPeriodo(x);
      cuadro(
        `${String(k + 1).padStart(2, '0')}. ${x.documento || 'Certificado o constancia'}${x.folio ? ` (folio ${x.folio})` : ''}`,
        filasDeDatos([
          ['Quién lo otorgó', x.empleador || '—'],
          ['A favor de', g.persona],
          ['Cargo', x.cargo || '—'],
          ['Actividad', x.actividad],
          ['Obra o servicio', x.obra],
          ['Especialidad (RD N° 0016-2025-EF/54.01)', x.especialidad],
          ['Subespecialidad', x.subespecialidad],
          ['Período', x.desde || x.hasta ? `del ${x.desde || '¿?'} al ${x.hasta || '¿?'}${dias === null ? '' : ` (${dias.toLocaleString('es-PE')} días)`}` : '—'],
          ['Fecha de emisión', x.emitido],
          ['Días computables', String((x.dias ?? (x.estado === 'no_computa' ? 0 : dias)) ?? '—')],
          ['Resultado', ESTADO[x.estado]],
          ['Análisis', x.motivo || 'Sin observación.'],
          ['Sustento en la biblioteca', sustentoEnTexto(x.sustento)],
        ]),
      );
    });
    for (const d of g.documentos) {
      cuadro(
        `${d.n.padStart(2, '0')}. ${d.documento}`,
        filasDeDatos([['Folio', d.folio || '—'], ...d.datos, ['Resultado', d.estado ? (d.estado === 'computa' ? 'Se acepta' : d.estado === 'por_verificar' ? 'Observado' : 'No se acepta') : ''], ['Análisis', d.observacion], ['Sustento en la biblioteca', sustentoEnTexto(d.sustento)]]),
      );
    }
    if (g.otras.length) piezas.push({ clase: 'campo', etiqueta: 'Otras hojas citadas', valor: g.otras.slice(0, 30).map((e) => [e.ubicacion, e.documento].filter(Boolean).join(' · ')).join('; ') });
  }
  if (t.sustento.sueltas?.length) piezas.push({ clase: 'campo', etiqueta: 'Otras hojas citadas', valor: t.sustento.sueltas.slice(0, 30).map((e) => [e.ubicacion, e.documento].filter(Boolean).join(' · ')).join('; ') });
  // Lo que el análisis citó y no es de un solo documento queda aquí.
  const puestas = new Set([...t.contratos.map((c) => c.sustento), ...t.grupos.flatMap((g) => [...g.certificados.map((c) => c.sustento), ...g.documentos.map((d) => d.sustento)])].flatMap((s) => (s ?? []).map((x) => x.fuente)));
  const resto = f.jurisprudencia.filter((j) => !puestas.has(j.resolucion));
  if (resto.length) piezas.push(cuadroDeJurisprudencia(resto));
  return piezas;
}

/** La jurisprudencia separando el criterio de su aplicación al caso (César, doc 27). */
const cuadroDeJurisprudencia = (lista: FichaRequisito['jurisprudencia']): Pieza => ({
  clase: 'tabla',
  titulo: 'Jurisprudencia',
  columnas: ['Resolución', 'Criterio', 'Aplicación al caso'],
  conContenido: lista.length,
  filas: lista.map((j) => [j.resolucion, j.criterio, j.aplicable || '—']),
});

/** La oferta económica por controles y cada hallazgo con su operación (César, doc 32, 28/12/2026). */
export function piezasDeLaOferta(f: FichaRequisito): Pieza[] {
  const r = f.ofertaRevisada;
  if (!r) return [];
  const estado = { sin_observacion: 'Sin observación', observado: 'Con observación', no_verificable: 'No se pudo comprobar', no_aplica: 'No corresponde', aparte: 'Se revisa aparte' } as const;
  const piezas: Pieza[] = [];
  if (r.controles.length) {
    piezas.push({ clase: 'tabla', titulo: 'Controles de la oferta económica', columnas: ['Control', 'Resultado', 'Detalle'], conContenido: r.controles.length, filas: r.controles.map((c) => [NOMBRE_DEL_CONTROL[c.control], estado[c.estado], c.nota]) });
  }
  for (const h of r.hallazgos) {
    piezas.push({
      clase: 'tabla',
      titulo: `${h.codigo}. ${h.titulo}`,
      columnas: ['Aspecto', 'Detalle'],
      conContenido: 1,
      filas: (
        [
          ['Ubicación', h.ubicacion],
          ['Lo que se exige', h.exigencia],
          ['Lo ofertado', h.ofertado],
          ['Observación', h.observacion],
          ['Total en números', h.enNumeros],
          ['Total en letras', h.enLetras],
          ['Filas que no dan', h.filas?.map((f) => `${f.partida}: ${f.cantidad} × ${f.precioUnitario} = ${f.correcto}, y dice ${f.declarado} (diferencia de ${f.diferencia})`).join('; ')],
          ['Operación', h.operacion],
          ['Lo que resulta', h.correcto],
          ['Diferencia', h.diferencia],
          ['¿Se corrige sin tocar los precios unitarios?', h.corregible],
          ['Consecuencia', h.consecuencia],
          ['Gravedad', h.gravedad === 'alto' ? 'Alta' : h.gravedad === 'medio' ? 'Media' : 'Baja'],
          ['Resultado', NOMBRE_DEL_RESULTADO[h.resultado]],
          ['Qué corresponde', h.recomendacion],
          ['Sustento', h.sustento],
        ] as Array<[string, string | undefined]>
      )
        .filter((x): x is [string, string] => !!x[1])
        .map(([k, v]) => [k, v]),
    });
  }
  return piezas;
}

/** El requisito mínimo y lo adicional, lado a lado (César, doc 32, 28/12/2026). */
export function piezasDelCuadroCruzado(p: ResultadoPostor): Pieza[] {
  const c = cuadroCruzado(p);
  if (!c) return [];
  const califica = { cumple: 'Cumple', no_cumple: 'No cumple', por_verificar: 'Por verificar' } as const;
  return [
    { clase: 'tabla', titulo: 'Requisito de calificación y factor de evaluación', columnas: ['Qué se mide', 'Mínimo', 'Acredita', 'Calificación', 'Para el puntaje', '¿Llega?'], conContenido: c.filas.length, filas: c.filas.map((f) => [f.de ? `${f.concepto} — ${f.de}` : f.concepto, f.minimo, f.acreditado, califica[f.calificacion], f.adicional, f.supera === null ? '—' : f.supera ? 'Sí' : 'No']) },
    ...c.puntajes.map((x): Pieza => ({ clase: 'campo', etiqueta: x.factor, valor: `${x.porDecidir ? 'Por decidir' : `${x.puntaje}${x.maximo !== null ? ` de ${x.maximo}` : ''} puntos`}. ${x.detalle}` })),
  ];
}

/** El sustento individualizado de una ficha, con sus cuadros. */
function fichaDetallada(f: FichaRequisito, etapa: Etapa, numero: string, postor: ResultadoPostor, objeto: ObjetoDelSustento): Pieza[] {
  const titulo: Pieza = { clase: 'titulo', nivel: 3, numero, texto: `${recortar(f.requisito, 200)} — ${resultadoDe(f, etapa)}` };
  if (etapa === 'calificacion') return calificacionDetallada(f, titulo, postor, objeto);
  const piezas: Pieza[] = [titulo];
  if (f.reglaBases) piezas.push({ clase: 'campo', etiqueta: 'Lo que exigen las Bases', valor: f.reglaBases });
  if (f.documentoPresentado) piezas.push({ clase: 'campo', etiqueta: 'Lo que presentó', valor: f.documentoPresentado });
  const sustento = sustentoDeLaFicha(f);
  for (const d of sustento.despues) piezas.push({ clase: 'campo', etiqueta: d.rotulo, valor: d.texto });
  piezas.push({ clase: 'campo', etiqueta: 'Análisis', valor: sustento.analisis || 'Sin observaciones.' });
  if (f.norma) piezas.push({ clase: 'campo', etiqueta: 'Norma', valor: f.norma });
  piezas.push(...piezasDeLaOferta(f));
  for (const it of f.items ?? []) {
    piezas.push({ clase: 'campo', etiqueta: it.persona ? `${it.item} — ${it.persona}` : it.item, valor: `${RESULTADO[it.resultado]}${it.observaciones.length ? `. ${it.observaciones.join(' ')}` : ''}` });
  }
  const folios = [...f.evidencia, ...(f.items ?? []).flatMap((x) => x.documentos)].filter((e) => e.documento || e.ubicacion);
  if (folios.length && !folios.some((e) => e.cita?.trim())) {
    piezas.push({ clase: 'campo', etiqueta: 'Dónde consta', valor: folios.slice(0, 30).map((e) => [e.ubicacion, e.documento].filter(Boolean).join(' · ')).join('; ') });
  } else if (folios.length) {
    piezas.push({
      clase: 'tabla',
      titulo: 'Dónde consta',
      columnas: ['Documento', 'Folio', 'Cita'],
      conContenido: folios.length,
      filas: folios.slice(0, 30).map((e) => [e.documento || '—', e.ubicacion || '—', e.cita ? `«${recortar(e.cita, 300)}»` : '—']),
    });
  }
  if (f.jurisprudencia.length) piezas.push(cuadroDeJurisprudencia(f.jurisprudencia));
  return piezas;
}

/** Los requisitos de calificación, en el orden de César (28/12/2026): capacidad legal, experiencia del postor, formación… */
const LUGAR = new Map(GRUPOS_DE_CALIFICACION.map((g, i) => [g.id, i]));
const enSuOrden = (fichas: FichaRequisito[], etapa: Etapa) =>
  etapa !== 'calificacion' ? fichas : fichas.map((f, i) => ({ f, i, g: LUGAR.get(grupoDeCalificacion(f.requisito)) ?? 99 })).sort((a, b) => a.g - b.g || a.i - b.i).map((x) => x.f);

/** Anexos de evaluación detallada: postor por postor, etapa por etapa. */
export function piezasDeLosAnexos(datos: DatosActa): Pieza[] {
  const piezas: Pieza[] = [...encabezado('ANEXOS DE EVALUACIÓN DETALLADA', 'Sustento individualizado de cada oferta'), procedimiento(datos)];
  piezas.push({
    clase: 'parrafo',
    texto: '*Estos anexos integran el acta de evaluación y no la reemplazan: el resultado de cada etapa es el del acta. Aquí consta, para cada postor, el sustento de cada requisito y factor, cada contrato y cada certificado evaluado, los folios y la jurisprudencia aplicada.*',
  });
  datos.postores.forEach((p, i) => {
    const n = i + 1;
    piezas.push({ clase: 'titulo', nivel: 1, numero: `${n}.`, texto: `${p.postor} — ${p.resultadoFinal}` });
    if (p.consorcio?.length) piezas.push({ clase: 'campo', etiqueta: 'Integrantes', valor: p.consorcio.map((x) => `${x.nombre}${x.participacion ? ` (${x.participacion})` : ''}`).join('; ') });
    let m = 0;
    for (const etapa of ORDEN) {
      const et = p.etapas.find((e) => e.etapa === etapa);
      if (!et) continue;
      m++;
      piezas.push({ clase: 'titulo', nivel: 2, numero: `${n}.${m}.`, texto: NOMBRE_ETAPA[etapa] });
      if (et.omitida) {
        piezas.push({ clase: 'parrafo', texto: `*${et.motivoOmision ?? 'No evaluado.'}*` });
        continue;
      }
      if (!et.fichas.length) piezas.push({ clase: 'parrafo', texto: '*Sin requisitos en esta etapa.*' });
      const objeto = objetoDelSustento(datos.finales?.perfil?.clase);
      enSuOrden(et.fichas, etapa).forEach((f, k) => piezas.push(...fichaDetallada(f, etapa, `${n}.${m}.${k + 1}.`, p, objeto)));
      if (etapa === 'evaluacion') piezas.push(...piezasDelCuadroCruzado(p));
      const decisiones = Object.entries(p.decisiones ?? {});
      for (const [id, d] of decisiones) {
        const f = et.fichas.find((x) => x.id === id);
        if (f) piezas.push({ clase: 'campo', etiqueta: `Decisión del comité sobre «${recortar(f.requisito, 120)}»`, valor: `${RESULTADO[d.resultado]}${typeof d.puntaje === 'number' ? ` (${d.puntaje} pts)` : ''}: ${d.fundamento}` });
      }
    }
    // En servicios, consultorías y obras el Anexo N° 6 se revisa después de
    // la técnica: antes no salía en los anexos (César, doc 32, 28/12/2026).
    if (p.precioDeLaOferta) {
      m++;
      piezas.push({ clase: 'titulo', nivel: 2, numero: `${n}.${m}.`, texto: 'Oferta económica' });
      piezas.push(...fichaDetallada(p.precioDeLaOferta, 'admision', `${n}.${m}.1.`, p, objetoDelSustento(datos.finales?.perfil?.clase)));
    }
  });
  return piezas;
}

/** Reporte de control y validación: el documento de trabajo interno. */
export function piezasDelReporte(datos: DatosActa): Pieza[] {
  const { postores, bases } = datos;
  const piezas: Pieza[] = [...encabezado('REPORTE DE CONTROL Y VALIDACIÓN', 'Documento de trabajo interno de A-LexIA'), procedimiento(datos)];
  piezas.push({
    clase: 'nota',
    texto: 'Documento interno: no forma parte del acta ni se publica. Reúne lo que el análisis automatizado dejó para el control de los evaluadores.',
  });
  let n = 0;
  const apartado = (texto: string) => piezas.push({ clase: 'titulo', nivel: 1, numero: `${++n}.`, texto });

  const pendientes = postores.flatMap((p) => fichasPorDecidir(p).map(({ etapa, ficha }) => [p.postor, NOMBRE_ETAPA[etapa], recortar(ficha.requisito, 160), recortar(sustentoDeLaFicha(ficha).texto, 700)]));
  apartado('ESTADO DEL ACTA');
  piezas.push({
    clase: 'parrafo',
    texto: pendientes.length
      ? `**Borrador.** ${pendientes.length === 1 ? 'Queda 1 punto' : `Quedan ${pendientes.length} puntos`} por decidir: mientras tanto el orden de prelación es provisional y el acta no debe suscribirse como definitiva.`
      : '**Sin decisiones pendientes.** El acta puede revisarse para su suscripción.',
  });
  if (pendientes.length) piezas.push({ clase: 'tabla', columnas: ['Postor', 'Etapa', 'Requisito', 'Motivo'], filas: pendientes, conContenido: pendientes.length });

  // La confianza del análisis y las revisiones que no coinciden: no van en el acta (César, doc 27).
  const alertas = postores.flatMap((p) =>
    p.etapas.flatMap((e) =>
      e.fichas
        .filter((f) => f.confianza !== 'alta' || f.conflicto?.trim())
        .map((f) => [p.postor, NOMBRE_ETAPA[e.etapa], recortar(f.requisito, 140), f.confianza === 'alta' ? 'Alta' : f.confianza === 'media' ? 'Media' : 'Baja', f.conflicto?.trim() ? recortar(f.conflicto.trim(), 600) : '—']),
    ),
  );
  apartado('ALERTAS DEL ANÁLISIS');
  if (alertas.length) {
    piezas.push({ clase: 'parrafo', texto: 'Requisitos en que la confianza del análisis no es alta o en que dos revisiones de la oferta no coinciden. Conviene cotejarlos con los folios antes de firmar:' });
    piezas.push({ clase: 'tabla', columnas: ['Postor', 'Etapa', 'Requisito', 'Confianza', 'Revisiones que no coinciden o criterios alternativos'], filas: alertas, conContenido: alertas.length });
  } else {
    piezas.push({ clase: 'parrafo', texto: 'Sin alertas: todos los requisitos se analizaron con confianza alta y sin revisiones discrepantes.' });
  }

  // Un cero o un «no cumple» sin su porqué anula la evaluación (César, 30/12/2026).
  const sinMotivo = postores.flatMap((p) => fichasSinMotivo(p).map(({ etapa, ficha }) => [p.postor, NOMBRE_ETAPA[etapa], recortar(ficha.requisito, 160), recortar(ficha.hallazgo.trim() || '—', 300)]));
  if (sinMotivo.length) {
    apartado('RESULTADOS SIN MOTIVO SUFICIENTE');
    piezas.push({ clase: 'parrafo', texto: `Antes de firmar, completa en el acta qué documento se revisó, qué piden las Bases y en qué no coincide. El Tribunal ha anulado evaluaciones por no decirlo: ${RESOLUCIONES_SOBRE_LA_MOTIVACION.map((x) => x.numero).join('; ')}.` });
    piezas.push({ clase: 'tabla', columnas: ['Postor', 'Etapa', 'Requisito', 'Lo que dice hoy'], filas: sinMotivo, conContenido: sinMotivo.length });
  }

  // Cada contrato y certificado que quedó por verificar.
  const porVerificar = postores.flatMap((p) =>
    p.etapas.flatMap((e) =>
      e.fichas.flatMap((f) => [
        ...(sustentoDeLaFicha(f).contrataciones ?? []).filter((c) => c.estado === 'por_verificar' || montoSinHallar(c)).map((c) => [p.postor, `Contratación N.° ${c.n} (${c.cliente || '—'})`, c.observaciones.join(' ') || '—']),
        ...(f.items ?? []).flatMap((it) => (it.certificados ?? []).filter((x) => x.estado === 'por_verificar').map((x) => [p.postor, `${it.item}: ${x.empleador}${x.folio ? ` (folio ${x.folio})` : ''}`, x.motivo || '—'])),
      ]),
    ),
  );
  if (porVerificar.length) {
    apartado('CONTRATOS Y CERTIFICADOS POR VERIFICAR');
    piezas.push({ clase: 'tabla', columnas: ['Postor', 'Documento', 'Qué verificar'], filas: porVerificar, conContenido: porVerificar.length });
  }

  // Registro de validaciones: lo que propuso el análisis y lo que decidió el comité (César, doc 27).
  const validaciones = postores.flatMap((p) =>
    Object.entries(p.decisiones ?? {}).map(([id, d]) => {
      const antes = p.antesDeDecidir?.etapas.flatMap((e) => e.fichas).find((f) => f.id === id);
      const ahora = p.etapas.flatMap((e) => e.fichas).find((f) => f.id === id);
      return [p.postor, recortar((ahora ?? antes)?.requisito ?? id, 140), antes ? RESULTADO[antes.resultado] : 'Por decidir', `${RESULTADO[d.resultado]}${typeof d.puntaje === 'number' ? ` (${d.puntaje} pts)` : ''}`, `${d.fundamento}${d.documento ? ` (${d.documento})` : ''}`, d.fecha.slice(0, 10)];
    }),
  );
  apartado('REGISTRO DE VALIDACIONES DE LOS EVALUADORES');
  if (validaciones.length) {
    piezas.push({ clase: 'tabla', columnas: ['Postor', 'Requisito', 'Propuesta del análisis', 'Decisión', 'Motivación', 'Fecha'], filas: validaciones, conContenido: validaciones.length });
  } else {
    piezas.push({ clase: 'parrafo', texto: 'Los evaluadores no han registrado decisiones sobre la propuesta del análisis.' });
  }

  const consultas = postores.flatMap((p) => (p.proveedores ?? []).filter((x) => x.estado !== 'consultado' || x.hallazgos.length).map((x) => [p.postor, x.nombre, x.estado === 'consultado' ? `${x.hallazgos.length} hallazgo(s)` : 'Sin consultar o con error']));
  if (consultas.length) {
    apartado('CONSULTAS AL BUSCADOR DE PROVEEDORES DEL OECE');
    piezas.push({ clase: 'tabla', columnas: ['Postor', 'Consultado', 'Estado'], filas: consultas, conContenido: consultas.length });
  }

  if (bases.advertencias.length) {
    apartado('ALERTAS SOBRE LAS BASES');
    piezas.push({ clase: 'lista', marca: 'vineta', elementos: bases.advertencias });
  }
  return piezas;
}

export function complementoADocx(datos: DatosActa, documento: Exclude<DocumentoDeLaEvaluacion, 'acta'>): Promise<Buffer> {
  return piezasADocx(documento === 'anexos' ? piezasDeLosAnexos(datos) : piezasDelReporte(datos), { ...FORMATO_ACTA, pie: pieDelActa(datos) });
}

/** Los tres documentos con su nombre, para la descarga. */
export const NOMBRE_DEL_DOCUMENTO: Record<DocumentoDeLaEvaluacion, string> = {
  acta: 'Acta de evaluación',
  anexos: 'Anexos de evaluación detallada',
  reporte: 'Reporte de control y validación',
};


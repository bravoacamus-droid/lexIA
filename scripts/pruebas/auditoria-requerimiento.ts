/**
 * El auditor de requerimientos con el prompt del 27/11/2026 (reunión con
 * César): régimen y objeto, temas obligatorios (penalidades, pago,
 * conformidad, garantías), ubicación por partes sin blancos, solicitud y
 * términos clave para buscar en la biblioteca. Desde el 01/12/2026, también
 * el índice maestro (César, doc 18): estado de los 60 controles, tiempo y
 * costo. Las reglas sin IA se prueban en `indice-maestro.ts`.
 *
 * Usa el requerimiento real del Capítulo III de las bases del CPA
 * 008-2026 (servicios) y llama a Gemini de verdad (unos centavos). No
 * escribe en la base: solo lee la biblioteca. Desde el 14/12/2026 incluye
 * la lectura de conjunto; con GUARDAR=ruta.json deja el resultado entero.
 *
 * Uso: npx tsx scripts/pruebas/auditoria-requerimiento.ts [ruta.pdf] [menor_8uit|seleccion] [bienes|servicios|consultoria_obras|obras]
 */
import { config } from 'dotenv';
config({ path: '.env.local', override: true });
import { readFileSync, writeFileSync } from 'node:fs';
import { generateText } from 'ai';
import { createClient } from '@supabase/supabase-js';
import { generatorModel } from '@/lib/ai/gemini';
import { parseJsonLoose } from '@/lib/ai/json-suelto';
import { promptDeAuditoriaTdr } from '@/lib/ai/evaluator-prompts';
import { fusionarConElContraste, normalizarAuditoria, reforzarAuditoria } from '@/lib/evaluacion/auditoria-tdr';
import { leerPaginasDelRequerimiento } from '@/lib/evaluacion/requerimiento/leer-paginas';
import { articulosCitados, citaComprobada } from '@/lib/evaluacion/requerimiento/normas';
import { leerEnConjunto, sumarConjunto } from '@/lib/evaluacion/requerimiento/lectura-de-conjunto';
import { conLaAcreditacion } from '@/lib/evaluacion/requerimiento/acreditacion-de-distribuidor';
import { conLlaveEnMano } from '@/lib/evaluacion/requerimiento/llave-en-mano';
import { conPersonalYGarantia } from '@/lib/evaluacion/requerimiento/personal-y-garantia';
import { evaluarIndice } from '@/lib/evaluacion/requerimiento/evaluar-indice';
import { NOMBRE_ESTADO, controlPorId, type EstadoDelControl } from '@/lib/evaluacion/requerimiento/indice-maestro';
import { segmentarRequerimiento } from '@/lib/evaluacion/requerimiento/segmentar';
import { denominacionPorRotulo, leerDenominacion } from '@/lib/evaluacion/denominacion';

const RUTA = process.argv[2] ?? '2. DOCUMENTOS PARA PROCEDIMIENTOS DE SELECCIÓN/2. BASES LLENADAS/MODELO DE SERVICIOS/2.- BASES INTEGRADAS CPA 008-2026[R][R][R].pdf';
const REGIMEN = (process.argv[3] as 'menor_8uit' | 'seleccion' | undefined) ?? 'seleccion';
const OBJETO = (process.argv[4] as 'bienes' | 'servicios' | 'consultoria_obras' | 'obras' | undefined) ?? 'servicios';

let fallas = 0;
const ok = (c: unknown, t: string) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) fallas++;
};

void (async () => {
  const tP = Date.now();
  const lectura = await leerPaginasDelRequerimiento(readFileSync(RUTA), { limiteMs: 70_000 });
  const lecturaS = (Date.now() - tP) / 1000;
  const { paginas, ilegibles, transcritas } = lectura;
  console.log(`Lectura: ${lecturaS.toFixed(0)} s · transcritas: ${lectura.transcritas.join(', ') || 'ninguna'} · ilegibles: ${ilegibles.join(', ') || 'ninguna'}`);
  // Del Capítulo III (requerimiento) al IV, si son unas bases; si no, todo.
  // Solo el título del capítulo: en las bases de bienes, la hoja 23 ya
  // nombra el Capítulo III y la 24 el IV, y se evaluaba una sola hoja.
  const iIII = paginas.findIndex((p) => /CAP[IÍ]TULO\s+III\s+REQUERIMIENTO/i.test(p));
  const iIV = paginas.findIndex((p, i) => i > iIII && /CAP[IÍ]TULO\s+IV\s+EVALUACI[ÓO]N/i.test(p));
  const desde = iIII >= 0 ? iIII : 0;
  const hasta = iIII >= 0 && iIV > iIII ? iIV : paginas.length;
  const texto = paginas
    .slice(desde, hasta)
    .map((t, i) => `[[PÁGINA ${desde + i + 1}]]\n${t}`)
    .join('\n\n');
  console.log(`Requerimiento: páginas ${desde + 1}–${hasta} (${texto.length} caracteres), régimen ${REGIMEN}\n`);

  // ── Denominación ──
  const plano = paginas.slice(0, 6).join('\n');
  const d = await leerDenominacion(plano);
  console.log(`Denominación (${d.via}): ${d.denominacion}`);
  ok(d.denominacion && d.denominacion.length > 10, 'lee la denominación del documento');
  ok(denominacionPorRotulo('1. DENOMINACIÓN DE LA CONTRATACIÓN: Servicio de mantenimiento preventivo y correctivo de grupo electrógeno.\n\n2. FINALIDAD') ===
    'Servicio de mantenimiento preventivo y correctivo de grupo electrógeno', 'rótulo «Denominación de la contratación»');

  // ── Segmentación ──
  const clausulas = segmentarRequerimiento(texto, { conPaginas: true });
  ok(clausulas.length > 5, `${clausulas.length} cláusulas segmentadas`);
  ok(clausulas.some((c) => c.numeral !== 'No corresponde' && /^\d+$/.test(c.pagina)), 'las cláusulas traen numeral y página');
  const prueba = segmentarRequerimiento('[[PÁGINA 3]]\n10. PENALIDADES\na) Por cada día de retraso en el informe, S/ 500.\nb) Por no portar uniforme, S/ 200 por ocurrencia.', { conPaginas: true });
  ok(prueba.length === 3 && prueba[2].literal === 'b)' && prueba[2].numeral === '10' && prueba[2].pagina === '3' && prueba[2].rotulo === 'PENALIDADES', 'numeral 10, literal b), página 3, rótulo PENALIDADES');

  // ── Auditoría ──
  const t0 = Date.now();
  const r = await generateText({
    model: generatorModel,
    system: promptDeAuditoriaTdr({ regimen: REGIMEN, objeto: OBJETO, conPaginas: true, ilegibles, transcritas }),
    prompt: `Audita el siguiente requerimiento. Devuelve EXCLUSIVAMENTE el JSON con la auditoría completa.\n\n${texto}`,
    temperature: 0.2,
    maxTokens: 32000,
  });
  const t0Fin = Date.now();
  console.log(`\nAuditoría: ${((t0Fin - t0) / 1000).toFixed(0)} s · ${r.usage?.promptTokens} tok entrada · ${r.usage?.completionTokens} tok salida`);
  const a = { ...normalizarAuditoria(parseJsonLoose<Record<string, unknown>>(r.text), REGIMEN), regimen: REGIMEN, objeto_contratacion: OBJETO, ...(ilegibles.length > 0 ? { paginas_ilegibles: ilegibles } : {}) };
  ok(a.hallazgos.length > 0, `${a.hallazgos.length} hallazgos (${a.stats.criticos} críticos, ${a.stats.altos} altos, ${a.stats.medios} medios, ${a.stats.bajos} bajos)`);
  const cats = new Map<string, number>();
  for (const h of a.hallazgos) cats.set(h.categoria, (cats.get(h.categoria) ?? 0) + 1);
  console.log('Categorías:', Object.fromEntries(cats));
  ok(a.hallazgos.every((h) => h.ubicacion_detalle && Object.values(h.ubicacion_detalle).every((v) => v.trim())), 'ninguna ubicación en blanco');
  ok(a.hallazgos.some((h) => /^\d+$/.test(h.ubicacion_detalle?.pagina ?? '')), 'trae páginas reales');
  ok(a.hallazgos.filter((h) => h.solicitud).length >= a.hallazgos.length * 0.8, 'casi todos dicen qué se solicita');
  ok(a.hallazgos.filter((h) => (h.terminos_clave ?? []).length > 0).length >= a.hallazgos.length * 0.8, 'casi todos traen términos clave');
  const citasReales = a.hallazgos.filter((h) => !h.extracto_literal.startsWith('(omisión)')).filter((h) => {
    const cita = h.extracto_literal.replace(/\s+/g, ' ').replace(/…$/, '').trim().slice(0, 40);
    return texto.replace(/\s+/g, ' ').includes(cita);
  }).length;
  const noOmisiones = a.hallazgos.filter((h) => !h.extracto_literal.startsWith('(omisión)')).length;
  ok(citasReales >= noOmisiones * 0.7, `las citas literales existen en el texto (${citasReales}/${noOmisiones})`);

  // ── Índice maestro (doc 18) ──
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const tC = Date.now();
  const uso = { llamadas: 0, entrada: 0, salida: 0 };
  const contraste = await evaluarIndice(
    db,
    texto,
    { regimen: REGIMEN, objeto: OBJETO, conPaginas: true, ilegibles, transcritas },
    {
      limiteMs: 170_000,
      alUsar: (u) => {
        uso.llamadas++;
        uso.entrada += u.entrada;
        uso.salida += u.salida;
      },
    },
  );
  const segundos = (Date.now() - tC) / 1000;
  console.log(`\nÍndice maestro: ${segundos.toFixed(0)} s · ${uso.llamadas} llamadas · ${uso.entrada} tok entrada · ${uso.salida} tok salida`);
  for (const c of contraste.cobertura) {
    console.log(`  · ${c.nombre}: ${c.clausulas} cláusula(s) · ${c.leidos} precedentes leídos · ${c.hallazgos} hallazgo(s)${c.error ? ` · ERROR ${c.error}` : ''}`);
  }
  ok(segundos <= 175, 'termina dentro del límite');
  ok(contraste.controles.length === 60 && contraste.controles.every((c) => c?.estado && c.motivo), 'los 60 controles tienen estado y motivo');
  const sinEvaluar = contraste.controles.filter((c) => c.estado === 'no_evaluado');
  ok(contraste.cobertura.every((c) => !c.error), 'ningún grupo falló');
  ok(sinEvaluar.length <= 2, `${sinEvaluar.length} control(es) sin evaluar${sinEvaluar.length ? `: ${sinEvaluar.map((c) => c.id).join(', ')}` : ''}`);
  ok(contraste.cobertura.some((c) => c.tema === 'penalidades' && c.leidos > 0), 'penalidades se contrasta con documentos de la biblioteca');
  ok(contraste.controles.filter((c) => c.estado === 'no_verificable').every((c) => c.falta), '«No verificable» siempre dice qué documento falta');
  const conCita = contraste.hallazgos.filter((h) => (h.fuentes ?? []).length > 0).length;
  console.log(`Hallazgos del índice con precedentes del juez: ${conCita}/${contraste.hallazgos.length}`);
  ok(contraste.hallazgos.every((h) => h.ubicacion_detalle && Object.values(h.ubicacion_detalle).every((v) => v.trim())), 'ubicación del índice completa');
  ok(contraste.hallazgos.every((h) => controlPorId(h.control)), 'todos los hallazgos del índice tienen control');
  ok(
    !contraste.hallazgos.some((h) => /nul[oa]s? de pleno derecho|insubsanable|(?:es|son|resulta) nul[oa]s?\b/i.test(`${h.titulo} ${h.descripcion} ${h.recomendacion}`)),
    'ningún hallazgo declara la nulidad',
  );

  // ── Lectura de conjunto (César, 14/12/2026) ──
  const tL = Date.now();
  const conjunto = await leerEnConjunto(
    texto,
    { regimen: REGIMEN, objeto: OBJETO, conPaginas: true, ilegibles, transcritas },
    { limiteMs: 150_000, alUsar: (u) => console.log(`  conjunto: ${u.entrada} tok entrada · ${u.salida} tok salida`) },
  );
  console.log(`Lectura de conjunto: ${((Date.now() - tL) / 1000).toFixed(0)} s`);
  ok(conjunto.fallidas.length === 0, `${conjunto.hallazgos.length} observaciones de conjunto, ninguna parte falló`);

  const acreditada = await conLaAcreditacion(db, sumarConjunto(fusionarConElContraste(a, contraste), conjunto.hallazgos), texto);
  const conSistema = await conLlaveEnMano(db, acreditada, texto, denominacionPorRotulo(texto) ?? acreditada.denominacion ?? '');
  const fusionada = await conPersonalYGarantia(db, conSistema, texto);
  console.log(`Fusión: ${a.hallazgos.length} del auditor + ${contraste.hallazgos.length} del índice + ${conjunto.hallazgos.length} de conjunto → ${fusionada.hallazgos.length}`);

  // ── Biblioteca ──
  const t1 = Date.now();
  const reforzada = await reforzarAuditoria(db, texto, fusionada, undefined, 110_000);
  if (process.env.GUARDAR) writeFileSync(process.env.GUARDAR, JSON.stringify({ conjunto, contraste, reforzada }, null, 1));
  const conFuentes = reforzada.hallazgos.filter((h) =>
    (h.fundamento_normativo ?? []).some((f) => /resoluci|pronunciamiento|opini|acuerdo|tribunal/i.test(`${f.norma} ${f.articulo ?? ''}`)),
  ).length;
  console.log(`\nBiblioteca: ${((Date.now() - t1) / 1000).toFixed(0)} s`);
  // Lo que se demuestra con el propio documento no busca precedentes.
  const conBusqueda = reforzada.hallazgos.filter((h) => !h.sin_precedentes).length;
  ok(conFuentes >= conBusqueda * 0.4, `${conFuentes}/${conBusqueda} hallazgos con precedentes de la biblioteca`);
  ok(
    reforzada.hallazgos.every((h) => !h.control || ['con_observacion', 'omitido'].includes(reforzada.controles?.find((c) => c.id === h.control)?.estado ?? '')),
    'ningún control con observaciones queda como conforme',
  );
  const totalS = lecturaS + Math.max((t0Fin - t0) / 1000, segundos) + (Date.now() - t1) / 1000;
  console.log(`Tiempo total estimado: ${totalS.toFixed(0)} s (el auditor y el índice van en paralelo; falta el resumen, hasta 15 s)`);
  ok(totalS <= 270, 'cabe en los 300 s de la ruta, con margen');
  const sinComprobar = reforzada.hallazgos.flatMap((h) =>
    (h.fundamento_normativo ?? [])
      // Las filas con criterio vienen de la biblioteca, que comprueba su artículo.
      .filter((f) => !f.articulo || f.articulo.length <= 60)
      .map((f) => (f.articulo ? `${f.articulo} de ${f.norma}` : f.norma))
      .filter((t) => articulosCitados(t).length > 0 && !citaComprobada(t, REGIMEN)),
  );
  ok(sinComprobar.length === 0, `ningún artículo sin comprobar en el marco normativo${sinComprobar.length ? `: ${sinComprobar.join(' | ')}` : ''}`);
  const enElTexto = reforzada.hallazgos.flatMap((h) =>
    `${h.descripcion} ${h.recomendacion}`.split(/(?<=\.)\s+(?=[A-ZÁÉÍÓÚ])/).filter((t) => articulosCitados(t).length > 0 && !citaComprobada(t, REGIMEN)).map((t) => `${h.control}: ${t.slice(0, 140)}`),
  );
  console.log(`Artículos sin comprobar dentro de los textos: ${enElTexto.length}${enElTexto.length ? `\n  - ${enElTexto.join('\n  - ')}` : ''}`);

  const precedentes = reforzada.hallazgos.flatMap((h) => (h.fundamento_normativo ?? []).filter((f) => (f.articulo?.length ?? 0) > 60));
  ok(precedentes.every((f) => /Texto citado: «.+»/.test(f.articulo!)), `las ${precedentes.length} citas de la biblioteca traen su frase textual comprobada`);
  // Las respuestas de César (diciembre de 2026).
  const omisiones = reforzada.hallazgos.filter((h) => h.extracto_literal.startsWith('(omisión)'));
  ok(omisiones.every((h) => h.omision && h.fundamento_normativo?.[0]?.norma === h.omision.sustento), `${omisiones.length} omisión(es), todas de un contenido exigible y con su norma: ${omisiones.map((h) => h.omision?.id).join(', ') || 'ninguna'}`);
  const opuestas = [...reforzada.hallazgos, ...(reforzada.controles ?? [])].flatMap((x) => x.discrepancias ?? []);
  ok(opuestas.every((x) => x.criterios.length >= 2 && x.explicacion && !!x.aplicable === !!x.razon), `${opuestas.length} contradicción(es) entre criterios, con los dos a la vista`);
  for (const x of opuestas) console.log(`  ⇄ ${x.punto}\n${x.criterios.map((c) => `     · ${c.numero} (${c.postura}${c.regimenAnterior ? ', Ley 30225' : ''}, ${c.fecha ?? 's/f'}): ${c.sostiene} «${c.cita}»`).join('\n')}\n     → ${x.aplicable ?? 'sin determinar'}${x.razon ? ` por ${x.razon}` : ''}: ${x.explicacion}`);
  if (REGIMEN === 'menor_8uit') {
    ok(reforzada.hallazgos.every((h) => !h.posible_nulidad), 'contrato menor: sin «posible nulidad»');
    const ajenos = reforzada.hallazgos.filter((h) => /bases? est[áa]ndar|estrategia de contrataci[óo]n|art[íi]culo (?:44|70|72|119) /i.test(`${h.descripcion} ${h.recomendacion} ${(h.fundamento_normativo ?? []).filter((f) => !f.articulo || f.articulo.length <= 60).map((f) => f.norma).join(' ')}`));
    ok(ajenos.length === 0, `contrato menor: ninguna observación usa reglas de selección${ajenos.length ? `: ${ajenos.map((h) => `${h.control} ${h.titulo}`).join(' | ')}` : ''}`);
  }
  const viejos = precedentes.filter((f) => /\/OSCE|-TCE-|-20(?:1\d|2[0-4])\//.test(f.norma));
  ok(viejos.every((f) => /30225|r[ée]gimen anterior/i.test(f.articulo!)), `${viejos.length} precedente(s) de la ley anterior, todos con su aviso`);
  const conCodigos = [...reforzada.hallazgos.map((h) => `${h.descripcion} ${h.recomendacion}`), ...(reforzada.controles ?? []).map((c) => c.motivo)].filter((t) => /\b[CF]\d{1,2}\b/.test(t));
  console.log(`Textos con códigos tipo «C1»: ${conCodigos.length}${conCodigos.length ? ` → ${conCodigos[0].slice(0, 160)}` : ''}`);

  console.log('\nEstado de los controles:');
  for (const e of Object.keys(NOMBRE_ESTADO) as EstadoDelControl[]) {
    const lista = (reforzada.controles ?? []).filter((c) => c.estado === e);
    if (lista.length) console.log(`  ${NOMBRE_ESTADO[e]} (${lista.length}): ${lista.map((c) => c.id).join(', ')}`);
  }
  for (const c of (reforzada.controles ?? []).filter((x) => ['conforme', 'omitido', 'no_verificable', 'no_evaluado'].includes(x.estado))) {
    console.log(`  · ${c.id} ${controlPorId(c.id)!.nombre} → ${NOMBRE_ESTADO[c.estado]}: ${c.motivo}${c.falta ? ` [falta: ${c.falta}]` : ''}`);
  }

  console.log('\nMuestra:');
  for (const h of reforzada.hallazgos) {
    console.log(`\n· [${h.severidad}] ${h.control ?? '—'} ${h.titulo} (${h.origen})\n  ${h.ubicacion}\n  Texto: ${h.extracto_literal.slice(0, 160)}\n  Fundamento: ${h.descripcion.slice(0, 300)}\n  Recomendación: ${h.recomendacion.slice(0, 220)}${h.competencia ? `\n  Competencia: ${h.competencia.slice(0, 200)}` : ''}${h.posible_nulidad ? `\n  Posible nulidad: ${JSON.stringify(h.posible_nulidad).slice(0, 300)}` : ''}\n  Solicitud: ${h.solicitud ?? '—'} · claves: ${(h.terminos_clave ?? []).join(', ')}`);
    for (const f of (h.fundamento_normativo ?? []).slice(0, 4)) console.log(`  - ${f.norma}${f.articulo ? ` — ${f.articulo.slice(0, 700)}` : ''}`);
  }
  console.log(fallas ? `\n❌ ${fallas} falla(s)` : '\n✅ todo bien');
  process.exit(fallas ? 1 : 0);
})();

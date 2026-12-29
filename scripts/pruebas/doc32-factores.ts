/**
 * Documento 32 de César, fase 6 (28/12/2026): los factores de evaluación
 * contra los que permite cada formato, y lo administrativo que el OECE
 * corrigió y no habíamos visto. Sin base ni IA; los textos son inventados.
 *
 *   npx tsx scripts/pruebas/doc32-factores.ts
 */
import { readFileSync, readdirSync } from 'node:fs';
import type { CapituloDeLasBases } from '@/lib/evaluacion/bases/capitulos';
import { aplicarReglasFijas } from '@/lib/evaluacion/bases/reglas-fijas';
import {
  defectosDeLosTramos,
  evaluadorDesignado,
  factorPorSuNombre,
  matrizDelFormato,
  tablaDeFactores,
  tramosDePuntaje,
  usaBim,
} from '@/lib/evaluacion/bases/factores-de-evaluacion';
import { sinLoQueCubrenLosControles } from '@/lib/evaluacion/bases/evaluar';
import { rucPosible } from '@/lib/evaluacion/bases/reglas-administrativas';
import { fichaDeLaDuracion, obligacionSinPlazo } from '@/lib/evaluacion/bases/obligaciones-y-listas';
import { plegarConLongitud } from '@/lib/evaluacion/bases/similares-obras';

let fallos = 0;
const ok = (que: string, bien: boolean, detalle?: unknown) => {
  if (!bien) fallos++;
  console.log(`${bien ? '✅' : '❌'} ${que}${bien || detalle === undefined ? '' : ` → ${JSON.stringify(detalle)?.slice(0, 700)}`}`);
};

const DIR = 'src/lib/evaluacion/bases/capitulos';
type DelJson = Array<{ rotulo: string; titulo: string; texto: string }>;
const formato = (id: string): DelJson => JSON.parse(readFileSync(`${DIR}/${id}.json`, 'utf8'));
const evaluacionDe = (id: string) => formato(id).find((c) => /EVALUACI/.test(c.titulo))?.texto ?? '';

const RELLENO = 'La prestación se ejecuta en la sede de la entidad, en días hábiles, con el personal que el contratista designe para ello. '.repeat(14);

/** Unas bases armadas: cada capítulo con su texto y los anexos detrás. */
function bases(id: string, o: { c1?: string; c2?: string; c3?: string; c4: string; anexos?: string }) {
  const partes: Array<[number, string, string, string]> = [
    [1, 'CAPÍTULO I', 'GENERALIDADES', o.c1 ?? 'Objeto de la convocatoria.'],
    [2, 'CAPÍTULO II', 'DEL PROCEDIMIENTO DE SELECCIÓN', o.c2 ?? 'Requisitos para perfeccionar el contrato. Garantía de fiel cumplimiento.'],
    [3, 'CAPÍTULO III', 'REQUERIMIENTO', `${o.c3 ?? ''}\n${RELLENO}`],
    [4, 'CAPÍTULO IV', 'FACTORES DE EVALUACIÓN', o.c4],
  ];
  let texto = '';
  const capitulos: CapituloDeLasBases[] = [];
  for (const [numero, rotulo, titulo, cuerpo] of partes) {
    texto += `\n${rotulo}\n${titulo}\n`;
    capitulos.push({ numero, rotulo, titulo, estandar: numero === 4 ? evaluacionDe(id) : 'x', bases: cuerpo, desde: texto.length });
    texto += cuerpo;
  }
  texto += `\n${o.anexos ?? ''}`;
  const r = aplicarReglasFijas({ texto, capitulos, estandarId: id });
  return { ...r, texto, estandar: evaluacionDe(id), ids: r.hallazgos.map((h) => h.id), de: (x: string) => r.hallazgos.find((h) => h.id.startsWith(x)) };
}
const cuadro = (filas: Array<[string, string]>, total = 100) =>
  `\nCUADRO RESUMEN FACTORES DE EVALUACIÓN\nFACTORES DE EVALUACIÓN\nPUNTAJE\n${filas.map(([n, p], i) => `${String.fromCharCode(65 + i)}. ${n}\n${p}`).join('\n')}\nPUNTAJE TOTAL\n${total} puntos\n`;
const factor = (nombre: string, evaluacion: string) => `${nombre}\nPUNTAJE / METODOLOGÍA PARA SU ASIGNACIÓN\nEvaluación:\n${evaluacion}\n`;

console.log('\n── La matriz sale del propio formato ──');
{
  const m = (id: string) => new Map(matrizDelFormato(evaluacionDe(id)).map((f) => [f.clave, f]));
  const lp = m('be-1');
  ok('en bienes, la oferta económica es obligatoria y las sostenibilidades llegan a 5', lp.get('oferta_economica')?.caracter === 'obligatorio' && lp.get('social')?.maximo === 5 && lp.get('ambiental')?.maximo === 5);
  ok('en bienes no hay factor de personal clave ni de riesgos', !lp.has('experiencia_personal') && !lp.has('riesgos'));
  const pvl = m('be-3');
  ok('en el Vaso de Leche, los cuatro factores de la ley son obligatorios', (['valores_nutricionales', 'procesamiento', 'componentes_nacionales', 'preferencia'] as const).every((k) => pvl.get(k)?.caracter === 'obligatorio'));
  const obras = m('be-5');
  ok('en obras, riesgos, planificación, tecnología y mejoras son del jurado', (['riesgos', 'planificacion', 'tecnologia', 'mejoras'] as const).every((k) => obras.get(k)?.evaluador === 'jurado'));
  ok('en obras, el BEP es obligatorio solo si se usa BIM', obras.get('bim')?.caracter === 'si_usa_bim');
  ok('en consultoría en general, la planificación la evalúa también un comité', m('be-10').get('planificacion')?.evaluador === 'cualquiera');
  ok('solo la consultoría de obra trae monitoreo y control', m('be-12').has('monitoreo') && !m('be-5').has('monitoreo'));
  const expertos = m('be-16');
  ok('en expertos, los tres obligatorios traen su mínimo', expertos.get('casos_practicos')?.minimo === 20 && expertos.get('entrevista')?.minimo === 20 && expertos.get('experiencia_postor')?.minimo === 25);
  ok('«Capacitaciones del postor» no se lee como la capacitación a la entidad', !expertos.has('capacitacion_entidad'));
  ok('la subasta y la comparación de precios no traen cuadro', matrizDelFormato(evaluacionDe('be-17')).length === 0);
  ok('«Metodología para su asignación» no es la metodología propuesta', factorPorSuNombre('METODOLOGÍA PARA SU ASIGNACIÓN') === null && factorPorSuNombre('METODOLOGÍA PROPUESTA') === 'metodologia');
}

console.log('\n── Factores que no van, topes y número mínimo ──');
{
  const b = bases('be-1', { c4: cuadro([['OFERTA ECONÓMICA', '40 puntos'], ['PLAZO DE ENTREGA', '40 puntos'], ['GESTIÓN DE RIESGOS', '20 puntos']]) });
  ok('un factor de obras en una compra de bienes: no permitido', b.de('regla-factor-no-permitido')?.severidad === 'critico' && b.ids.includes('regla-factor-no-permitido-riesgos'), b.ids);
  const t = tablaDeFactores({ cuadro: b.cuadro, estandar: b.estandar, hallazgos: b.hallazgos, revisado: true });
  ok('la tabla lo dice y deja conforme lo demás', t.find((f) => /RIESGOS/.test(f.nombre))?.resultado === 'Factor no permitido' && t.find((f) => /PLAZO/.test(f.nombre))?.resultado === 'Conforme', t);
  ok('sin la revisión del capítulo no se dice «Conforme»', tablaDeFactores({ cuadro: b.cuadro, estandar: b.estandar, hallazgos: b.hallazgos, revisado: false }).every((f) => f.resultado !== 'Conforme'));
}
{
  const b = bases('be-1', { c4: cuadro([['OFERTA ECONÓMICA', '40 puntos'], ['PLAZO DE ENTREGA', '45 puntos'], ['SOSTENIBILIDAD SOCIAL', '15 puntos']]) });
  ok('sostenibilidad social con 15 puntos: el máximo es 5', /15 puntos y el máximo es 5/.test(b.de('regla-tope-del-factor')?.titulo ?? ''), b.ids);
  ok('los topes justos no se observan', !bases('be-1', { c4: cuadro([['OFERTA ECONÓMICA', '40 puntos'], ['PLAZO DE ENTREGA', '55 puntos'], ['SOSTENIBILIDAD SOCIAL', '5 puntos']]) }).ids.some((i) => /tope|no-permitido/.test(i)));
}
{
  const mejoras = (n: number) => bases('be-1', { c4: factor('H. MEJORAS A LAS ESPECIFICACIONES TÉCNICAS', `Mejora 1: ${n} puntos\nMejora 2: 5 puntos`) + cuadro([['OFERTA ECONÓMICA', '40 puntos'], ['PLAZO DE ENTREGA', '40 puntos'], ['MEJORAS A LAS ESPECIFICACIONES TÉCNICAS', '20 puntos']]) });
  ok('una mejora de 15 puntos pasa el máximo de 10', mejoras(15).ids.includes('regla-tope-de-cada-mejora') && !mejoras(10).ids.includes('regla-tope-de-cada-mejora'));
}
ok('en obras, un solo factor facultativo: se exigen dos', bases('be-5', { c4: cuadro([['EXPERIENCIA ADICIONAL DEL POSTOR EN LA ESPECIALIDAD', '100 puntos']]) }).ids.includes('regla-minimo-de-factores'));

{
  const b = bases('be-1', { c4: factor('C. GESTIÓN DE RIESGOS', 'Se evalúa la propuesta para mitigar los riesgos.') + cuadro([['OFERTA ECONÓMICA', '40 puntos'], ['PLAZO DE ENTREGA', '40 puntos'], ['GESTIÓN DE RIESGOS', '20 puntos']]) });
  const queda = sinLoQueCubrenLosControles(
    [{ titulo: 'Inclusión de un factor no previsto en las bases estándar', analisis: 'El formato no lo contempla.', enLasBases: 'GESTIÓN DE RIESGOS\nPUNTAJE / METODOLOGÍA PARA SU ASIGNACIÓN' }] as never,
    b.tramos,
    b.texto,
  );
  ok('lo que el modelo dice citando el desarrollo no repite la regla del cuadro', queda.length === 0, b.tramos);
}

console.log('\n── Quién evalúa y la guía de puntuación ──');
{
  const filas: Array<[string, string]> = [['EXPERIENCIA ESPECÍFICA ADICIONAL DEL PERSONAL CLAVE', '75 puntos'], ['GESTIÓN DE RIESGOS', '25 puntos']];
  const conQuien = (c1: string, guia = '') => bases('be-5', { c1, c4: guia + cuadro(filas) });
  const comite = conQuien('El procedimiento está a cargo de un comité.');
  ok('comité y gestión de riesgos: evaluador incompatible, con su pronunciamiento', comite.de('regla-evaluador-incompatible')?.severidad === 'critico' && !!comite.precedentes.get('regla-evaluador-incompatible')?.some((p) => /294-2026/.test(p.numero)), comite.ids);
  const nadie = conQuien('Objeto de la convocatoria.');
  ok('si no dicen quién evalúa, se consulta y no se concluye', nadie.de('regla-evaluador-no-identificado')?.paraElProveedor.tipo === 'consulta' && !nadie.ids.includes('regla-evaluador-incompatible'), nadie.ids);
  const jurado = conQuien('Tipo de evaluador: jurado.');
  ok('con jurado no se observa al evaluador', !jurado.ids.some((i) => /evaluador/.test(i)), jurado.ids);
  ok('falta la guía de puntuación', jurado.ids.includes('regla-guia-de-puntuacion'));
  ok('con la guía y sus niveles, no falta', !conQuien('Tipo de evaluador: jurado.', 'GUÍA DE PUNTUACIÓN\nNivel de solidez\n100 %: excelente\n75 %: buena\n50 %: regular\n25 %: débil\n0 %: no presenta\n').ids.includes('regla-guia-de-puntuacion'));
  ok('«pueden ser oficial de compra, comité o jurado, según corresponda» no designa a nadie', evaluadorDesignado('Los evaluadores a cargo del procedimiento pueden ser oficial de compra, comité o jurado, según corresponda.') === null);
  ok('un correo «al comité de selección» tampoco', evaluadorDesignado('La visita se pide por correo, previa solicitud al comité de selección.') === null);
  ok('si nombran a los dos, no se sabe', evaluadorDesignado('Evaluador: comité. En otra parte, evaluador: jurado.') === null);
}

console.log('\n── BIM ──');
{
  const filas: Array<[string, string]> = [['EXPERIENCIA ESPECÍFICA ADICIONAL DEL PERSONAL CLAVE', '60 puntos'], ['EXPERIENCIA ADICIONAL DEL POSTOR EN LA ESPECIALIDAD', '40 puntos']];
  const b = bases('be-5', { c3: 'La ejecución se desarrollará con uso de la metodología BIM y sus requisitos de intercambio de información.', c4: cuadro(filas) });
  ok('se usa BIM y falta el BEP: obligatorio omitido', b.de('regla-bim-omitido')?.severidad === 'critico', b.ids);
  const t = tablaDeFactores({ cuadro: b.cuadro, estandar: b.estandar, hallazgos: b.hallazgos, revisado: true });
  ok('la tabla lo suma como fila', t.some((f) => f.resultado === 'Factor obligatorio omitido' && f.puntos === null), t);
  ok('sin BIM no se pide', !bases('be-5', { c4: cuadro(filas) }).ids.includes('regla-bim-omitido'));
  ok('la nota «consignar si se va a emplear BIM» no dice que se use', usaBim(plegarConLongitud('[CONSIGNAR SI SE VA A EMPLEAR LA METODOLOGÍA BIM]')).si === null);
  ok('«no se empleará la metodología BIM» es un no', usaBim(plegarConLongitud('En la presente obra no se empleará la metodología BIM.')).no);
  ok('BEP sin BIM en el requerimiento: consulta', bases('be-5', { c4: cuadro([...filas.slice(0, 1), ['PLAN DE EJECUCIÓN BIM', '40 puntos']]) }).de('regla-bim-sin-uso')?.paraElProveedor.tipo === 'consulta');
}

console.log('\n── Los tramos ──');
{
  const t = tramosDePuntaje('De 45 hasta 50 días calendario: 35 puntos\nDe [51] hasta [55] días calendario: [30] puntos\nMás de 38 hasta 40, meses: 15 puntos\nMás de tres (3) años: 10 puntos\nDe [31] hasta MÁS días calendario: [01] puntos');
  ok('lee las formas del formato, con corchetes, comas y letras', t.length === 5 && t[1].desde === 51 && t[1].puntos === 30 && t[2].unidad === 'meses' && t[2].sinElDesde && t[3].desde === 3 && t[4].hasta === null, t);
  const d = (x: string, min: number | null, plazo: boolean) => defectosDeLosTramos(tramosDePuntaje(x), min, plazo).map((y) => y.tipo);
  ok('plazo de 120 días con el último tramo hasta 110: queda un vacío (199-2026)', d('De 80 hasta 95 días: 20 puntos. De 96 hasta 110 días: 10 puntos.', 120, true).join() === 'sin_puntaje');
  ok('hasta 119 está bien', d('De 80 hasta 95 días: 20 puntos. De 96 hasta 119 días: 10 puntos.', 120, true).length === 0);
  ok('puntuar el plazo máximo no mejora nada', d('De 90 hasta 120 días: 10 puntos.', 120, true).join() === 'premia_el_minimo');
  ok('un día en dos tramos', d('De 10 hasta 20 días: 20 puntos. De 20 hasta 29 días: 10 puntos.', 30, true).join() === 'superpuestos');
  ok('días sin tramo', d('De 10 hasta 15 días: 20 puntos. De 20 hasta 29 días: 10 puntos.', 30, true).join() === 'hueco');
  ok('«más de 2 hasta 3» y «más de 3», con mínimo 2: bien', d('Más de 3 años: 35 puntos. Más de 2 hasta 3 años: 25 puntos.', 2, false).length === 0);
  ok('«más de 1» con mínimo 2 premia lo ya exigido', d('Más de 3 años: 35 puntos. Más de 1 hasta 3 años: 25 puntos.', 2, false).join() === 'premia_el_minimo');
  ok('«desde 4 años» con mínimo 3 cuenta un año entero: bien', d('De 4 a 5 años: 10 puntos. De 6 a más años: 20 puntos.', 3, false).length === 0);
  ok('dos horas exigidas y puntaje desde «más de 3» (729-2026)', d('Más de 5 horas: 10 puntos. Más de 3 hasta 5 horas: 5 puntos.', 2, false).join() === 'sin_puntaje');
  ok('sin el dato del requerimiento no se afirma', d('De 80 hasta 110 días: 10 puntos.', null, true).length === 0);

  const filas: Array<[string, string]> = [['OFERTA ECONÓMICA', '40 puntos'], ['PLAZO DE ENTREGA', '60 puntos']];
  const conPlazo = (linea: string) =>
    bases('be-1', { c3: 'PLAZO DE ENTREGA\nLos bienes se entregan en el plazo de entrega de treinta (30) días calendario.', c4: factor('B. PLAZO DE ENTREGA', `De 10 hasta 20 días calendario: 60 puntos\nDe 21 hasta 29 días calendario: 30 puntos\nPlazo máximo previsto en el requerimiento: ${linea} puntos`) + cuadro(filas) });
  ok('la línea del plazo máximo vale 0 en el formato: con 5 se observa', /vale 0 puntos/.test(conPlazo('[05]').de('regla-tramos-plazo_entrega')?.analisis ?? ''), conPlazo('[05]').ids);
  ok('con 0 y tramos completos, limpio', !conPlazo('[0]').ids.some((i) => /tramos/.test(i)), conPlazo('[0]').hallazgos.map((h) => h.analisis));
  const garantia = bases('be-1', { c4: factor('F. GARANTÍA COMERCIAL DEL POSTOR', 'Más de 24 meses: 60 puntos\nMás de 12 hasta 24 meses: 30 puntos') + cuadro([['OFERTA ECONÓMICA', '40 puntos'], ['GARANTÍA COMERCIAL DEL POSTOR', '60 puntos']]) });
  ok('se puntúa la garantía y el requerimiento no fija el mínimo', garantia.ids.includes('regla-garantia-sin-minimo'), garantia.ids);
  const maestria = bases('be-1', { c4: factor('G. CAPACITACIÓN AL PERSONAL DE LA ENTIDAD CONTRATANTE', 'El capacitador debe contar con maestría en la materia. Más de 4 horas: 60 puntos') + cuadro([['OFERTA ECONÓMICA', '40 puntos'], ['CAPACITACIÓN AL PERSONAL DE LA ENTIDAD CONTRATANTE', '60 puntos']]) });
  ok('al capacitador no se le pide maestría', maestria.ids.includes('regla-perfil-del-capacitador'), maestria.ids);
}

console.log('\n── Lo administrativo ──');
{
  const c4 = cuadro([['OFERTA ECONÓMICA', '40 puntos'], ['PLAZO DE ENTREGA', '60 puntos']]);
  ok('certificado médico sin decir cuándo se presenta', bases('be-1', { c3: 'El personal deberá presentar certificado médico ocupacional.', c4 }).ids.includes('regla-sst-sin-momento'));
  const alInicio = bases('be-1', { c3: 'El personal deberá presentar certificado médico ocupacional antes del inicio del servicio.', c4 }).ids;
  ok('«antes del inicio» dice cuándo, pero no basta (César, 29/12/2026)', !alInicio.includes('regla-sst-sin-momento') && alInicio.includes('regla-sst-al-inicio'));
  ok('en lista, con el momento en el rótulo', bases('be-1', { c3: 'El contratista antes del inicio efectivo del servicio deberá presentar los siguientes documentos: registros de entrega de equipos de protección personal; plan anual de seguridad y salud en el trabajo.', c4 }).ids.includes('regla-sst-al-inicio'));
  ok('para el perfeccionamiento: nada que decir', !bases('be-1', { c3: 'El contratista deberá presentar el certificado médico ocupacional para el perfeccionamiento del contrato, antes del inicio del servicio.', c4 }).ids.some((x) => /sst/.test(x)));
  ok('lo de cada mes no es un documento de entrada', !bases('be-1', { c3: 'El contratista deberá presentar los registros de capacitación en seguridad cada mes, antes del inicio de las labores.', c4 }).ids.some((x) => /sst/.test(x)));
  ok('la póliza SCTR antes del inicio no se observa', !bases('be-1', { c3: 'El contratista deberá presentar la póliza de SCTR antes del inicio del servicio.', c4 }).ids.some((x) => /sst/.test(x)));

  ok('sin presentarlo no se ingresa: el momento es el ingreso', !bases('be-1', { c3: 'No se permitirá el ingreso del personal que no presente la constancia de SCTR vigente.', c4 }).ids.includes('regla-sst-sin-momento'));
  ok('la oración de al lado, con sus plazos, no lo salva', bases('be-1', { c3: 'La visita se hace en dos (2) horas. El personal deberá presentar certificado médico ocupacional.', c4 }).ids.includes('regla-sst-sin-momento'));

  const ANEXO = 'ANEXO Nº 6\nPRECIO DE LA OFERTA\nEs grato dirigirme a usted, para hacer de su conocimiento que mi oferta es la siguiente:\nCONCEPTO\nPRECIO TOTAL\n';
  const c3 = 'PRESTACIONES ACCESORIAS\nLa prestación accesoria comprende el mantenimiento preventivo de los equipos por dos años.';
  const acc = bases('be-1', { c3, c4, anexos: ANEXO });
  ok('accesorias sin garantía ni monto separado', /sin su garantía ni su monto separado/.test(acc.de('regla-prestaciones-accesorias')?.titulo ?? ''), acc.hallazgos.map((h) => h.titulo));
  ok('con las dos cosas, nada', !bases('be-1', { c2: 'Garantía de fiel cumplimiento por prestaciones accesorias.', c3, c4, anexos: `${ANEXO}El postor debe detallar el monto de la prestación principal y las prestaciones accesorias.` }).ids.includes('regla-prestaciones-accesorias'));
  ok('«no aplica» y a la vez una capacitación con horas: consulta', bases('be-1', { c3: 'Prestaciones accesorias: No aplica.\nEl contratista brindará capacitación al personal de la entidad por 4 horas.', c4 }).de('regla-prestaciones-accesorias')?.paraElProveedor.tipo === 'consulta');

  const ruc = (n: string) => bases('be-1', { c3: `Instituciones arbitrales: 1. Cámara de Comercio de Lima, RUC ${n}.`, c4 });
  ok('RUC equivocado de una institución arbitral', ruc('20204736732').ids.includes('regla-ruc-del-centro-de-arbitraje') && !ruc('20101266819').ids.includes('regla-ruc-del-centro-de-arbitraje'));
  ok('el dígito de control de los tres RUC es correcto', ['20101266819', '20155945860', '20154531921'].every(rucPosible) && !rucPosible('20101266818'));

  const sinLlenar = bases('be-1', { c4, anexos: 'ANEXO Nº 15\n[LA ENTIDAD CONTRATANTE DEBE CONSIGNAR LA INFORMACIÓN QUE REQUIERA DEL PROVEEDOR]\nEl que suscribe, [CONSIGNAR NOMBRE Y APELLIDOS].' });
  ok('lo que la Entidad no llenó en los anexos', sinLlenar.de('regla-anexos-por-llenar')?.severidad === 'medio' && sinLlenar.de('regla-anexos-por-llenar')?.capitulo === 'ANEXOS' && sinLlenar.de('regla-anexos-por-llenar')?.seccion === 'Específica', sinLlenar.ids);
  ok('los campos del postor quedan en blanco, y está bien', !bases('be-1', { c4, anexos: 'ANEXO Nº 1\nEl que suscribe, [CONSIGNAR NOMBRE Y APELLIDOS], postor.' }).ids.includes('regla-anexos-por-llenar'));

  const dos = obligacionSinPlazo('El contratista guarda confidencialidad por cinco (5) años desde la conformidad.\nCLÁUSULA NOVENA\nLa obligación de confidencialidad se mantiene por diez (10) años desde la conformidad.');
  ok('la confidencialidad con dos plazos', dos?.nota?.distintos?.join() === '5 años,10 años' && /dos plazos distintos/.test(fichaDeLaDuracion(dos!, 'Las bases', false).titulo), dos);
  ok('un mismo plazo dicho dos veces no se observa', obligacionSinPlazo('Confidencialidad por cinco (5) años.\nLa confidencialidad rige por 60 meses.') === null);
  ok('la garantía no es el plazo de la confidencialidad', obligacionSinPlazo('Confidencialidad por cinco (5) años.\nLa confidencialidad es obligatoria y la garantía comercial es de 12 meses.') === null);
}

console.log('\n── Los formatos oficiales quedan limpios ──');
for (const archivo of readdirSync(DIR).filter((f) => /^be-\d+\.json$/.test(f))) {
  const id = archivo.replace('.json', '');
  const caps = formato(id);
  let texto = '';
  const capitulos: CapituloDeLasBases[] = [];
  for (const c of caps) {
    texto += `\n${c.rotulo}\n${c.titulo}\n`;
    const n = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6 }[c.rotulo.match(/^CAPÍTULO\s+([IVX]+)$/)?.[1] as 'I'];
    if (n) capitulos.push({ numero: n, rotulo: c.rotulo, titulo: c.titulo, estandar: c.texto, bases: c.texto, desde: texto.length });
    texto += c.texto;
  }
  const mias = aplicarReglasFijas({ texto, capitulos, estandarId: id }).hallazgos.filter((h) => /factor-no-permitido|tope-del|cada-mejora|evaluador|guia|minimo-de-factores|bim|cuadro-y|repetido|tramos|capacitador|garantia-sin|mitad|adicional-excesiva|leche-en|sst|accesorias|ruc/.test(h.id));
  if (mias.length) ok(`${id} sin falsas alarmas`, false, mias.map((h) => `${h.id}: ${h.enLasBases.slice(0, 120)}`));
}
ok('ninguna de las reglas nuevas salta con el texto oficial', fallos === 0);

console.log(fallos ? `\n❌ ${fallos} fallaron` : '\n✅ Todo en orden');
process.exit(fallos ? 1 : 0);

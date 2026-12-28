/**
 * El Word de observaciones y el anexo del informe, como los pide César en
 * su documento 32 (28/12/2026). Sin base ni IA; los textos son inventados.
 *
 *   npx tsx scripts/pruebas/doc32-word.ts [carpeta donde dejar los .docx]
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import JSZip from 'jszip';
import { todasLasDeLaEvaluacion } from '../../src/lib/evaluacion/requerimiento/elegidas';
import { informeADocx, piezasDelInforme } from '../../src/lib/evaluacion/requerimiento/informe-de-la-dec';
import { apartadosDeLaObservacion, observacionesADocx, piezasDeObservaciones, propuestaVigente, resumenDeFuentes, type ObservacionParaElWord } from '../../src/lib/evaluacion/requerimiento/informe-observaciones';
import { conEdicion, fundamentoCompleto, separarFundamento } from '../../src/lib/evaluacion/requerimiento/observaciones';

let fallos = 0;
const ok = (c: boolean, que: string, detalle?: unknown) => {
  console.log(`${c ? '✅' : '❌'} ${que}`);
  if (!c) {
    fallos++;
    if (detalle !== undefined) console.log('   ', typeof detalle === 'string' ? detalle : JSON.stringify(detalle).slice(0, 900));
  }
};
const NO = 'No corresponde';
const largo = 'El supuesto sanciona el cambio de una persona sin fijar con cuántos días de anticipación se comunica ni quién lo autoriza, de modo que el mismo hecho puede sancionarse o no según el criterio de quien supervisa.';

const obs: ObservacionParaElWord = {
  id: 'a',
  categoria: 'penalidades',
  severidad: 'critico',
  titulo: 'Penalidad sin plazo de comunicación',
  ubicacion: '',
  ubicacion_detalle: { pagina: '9', capitulo: '5. ESPECIFICACIONES TÉCNICAS — CARACTERÍSTICAS DE LOS BIENES A CONTRATAR', numeral: '5.8.1', literal: 'b), ítem 6' },
  extracto_literal: 'Personal (*) cambiado sin previo aviso (**).',
  descripcion: `${largo}\n${largo}`,
  competencia: 'Los proveedores no pueden costear el riesgo',
  posible_nulidad: { disposicion: 'numeral 46.4 del artículo 46 de la Ley', acto: 'La aprobación del requerimiento', incidencia: 'Condiciones imprecisas' },
  recomendacion: 'Precisar el plazo de la comunicación.',
  solicitud: 'precisar',
  fundamento_normativo: [
    { norma: 'Pronunciamiento N° 001-2026/OECE-DSAT', articulo: `Pronunciamiento del OECE: ${'El área usuaria precisa el procedimiento de verificación de cada supuesto. '.repeat(16)}Fin del criterio.` },
    { norma: 'numeral 46.4 del artículo 46 de la Ley N° 32069' },
    { norma: 'Ley N° 32069', articulo: 'artículo 46, numeral 46.4' },
    { norma: 'numeral 119.1 del artículo 119 del Reglamento', articulo: 'Reglamento: las otras penalidades son objetivas y razonables' },
    { norma: 'Reglamento de la Ley N° 32069 (Decreto Supremo N° 009-2025-EF), numeral 119.1' },
    { norma: 'Resolución N° 0002-2026-TCP-S1', articulo: 'Resolución del Tribunal: el supuesto debe poder verificarse' },
  ],
  contraste: undefined,
  mejora: {
    hallazgoId: 'a',
    veredicto: 'decide_area',
    motivo: 'El criterio exige un plazo mínimo de comunicación',
    textoOriginal: 'Personal cambiado sin previo aviso.',
    textoMejorado: 'Personal cambiado sin comunicarlo con [precisar el plazo] días de anticipación.',
    decisionPendiente: 'Con cuántos días de anticipación se comunica el cambio.',
    anclado: true,
    avisos: [{ cita: 'Opinión N° 999-2020/DTN', motivo: 'no está' } as never],
    incluir: false,
  },
};
const simple: ObservacionParaElWord = { ...obs, id: 'b', severidad: 'medio', posible_nulidad: undefined, competencia: undefined, mejora: undefined, extracto_literal: '(omisión) la garantía comercial', titulo: 'Falta la garantía', descripcion: 'No se indica desde cuándo corre.', recomendacion: 'Incorporar el inicio de la garantía.', fundamento_normativo: [], ubicacion_detalle: { pagina: NO, capitulo: NO, numeral: NO, literal: NO } };
const consulta: ObservacionParaElWord = { ...simple, id: 'c', tipo: 'consulta', titulo: 'Sedes', extracto_literal: '', descripcion: '¿En qué sedes se prestará?', recomendacion: '' };

async function main() {
  console.log('── La columna «Observación» ──');
  const aps = apartadosDeLaObservacion(obs);
  const rotulos = aps.map((b) => (b.clase === 'texto' ? b.rotulo : 'Dice y Debe decir'));
  ok(
    rotulos.join(' | ') === 'Texto observado | Observación y consecuencia | Artículo y norma que se vulnera | Posible vicio de nulidad | Comprobado contra la norma | Dice y Debe decir | Decide el área usuaria',
    'los apartados, en el orden de César',
    rotulos,
  );
  const de = (r: string, a = aps) => a.map((b) => (b.clase === 'texto' && b.rotulo === r ? (b.texto ?? '') : '')).join('');
  ok(de('Texto observado') === obs.extracto_literal, 'el texto observado es literal, sin comillas ni «El requerimiento dice»');
  ok(de('Observación y consecuencia').includes(obs.descripcion) && de('Observación y consecuencia').split('\n').pop() === 'Efecto en la competencia: Los proveedores no pueden costear el riesgo.', 'el análisis va entero y el efecto en la competencia en su párrafo');
  const fuentes = de('Artículo y norma que se vulnera').split('\n');
  ok(fuentes.length === 4 && fuentes.some((f) => f.endsWith('Fin del criterio.')), 'cada fuente en su párrafo, con el criterio sin recortar', fuentes.map((f) => f.slice(0, 70)));
  ok(/no declara la nulidad/.test(de('Posible vicio de nulidad')) && de('Posible vicio de nulidad').split('\n').length === 4, 'el posible vicio trae sus cuatro campos y no se declara');
  ok(/Citas pendientes de verificación:\*\* Opinión N° 999-2020/.test(de('Comprobado contra la norma')), 'lo que falta verificar se conserva como tal');
  const sin = apartadosDeLaObservacion(simple).map((b) => (b.clase === 'texto' ? b.rotulo : 'cuadro'));
  ok(sin.join(' | ') === 'Texto observado | Observación y consecuencia | cuadro', 'sin nulidad, normas ni comprobación, esos apartados no salen', sin);

  console.log('\n── La última columna ──');
  const r = resumenDeFuentes(obs);
  ok(r.normas.length === 2 && r.precedentes.length === 2, 'la misma norma escrita de dos formas va una vez, y las normas aparte de los criterios', r);
  const dos = resumenDeFuentes({ ...obs, fundamento_normativo: [{ norma: 'numeral 44.2 del artículo 44 del Reglamento' }, { norma: 'numeral 44.6 del artículo 44 del Reglamento' }, { norma: 'Ley N° 27444', articulo: 'artículo 46' }, { norma: 'Ley N° 32069', articulo: 'artículo 46' }] });
  ok(dos.normas.length === 4, 'dos numerales distintos, o dos leyes, no se juntan', dos.normas);

  console.log('\n── La propuesta vigente ──');
  ok(propuestaVigente(obs)?.debeDecir === obs.mejora!.textoMejorado, 'la corrección generada, aunque no se incluya en la versión mejorada');
  ok(propuestaVigente({ ...obs, propuestaEditada: true })?.debeDecir === obs.recomendacion, 'si el usuario la editó después, manda la suya');
  ok(propuestaVigente({ ...obs, mejora: { ...obs.mejora!, veredicto: 'descartar' } }) === null, 'lo que la norma no respalda no lleva «Debe decir»');
  const resultado = (editadoEn: string) =>
    todasLasDeLaEvaluacion({
      hallazgos: [{ ...obs, mejora: undefined } as never],
      mejora: { generadoEn: '2026-12-28T10:00:00.000Z', origen: 'pdf', mejoras: [obs.mejora!] },
      ediciones: { a: { campos: { recomendacion: 'Lo mío.' }, version: 1, editadoEn, historial: [] } },
    } as never)[0];
  ok(propuestaVigente(resultado('2026-12-28T11:00:00.000Z'))?.debeDecir === 'Lo mío.' && propuestaVigente(resultado('2026-12-28T09:00:00.000Z'))?.debeDecir === obs.mejora!.textoMejorado, 'se compara la fecha de la edición con la de la corrección');

  console.log('\n── Lo que se editó ──');
  const unido = separarFundamento({ descripcion: fundamentoCompleto(obs) });
  ok(unido.descripcion === obs.descripcion && unido.competencia === 'Los proveedores no pueden costear el riesgo.' && unido.nulidad?.acto === 'La aprobación del requerimiento.', 'al editar, competencia y nulidad vuelven a su apartado', unido);
  const editada = conEdicion(obs, { campos: { descripcion: 'Mi análisis. Posible vicio de nulidad: lo verá la autoridad.' }, version: 1, editadoEn: '', historial: [] });
  ok(separarFundamento(editada).descripcion === 'Mi análisis. Posible vicio de nulidad: lo verá la autoridad.', 'lo que ya no se reconoce se queda en el texto');

  console.log('\n── El archivo ──');
  const caratula = { entidad: 'Entidad de Prueba', referencia: 'Memorando N.° 001-2026', fecha: '2026-12-28' };
  const todas = [obs, simple, ...Array.from({ length: 3 }, (_, i) => ({ ...obs, id: `x${i}` })), consulta];
  const piezas = JSON.stringify(piezasDeObservaciones({ denominacion: 'Bien de prueba', observaciones: todas, caratula }));
  ok(!/Sustento fáctico|Sustento jurídico|Solicitud|"rotulo":"Referencia"/.test(piezas), 'no quedan los apartados eliminados');
  ok(/"etiqueta":"Dirigido a","valor":""/.test(piezas), 'el dato que no se conoce queda en blanco y su campo sigue');
  const word = await observacionesADocx({ denominacion: 'Bien de prueba', observaciones: todas, caratula });
  const zip = await JSZip.loadAsync(word);
  const xml = await zip.file('word/document.xml')!.async('string');
  ok(/<w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/.test(xml) && /w:top="850" w:right="850" w:bottom="850" w:left="850"/.test(xml), 'A4 apaisado con 1,5 cm de margen');
  const colores = new Set(Array.from(xml.matchAll(/w:(?:fill|color)="([0-9A-Fa-f]{6})"/g), (m) => m[1]));
  ok([...colores].every((c) => ['CBD6E4', 'E3EBF3', '404040', '000000'].includes(c)), 'solo los colores de la paleta', [...colores]);
  const letras = new Set(Array.from(xml.matchAll(/<w:sz w:val="(\d+)"/g), (m) => m[1]));
  ok([...letras].sort().join() === '20,24', 'Arial 10, y 12 en el título', [...letras]);
  ok(xml.includes('w:lineRule="exact"') && xml.includes('w:after="100"') && xml.includes('w:tblHeader'), 'interlineado exacto, 5 puntos detrás y cabecera que se repite');
  const filas = xml.match(/<w:gridCol w:w="\d+"\/>/g)!.map((g) => Number(/\d+/.exec(g.slice(12))![0]));
  const mayor = filas.findIndex((_, i) => filas.slice(i, i + 7).length === 7 && filas[i] < 600);
  ok(Math.abs(filas.slice(mayor, mayor + 7).reduce((s, a) => s + a, 0) - 15138) < 5, 'las siete columnas suman 26,7 cm', filas.slice(mayor, mayor + 7));
  const pie = await zip.file('word/footer1.xml')!.async('string');
  ok(/Pág\. /.test(pie) && /PAGE/.test(pie) && /SECTIONPAGES/.test(pie), 'al pie, «Pág. X de Y»');

  console.log('\n── El anexo del informe ──');
  const datos = { entidad: caratula.entidad, referencia: caratula.referencia, fecha: caratula.fecha };
  const anexo = piezasDelInforme({ denominacion: 'Bien de prueba', objeto: 'bienes', observaciones: todas, datos }).find((p) => p.clase === 'pliego');
  const pliego = piezasDeObservaciones({ denominacion: 'Bien de prueba', observaciones: todas, caratula }).find((p) => p.clase === 'pliego');
  ok(anexo?.clase === 'pliego' && pliego?.clase === 'pliego' && anexo.titulo[0] === 'ANEXO N.° 1' && JSON.stringify({ ...anexo, titulo: anexo.titulo.slice(1) }) === JSON.stringify(pliego), 'es el mismo documento que se descarga');
  const informe = await informeADocx({ denominacion: 'Bien de prueba', objeto: 'bienes', observaciones: todas, datos });
  const xmlInforme = await (await JSZip.loadAsync(informe)).file('word/document.xml')!.async('string');
  ok(/orient="portrait"/.test(xmlInforme) && /orient="landscape"/.test(xmlInforme) && /pgNumType w:start="1"/.test(xmlInforme), 'el informe va vertical y el anexo apaisado, numerado desde 1');

  if (process.argv[2]) {
    writeFileSync(join(process.argv[2], 'doc32-observaciones.docx'), word);
    writeFileSync(join(process.argv[2], 'doc32-informe.docx'), informe);
  }
  console.log(fallos ? `\n❌ ${fallos} fallos` : '\n✅ Todo bien');
  process.exit(fallos ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

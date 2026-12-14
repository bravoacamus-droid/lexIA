/**
 * Documento 24 de César (14/12/2026): observaciones a la evaluación del
 * requerimiento. Sin red, sin base y sin IA.
 *
 *   npx tsx scripts/pruebas/doc24-requerimiento.ts [carpeta]
 *
 * Con una carpeta, deja ahí los dos Word para mirarlos.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import JSZip from 'jszip';
import { Document, Packer, Paragraph, TextRun } from 'docx';
import { fundamentarConLaBiblioteca } from '../../src/lib/evaluacion/bases/biblioteca';
import type { HallazgoDeAuditoria } from '../../src/lib/evaluacion/auditoria-tdr';
import { consultasDe, leerConsultas } from '../../src/lib/evaluacion/requerimiento/consultas';
import { CamposParcialesZ, CamposZ, DatosDelInformeZ } from '../../src/lib/evaluacion/requerimiento/esquemas';
import { aplicarCambio, crearManual } from '../../src/lib/evaluacion/requerimiento/guardar-observaciones';
import { controlPorId } from '../../src/lib/evaluacion/requerimiento/indice-maestro';
import { informeADocx, piezasDelInforme } from '../../src/lib/evaluacion/requerimiento/informe-de-la-dec';
import { normaVulnerada, observacionesADocx, piezasDeObservaciones } from '../../src/lib/evaluacion/requerimiento/informe-observaciones';
import { conMarcasDePagina, wordPorPaginas } from '../../src/lib/evaluacion/requerimiento/paginas-del-word';
import { parteObservada } from '../../src/lib/evaluacion/requerimiento/parte-observada';
import { segmentarRequerimiento } from '../../src/lib/evaluacion/requerimiento/segmentar';
import { ubicarHallazgo } from '../../src/lib/evaluacion/requerimiento/ubicar-en-el-documento';

let fallos = 0;
const ok = (c: boolean, t: string, extra?: unknown) => {
  console.log(`${c ? '✅' : '❌'} ${t}${c || extra === undefined ? '' : ` → ${JSON.stringify(extra).slice(0, 400)}`}`);
  if (!c) fallos++;
};

const NO = 'No corresponde';
const h = (extra: Partial<HallazgoDeAuditoria>): HallazgoDeAuditoria => ({
  id: 'a',
  categoria: 'penalidades',
  severidad: 'alto',
  titulo: 'Penalidad sin procedimiento de verificación',
  ubicacion: '',
  ubicacion_detalle: { pagina: 'Sin paginación (Word)', capitulo: NO, numeral: NO, literal: NO },
  extracto_literal: 'Por no usar el equipo de protección, 10 % de la UIT por ocurrencia.',
  descripcion: 'No dice cómo se verifica la falta.',
  recomendacion: 'Agregar el procedimiento de verificación.',
  solicitud: 'incorporar',
  ...extra,
});

async function wordDePrueba(conMarcas: boolean): Promise<Buffer> {
  const p = (t: string) => new Paragraph({ children: [new TextRun(t)] });
  const doc = new Document({
    sections: [
      {
        children: [
          p('TÉRMINOS DE REFERENCIA'),
          p('3. ALCANCE DEL SERVICIO'),
          p('3.1. Uniformes'),
          p('Cada operario recibirá lo siguiente:'),
          p('2 pares de guantes de nitrilo'),
          p('@@SALTO@@5. CONDICIONES DE LA CONTRATACIÓN'),
          p('5.8. Otras penalidades'),
          p('a) Por no presentar el informe mensual, 5 % de la UIT.'),
          p('b) Por no usar el equipo de protección, 10 % de la UIT por ocurrencia.'),
        ],
      },
    ],
  });
  const zip = await JSZip.loadAsync(await Packer.toBuffer(doc));
  let xml = await zip.file('word/document.xml')!.async('string');
  xml = xml.replace(/(<w:r>(?:(?!<w:r>).)*?)(<w:t[^>]*>)@@SALTO@@/, conMarcas ? '$1<w:lastRenderedPageBreak/>$2' : '$1$2');
  zip.file('word/document.xml', xml);
  return zip.generateAsync({ type: 'nodebuffer' });
}

async function main() {
  console.log('\n── 3 y 4. La ubicación: página, capítulo, numeral y literal ──');
  const word = await wordPorPaginas(await wordDePrueba(true));
  ok(!word.estimadas && word.paginas.length === 2, 'un Word guardado por Word da sus páginas', { estimadas: word.estimadas, n: word.paginas.length });
  const sinMarcas = await wordPorPaginas(await wordDePrueba(false));
  ok(sinMarcas.estimadas && sinMarcas.paginas.length === 1, 'sin las marcas de Word, se calculan y se dice');
  const clausulas = segmentarRequerimiento(conMarcasDePagina(word.paginas), { conPaginas: true });
  ok(!clausulas.some((c) => /pares/.test(c.numeral) || c.numeral === '2'), '«2 pares de guantes» no es el numeral 2', clausulas.map((c) => c.numeral));
  const u = ubicarHallazgo(h({}), clausulas).ubicacion_detalle!;
  ok(u.pagina === '2' && /^5\.8/.test(u.numeral) && /^b/.test(u.literal) && /CONDICIONES/.test(u.capitulo), 'la cita da página 2, capítulo 5, numeral 5.8 y literal b)', u);
  const omision = h({ extracto_literal: '(omisión) No se indica el plazo.' });
  ok(ubicarHallazgo(omision, clausulas) === omision, 'a una omisión no se le inventa una página');
  const repetida = segmentarRequerimiento('[[PÁGINA 1]]\n4.1. Plazo\nEl plazo es de treinta días calendario.\n[[PÁGINA 2]]\n6.1. Pago\nEl plazo es de treinta días calendario.', { conPaginas: true });
  ok(/Sin pag/.test(ubicarHallazgo(h({ extracto_literal: 'El plazo es de treinta días calendario.' }), repetida).ubicacion_detalle!.pagina), 'si la frase está en dos páginas, no se elige una al azar');

  console.log('\n── 6. El texto observado es solo lo que se observa ──');
  const clausula = 'Requisitos del personal. El servicio contará con un supervisor. El supervisor acreditará quince años de experiencia en hospitales. Se entregarán fotochecks.';
  ok(parteObservada(clausula, 'Experiencia desproporcionada del supervisor: quince años') === 'El supervisor acreditará quince años de experiencia en hospitales.', 'de la cláusula se toma la frase observada', parteObservada(clausula, 'Experiencia desproporcionada del supervisor: quince años'));
  ok(parteObservada('Corto y sin relación.', 'penalidad') === 'Corto y sin relación.', 'si nada coincide, queda la cláusula');

  console.log('\n── 5. «Artículo y norma que se vulnera», con toda la biblioteca ──');
  const conTodo = h({
    fundamento_normativo: [
      { norma: 'Pronunciamiento N° 242-2026/OECE-DSAT', articulo: 'Pronunciamiento del OECE: debe consignar el procedimiento. Dice: «los supuestos y su verificación».' },
      { norma: 'numeral 119.1 del artículo 119 del Reglamento' },
      { norma: 'Informe IVN N° 010-2026', articulo: 'Informe de vicio de nulidad del OECE: la omisión llevó a retrotraer.' },
      { norma: 'Resolución N° 5325-2026-TCP-S6', articulo: 'Resolución del Tribunal: la penalidad tiene que ser objetiva.' },
      { norma: 'Opinión N° 052-2022/DTN', articulo: 'Opinión del OECE: supuestos objetivos, razonables y congruentes.' },
      { norma: 'Ley N° 32069', articulo: 'artículo 5' },
    ],
  });
  ok(
    normaVulnerada(conTodo).split(';\n').join(' | ') ===
      'Ley N° 32069, artículo 5 | numeral 119.1 del artículo 119 del Reglamento | Resolución N° 5325-2026-TCP-S6 | Opinión N° 052-2022/DTN | Pronunciamiento N° 242-2026/OECE-DSAT | Informe IVN N° 010-2026',
    'la columna trae norma y precedentes en el orden de César',
    normaVulnerada(conTodo),
  );
  const buscadas: string[] = [];
  const vueltas: string[][] = [];
  const cliente = {
    rpc: async (_: string, a: { filter_type: string; query_text: string }) => {
      buscadas.push(a.filter_type);
      const n = buscadas.filter((t) => t === a.filter_type).length;
      return {
        data: [1, 2].map((k) => ({ chunk_id: `${a.filter_type}-${n}-${k}`, document_id: `${a.filter_type}-doc-${k === 1 ? 1 : n + 1}`, content: 'La penalidad debe señalar su procedimiento de verificación de manera objetiva y previa.', doc_title: '', doc_type: a.filter_type, doc_number: `${a.filter_type} ${k === 1 ? 1 : n + 1}` })),
        error: null,
      };
    },
    from: () => ({ select: () => ({ in: async () => ({ data: [], error: null }) }) }),
  };
  const problema = { id: 'x', titulo: 'Penalidad sin verificación', texto: 'texto', analisis: 'análisis', norma: 'Ley N° 32069', claves: ['otras penalidades'] };
  const correr = async (norma: string) => {
    buscadas.length = 0;
    vueltas.length = 0;
    return fundamentarConLaBiblioteca(cliente as never, [{ ...problema, norma }], {
      insistir: true,
      exigirCita: true,
      dependencias: {
        embeber: async () => [0],
        elegir: async (_s, p) => {
          vueltas.push([...p.matchAll(/\[(F\d+)\] (\w+) — ([^\n]+)/g)].map((m) => `${m[1]} ${m[3]}`));
          // En la primera vuelta no elige nada; en la segunda, el primero.
          return { texto: JSON.stringify({ observaciones: [{ id: 'x', fuentes: vueltas.length === 1 ? [] : [{ f: 'F1', criterio: 'Exige el procedimiento.', cita: 'La penalidad debe señalar su procedimiento de verificación de manera objetiva y previa' }] }] }), entrada: 0, salida: 0 };
        },
      },
    });
  };
  const fuentes = await correr('Ley N° 32069');
  ok(vueltas.length === 2 && (fuentes.get('x') ?? []).length === 1, 'si solo hay Ley, se busca una segunda vez', { vueltas: vueltas.length, fuentes: fuentes.get('x') });
  ok(!!vueltas[1] && !vueltas[1].some((d) => vueltas[0].some((e) => e.split(' ').slice(1).join(' ') === d.split(' ').slice(1).join(' '))), 'la segunda vez no repite los documentos ya leídos', vueltas);
  ok(!!vueltas[1] && !vueltas[1].some((d) => / ley /.test(d)), 'ni vuelve a traer la Ley');
  await correr('Ley N° 32069; Pronunciamiento N° 242-2026/OECE-DSAT');
  ok(vueltas.length === 1, 'si ya tiene un precedente, no se busca otra vez');

  // Veinte observaciones y poco tiempo: quedaban 18 sin ningún precedente,
  // porque el modelo solo elegía al final (14/12/2026).
  const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const veinte = Array.from({ length: 20 }, (_, i) => ({ ...problema, id: `p${i}` }));
  const conPocoTiempo = await fundamentarConLaBiblioteca({ ...cliente, rpc: async (f: string, a: { filter_type: string; query_text: string }) => (await espera(100), cliente.rpc(f, a)) } as never, veinte, {
    insistir: true,
    exigirCita: true,
    limiteMs: 2_500,
    dependencias: {
      embeber: async () => [0],
      elegir: async (_s, p) => {
        await espera(700);
        return { texto: JSON.stringify({ observaciones: [...p.matchAll(/=== OBSERVACIÓN (p\d+)/g)].map((m) => ({ id: m[1], fuentes: [{ f: 'F3', criterio: 'Exige el procedimiento.', cita: 'La penalidad debe señalar su procedimiento de verificación de manera objetiva y previa' }] })) }), entrada: 0, salida: 0 };
      },
    },
  });
  ok([...conPocoTiempo.values()].filter((f) => f.length).length === 20, 'con veinte observaciones y poco tiempo, todas alcanzan a tener precedentes', [...conPocoTiempo.values()].filter((f) => f.length).length);

  console.log('\n── 7. Las consultas, aparte ──');
  const controles = [
    { id: '1.1.3', estado: 'no_verificable' as const, motivo: 'El número del CMN está en blanco.', falta: 'el número de registro en el CMN', clausulas: 1 },
    { id: '3.7.1', estado: 'no_verificable' as const, motivo: 'No es una omisión del requerimiento: se comprueba en las bases y en el contrato.', falta: 'las bases', clausulas: 0 },
    { id: '2.2.1', estado: 'no_verificable' as const, motivo: 'No aparece en las páginas que se pudieron leer.', falta: 'la página 4', clausulas: 0 },
    { id: '4.2.1', estado: 'conforme' as const, motivo: 'Cumple.', clausulas: 1 },
  ];
  const deEjemplo = consultasDe({ controles, hallazgos: [] });
  ok(deEjemplo.length === 1 && deEjemplo[0].control === '1.1.3' && deEjemplo[0].tipo === 'consulta', 'un control sin verificar es una consulta, salvo lo no leído y lo que va en las bases', deEjemplo.map((q) => q.control));
  ok(/\?$/.test(deEjemplo[0].descripcion) && deEjemplo[0].recomendacion === '', 'termina en una pregunta y no propone una modificación', deEjemplo[0].descripcion);
  const grupo = { controles: [controlPorId('3.4.1')!, controlPorId('5.2.1')!], clausulas, hallazgos: [] as HallazgoDeAuditoria[] };
  const i = clausulas.findIndex((c) => /equipo de protección/.test(c.texto));
  const leidas = leerConsultas(
    [
      { control: '3.4.1', clausula: `C${i + 1}`, titulo: 'Quién verifica el uso del equipo', extracto_literal: 'texto que no está', detalle: 'No se indica quién verifica el uso. ¿Qué unidad lo verificará?' },
      { control: '9.9.9', clausula: null, titulo: 'De otro grupo', extracto_literal: '', detalle: '¿Una consulta de un control que no existe?' },
    ],
    grupo,
  );
  ok(leidas.length === 1 && /equipo de protección/.test(leidas[0].extracto_literal) && leidas[0].ubicacion_detalle!.pagina === '2', 'la del juez trae el texto de la cláusula y su página', leidas);
  ok(consultasDe({ consultas: leidas, hallazgos: [h({ control: '3.4.1' })] }).length === 0, 'lo que ya se observa no se consulta además');
  const campos = { titulo: 'Sedes', severidad: 'bajo', categoria: 'otro', ubicacion_detalle: { pagina: NO, capitulo: NO, numeral: NO, literal: NO }, extracto_literal: '', descripcion: '¿En qué sedes se prestará?', solicitud: 'precisar', recomendacion: '' };
  ok(CamposZ.safeParse({ ...campos, tipo: 'consulta' }).success && !CamposZ.safeParse(campos).success, 'una consulta se guarda sin propuesta; una observación, no');
  ok(CamposParcialesZ.safeParse({ titulo: 'Otro título' }).success && !CamposParcialesZ.safeParse({ recomendacion: '' }).success, 'al editar una observación no se puede borrar lo que se pide');
  const manual = crearManual({ ...campos, tipo: 'consulta' } as never);
  ok(manual.tipo === 'consulta' && manual.origen === 'manual', 'la consulta añadida por el usuario sigue siendo consulta');
  ok(!!aplicarCambio({ controles, hallazgos: [] } as never, deEjemplo[0].id, { descripcion: 'Otra redacción de la consulta' }, undefined), 'se puede editar una consulta que armó el código');

  console.log('\n── El Word de observaciones y consultas ──');
  const con = { ...conTodo, ...ubicarHallazgo(h({}), clausulas), fundamento_normativo: conTodo.fundamento_normativo };
  const piezas = JSON.stringify(piezasDeObservaciones({ denominacion: 'Servicio de limpieza', observaciones: [con, ...leidas, deEjemplo[0]], paginasEstimadas: true }));
  ok(piezas.includes('Texto materia de consulta') && piezas.includes('Detalle de la consulta'), 'las consultas van en su cuadro, con sus nombres');
  ok(!/sin paginaci/i.test(piezas), 'no dice «Sin paginación»');
  ok(piezas.includes('La página se calculó'), 'si la página es calculada, se advierte');
  ok(!JSON.stringify(piezasDeObservaciones({ denominacion: 'x', observaciones: [con] })).includes('consulta'), 'sin consultas elegidas, no hay cuadro de consultas');

  console.log('\n── 8. El proyecto de informe de la DEC ──');
  const informe = piezasDelInforme({ denominacion: 'Servicio de limpieza', objeto: 'servicios', observaciones: [con] });
  const t = JSON.stringify(informe);
  ok(t.includes('INFORME N.° [correlativo]-[año]-[siglas de la entidad y de la DEC]'), 'lo que falta queda entre corchetes, como en el modelo');
  for (const frase of [
    'Remisión de observaciones al requerimiento de servicio de limpieza',
    'la DEC identificó aspectos que requieren corrección, precisión o sustento técnico',
    'se recomienda disponer su traslado a [denominación del área usuaria]',
    'deberá consignar el sustento técnico de su decisión',
    'contenido en los términos de referencia',
    'Adjunto Anexo N.° 1 – Observaciones al requerimiento ([número] páginas).',
  ])
    ok(t.includes(frase), `dice «${frase.slice(0, 70)}…»`);
  ok(!/consulta/i.test(t), 'sin consultas, el informe es el del modelo');
  ok(t.includes('Pronunciamiento N° 242-2026') && !t.includes('Agregar el procedimiento de verificación.') && !/modificaci[óo]n propuesta|propuestas? de modificaci/i.test(t), 'el anexo trae el sustento, y ya no la modificación propuesta (César, 14/12/2026)');
  const datos = { numero: '045', siglas: 'MDX/GM-DEC', dirigidoA: 'Nombre de Prueba', cargoDelDestinatario: 'Gerente Municipal', remitente: 'Otra Persona de Prueba', cargoDelRemitente: 'Jefe de Abastecimiento', entidad: 'Entidad de Prueba', areaUsuaria: 'Departamento de Servicios', referencia: 'Memorando N.° 120-2026-OS', ciudad: 'Lima', fecha: '2026-12-14' };
  ok(DatosDelInformeZ.safeParse(datos).success && !DatosDelInformeZ.safeParse({ fecha: 'hoy' }).success, 'los datos del informe se validan');
  ok(JSON.stringify(piezasDelInforme({ denominacion: 'x', observaciones: [con], datos })).includes('INFORME N.° 045-2026-MDX/GM-DEC'), 'con los datos, el número sale completo');
  ok(JSON.stringify(piezasDelInforme({ denominacion: 'x', observaciones: [con], datos })).includes('traslado al Departamento de Servicios'), 'el área usuaria lleva su artículo');

  const carpeta = process.argv[2];
  const uno = await observacionesADocx({ denominacion: 'Servicio de limpieza', observaciones: [con, ...leidas, deEjemplo[0]], paginasEstimadas: true });
  const dos = await informeADocx({ denominacion: 'Servicio de limpieza de la sede central', objeto: 'servicios', observaciones: [con, omision, ...leidas], datos });
  ok(uno.length > 5000 && dos.length > 5000, 'los dos Word se generan');
  if (carpeta) {
    writeFileSync(join(carpeta, 'observaciones.docx'), uno);
    writeFileSync(join(carpeta, 'informe.docx'), dos);
  }

  console.log(fallos ? `\n❌ ${fallos} fallos` : '\n✅ Todo bien');
  process.exit(fallos ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

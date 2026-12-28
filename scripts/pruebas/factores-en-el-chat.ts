/**
 * Los factores de evaluación y requisitos de calificación por su nombre en el
 * chat y la voz (`lib/ai/factores-y-requisitos.ts`). Sin red ni base: las bases
 * son sintéticas, con la forma de las bases estándar.
 *
 *   npx tsx scripts/pruebas/factores-en-el-chat.ts
 */
import { apartadoDelRequisito, avisoDelRequisito, pideElRequisitoEntero, requisitoDeLaPregunta, requisitoEnLasBases } from '../../src/lib/ai/factores-y-requisitos';
import { buscarFuentesDelTema, completarTema, siNombraElRequisito } from '../../src/lib/ai/fuentes-del-tema';

let fallas = 0;
const ok = (c: boolean, q: string, v?: unknown) => {
  console.log(`${c ? '✅' : '❌'} ${q}${c || v === undefined ? '' : ` → ${JSON.stringify(v)}`}`);
  if (!c) fallas++;
};

const termino = (q: string) => requisitoDeLaPregunta(q)?.termino ?? null;
const larga = (n: string) => `Actúa como un especialista en contrataciones públicas, y quiero que me indiques todos los casos respecto de ${n}, dentro de la Etapa de EVALUACIÓN TÉCNICA de Ofertas de bienes, servicios, consultoría de obras y ejecución de obras.`;

void (async () => {
  console.log('\nQué factor es');
  for (const [n, t] of [
    ['ENTREVISTA', 'entrevista'],
    ['PLANIFICACIÓN DETALLADA', 'planificación detallada'],
    ['CONDICIONES DE PROCESAMIENTO', 'condiciones de procesamiento'],
    ['PORCENTAJES DE COMPONENTES [NACIONALES]', 'componentes nacionales'],
    ['PREFERENCIA DE LOS CONSUMIDORES BENEFICIARIOS', 'preferencia de los consumidores'],
    ['CERTIFICACIONES ADICIONALES DEL POSTOR', 'certificaciones adicionales'],
    ['CALIFICACIONES ADICIONALES DEL PERSONAL CLAVE', 'calificaciones adicionales del personal clave'],
    ['CAPACITACIÓN DEL PERSONAL CLAVE', 'capacitación del personal clave'],
    ['CAPACITACIÓN AL PERSONAL DE LA ENTIDAD CONTRATANTE (O CAPACITACIÓN)', 'capacitación al personal de la entidad'],
    ['Infraestructura Estratégica', 'infraestructura estratégica'],
    ['PLAZO DE ENTREGA', 'plazo de entrega'],
  ]) ok(termino(larga(n)) === t, n, termino(larga(n)));
  ok(termino('Licencia de funcionamiento: ¿sirve como prueba de disponibilidad DE INFRAESTRUCTURA ESTRATÉGICA?') === 'infraestructura estratégica', 'también dentro de una pregunta concreta');
  ok(termino('¿Cuál es el plazo de entrega máximo en un contrato menor?') === null, 'un nombre de uso común no cuenta si no se habla de evaluar');
  ok(termino('¿Quién hace la gestión de riesgos en la ejecución?') === null, 'ni la gestión de riesgos del contrato');
  ok(termino('¿Cuántos días tengo para apelar la buena pro?') === null, 'otra pregunta, nada');
  ok(pideElRequisitoEntero(larga('ENTREVISTA')) && !pideElRequisitoEntero('¿La licencia sirve como prueba de la infraestructura estratégica?'), 'distingue el factor entero de un caso suyo');

  console.log('\nLas expresiones de la búsqueda');
  const delModelo = { terminos: ['evaluación técnica', 'ofertas'], objeto: ['servicios'] };
  const t1 = completarTema(delModelo, larga('ENTREVISTA'));
  ok(t1?.terminos.join() === 'entrevista' && t1?.alterno?.terminos.length === 2, 'por el factor entero, su nombre; lo del modelo queda de respaldo', t1);
  ok(completarTema(null, larga('ENTREVISTA'))?.terminos.join() === 'entrevista', 'y si el modelo no respondió, también');
  ok(completarTema(delModelo, larga('PLAZO DE ENTREGA'))?.terminos.join() === delModelo.terminos.join(), 'los de uso común no cambian la búsqueda');
  const caso = completarTema({ terminos: ['licencia de funcionamiento', 'infraestructura estratégica'], objeto: [] }, 'Licencia de funcionamiento: ¿sirve como prueba de infraestructura estratégica?');
  ok(caso?.terminos.length === 2 && caso.requisito === 'infraestructura estratégica', 'en un caso concreto manda lo del modelo', caso);

  const pedidas: string[] = [];
  const vacia = { rpc: (_: string, a: { p_terminos: string[] }) => (pedidas.push(a.p_terminos.join('+')), Promise.resolve({ data: [], error: null })) };
  await buscarFuentesDelTema(vacia as never, caso!);
  ok(pedidas.length === 2 && /licencia/.test(pedidas[0]) && !/licencia/.test(pedidas[1]), 'si las expresiones no dan nada, se busca el factor', pedidas);
  pedidas.length = 0;
  await buscarFuentesDelTema(vacia as never, t1!);
  ok(pedidas.length === 2 && /entrevista/.test(pedidas[0]) && !/entrevista/.test(pedidas[1]), 'y si el factor no da nada, lo del modelo', pedidas);

  const nombra = siNombraElRequisito({ terminos: ['entrevista'], objeto: [], total: 1, documentos: [], requisito: 'entrevista' });
  ok(nombra('El puntaje de la ENTREVISTA se asigna…') > 0 && nombra('Declarar fundado el recurso') === 0, 'el fragmento que nombra el factor va antes');

  console.log('\nEl apartado en las bases');
  const bases = `B. OTRO FACTOR CUALQUIERA\n\nEvaluación:\n\nNada.\n\nC.\n\nCONDICIONES DE PROCESAMIENTO \n\nEvaluación:\n\nSe evalúa la mejora de la planta.\n\n[INDICAR CONDICIÓN]\n\nD.\n\nPORCENTAJES DE COMPONENTES NACIONALES\n\nEvaluación:\n\nOtra cosa.`;
  const ap = apartadoDelRequisito(bases, ['CONDICIONES DE PROCESAMIENTO']);
  ok(/mejora de la planta/.test(ap ?? '') && !/COMPONENTES|OTRO FACTOR/.test(ap ?? ''), 'desde su título hasta el siguiente', ap);
  ok(apartadoDelRequisito('C. CONDICIONES DE PROCESAMIENTO\n\n[…] puntos\n\nD. OTRO', ['CONDICIONES DE PROCESAMIENTO']) === null, 'el cuadro de puntajes no es el apartado');
  ok(apartadoDelRequisito('CLÁUSULA DÉCIMA: GESTIÓN DE RIESGOS \n\nLAS PARTES realizan la gestión.', ['GESTIÓN DE RIESGOS']) === null, 'ni una cláusula del contrato');
  ok(!!apartadoDelRequisito('C.2.2 CAPACITACIÓN DEL PERSONAL CLAVE\n\nRequisitos:\n\n120 horas', ['CAPACITACIÓN DEL PERSONAL CLAVE']) && !!apartadoDelRequisito('C.1\n\nCALIFICACIONES ADICIONALES DEL PERSONAL CLAVE \n\nAdvertencia\n\nConsiderando', ['CALIFICACIONES ADICIONALES DEL PERSONAL CLAVE']), 'con numeración larga o con una advertencia delante');

  const docs = [
    { id: 'a', title: 'Bases Estándar Licitación Pública Para Bienes' },
    { id: 'b', title: 'Bases Estándar Licitación Pública Abreviada Para Bienes' },
    { id: 'c', title: 'Bases Estándar Licitación Pública de Obras' },
    { id: 'd', title: 'Bases Estándar Concurso Público de Servicios' },
  ];
  const frag = (document_id: string, content: string, n = 1) => ({ id: `${document_id}${n}`, document_id, chunk_index: n, content });
  const filas = [
    frag('a', bases),
    frag('b', bases.replace('Se evalúa', 'Se  evalúa')),
    frag('c', 'C. CONDICIONES DE PROCESAMIENTO\n\nEvaluación:\n\nTexto totalmente distinto para cemento, asfalto, canteras y chancado.'),
    frag('d', 'B. OTRO\n\n[…] puntos\n\nC. CONDICIONES DE PROCESAMIENTO\n\n[…] puntos'),
  ];
  const cadena = (data: unknown) => { const x: Record<string, unknown> = {}; for (const m of ['select', 'eq', 'in', 'or', 'order']) x[m] = () => x; x.then = (r: (v: unknown) => void) => r({ data, error: null }); return x; };
  const db = { from: (t: string) => cadena(t === 'normative_documents' ? docs : filas) };
  const r = requisitoDeLaPregunta(larga('CONDICIONES DE PROCESAMIENTO'))!;
  const x = (await requisitoEnLasBases(db as never, r, 'condiciones de procesamiento en obras'))!;
  ok(x.textos.length === 2 && x.textos.some((t) => t.bases.length === 2), 'la misma redacción se lee una vez', x.textos.map((t) => t.bases));
  ok(x.textos[0].document_id === 'c', 'primero la de lo que se contrata');
  ok(x.bases.length === 4, 'la que solo lo trae en su cuadro de puntajes también cuenta', x.bases);
  const aviso = avisoDelRequisito(x, (_d, f) => (f === 'c1' ? [7] : [9]));
  ok(/\[7\] Licitación Pública de Obras/.test(aviso) && /No digas que no aparece/.test(aviso), 'el aviso lleva el [N] de cada texto', aviso.slice(0, 400));
  ok((await requisitoEnLasBases({ from: (t: string) => cadena(t === 'normative_documents' ? docs : []) } as never, r, '')) === null, 'si ninguna lo trae, no se dice nada');

  console.log(fallas ? `\n${fallas} fallas` : '\nTodo bien');
  process.exit(fallas ? 1 : 0);
})();

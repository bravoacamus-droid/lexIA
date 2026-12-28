/**
 * «¿En qué resoluciones se analizó…?» trae resoluciones, y «¿estas obras son de
 * la subespecialidad…?» se responde obra por obra. Sin red, sin base y sin IA.
 *
 *   npx tsx scripts/pruebas/casos-pedidos-y-obras.ts
 */
import { conMotivosTextuales, numeroCorto, NO_LEIDA, antesDelVoto, avisoDelVoto, pideLosVotos, sinVotos, soloLoDeLaSala, avisoDeResolutivas, citarLoResuelto, loQueResolvio, posicionSobreLaOmision, resolutivasDe, resumirResolutiva } from '../../src/lib/ai/lo-que-resolvio';
import { avisoDeObras, obrasDeLaPregunta } from '../../src/lib/ai/especialidad-de-obras';
import { avisoDeFigura, bloqueDelTema, casosParaElModelo, completarTema, tipoDeCasosPedido, type DocumentoDelTema, type FuentesDelTema } from '../../src/lib/ai/fuentes-del-tema';

let fallas = 0;
const ok = (c: unknown, t: string, extra?: unknown) => {
  console.log(`${c ? '✅' : '❌'} ${t}${c || extra === undefined ? '' : ` → ${JSON.stringify(extra).slice(0, 500)}`}`);
  if (!c) fallas++;
};

async function main() {
  console.log('── Qué tipo de casos piden ──');
  for (const [q, t] of [
    ['Quiero que me señales en que resoluciones se analizaron sobre la omisión de la Declaración Jurada', 'resolucion_tce'],
    ['qUIERO QUE ME INDIQUES UNA RESOLUCION DEL TRIBUNAL EN LA RECHAZARON UNA OFERTA ECONÓMICA', 'resolucion_tce'],
    ['quiero una resolucion en donde se indique que es subsanable el desagregado', 'resolucion_tce'],
    ['que resolucion indica que no debe subsanarse la oferta económica', 'resolucion_tce'],
    ['QUIERO QUE ME EXTRAIGAS LAS RESOLUCIONES DEL TRIBUNAL RESPECTO A Tecnología y métodos innovadores', 'resolucion_tce'],
    ['Quiero que digas en que proceso de consultoría de obras el tribunal confirmó que la oferta está conforme', 'resolucion_tce'],
    ['que opinion indica que en una obra a precio fijo no se evalúan las partidas', 'opinion'],
    ['¿Qué pronunciamientos tratan la carta del fabricante?', 'pronunciamiento'],
    ['¿Qué dice la Resolución N° 5889-2025-TCP-S1 sobre el Anexo N° 12?', null],
    ['¿Se puede subsanar la falta de firma del Anexo N° 3?', null],
    ['¿En qué plazo se emite una resolución de contrato?', null],
    ['Quiero que me indiques todos los casos de RESOLUCIÓN DE CASOS PRÁCTICOS POR ESCRITO', null],
    ['Quiero que me indiques el pronunciamiento con mayor cantidad de observaciones en bienes, servicios y obras', null],
    ['¿Qué resolución directoral aprueba el listado de subespecialidades?', null],
    ['¿En qué proceso de contratación no se realiza interacción con el mercado?', null],
  ] as const)
    ok(tipoDeCasosPedido(q) === t, `${t ?? 'ninguno'}: «${q.slice(0, 80)}»`, tipoDeCasosPedido(q));

  console.log('\n── La figura que se pregunta por su artículo ──');
  const q723 = 'En qué resoluciones se analizó la omisión de la Declaración Jurada referida al numeral 72.3 del artículo 72 del Reglamento (Anexo N.° 14 o 15 de las Bases Estándar)';
  const sin = completarTema(null, q723);
  ok(sin?.terminos.join('|') === 'reorganización societaria|subsanación' && sin.tipo === 'resolucion_tce', 'aunque el modelo no responda', sin);
  const con = completarTema({ terminos: ['declaración jurada', 'omisión', 'anexo n° 14'], objeto: [] }, q723);
  ok(con?.terminos[0] === 'reorganización societaria' && !con.terminos.some((t) => /anexo/.test(t)), 'el número del anexo no se busca: cambia en cada base', con);
  ok(/reorganización societaria/.test(avisoDeFigura(q723)) && avisoDeFigura('¿Qué dice el numeral 72.3 del Reglamento?') === '', 'se explica qué declaración es, solo si preguntan por ella');
  ok(completarTema(null, '¿Se puede subsanar la falta de firma del Anexo N° 3?') === null, 'sin figura ni tema, como antes');
  ok(completarTema({ terminos: ['subsanación', 'firma'], objeto: [] }, '¿Se puede subsanar la falta de firma?')?.terminos.join() === 'subsanación,firma', 'el tema del modelo no cambia en las demás preguntas');

  console.log('\n── Se eligen los que tratan el punto ──');
  const doc = (id: string, tipo: string, menciones = 6): DocumentoDelTema => ({ document_id: id, tipo: tipo as never, numero: `N° ${id}`, titulo: id, fecha: '2026-01-01', linea: null, chunkIndex: 0, menciones, conObjeto: false, fragmentos: [0] });
  const textos: Record<string, string[]> = {
    disperso: ['La reorganización societaria se define así.', 'Otra cosa.', 'La subsanación procede.'],
    trata: ['Antecedentes.', 'Este Colegiado aprecia que la omisión de la declaración jurada por reorganización societaria admite subsanación, por lo que corresponde revocar.'],
    pron: ['Este organismo dispone: reorganización societaria, declaración jurada y subsanación.'],
  };
  const db = {
    from: () => {
      let id = '';
      const q: Record<string, unknown> = { select: () => q, eq: (_k: string, v: string) => ((id = v), q), order: () => q, limit: () => Promise.resolve({ data: textos[id].map((content, chunk_index) => ({ id: `${id}-${chunk_index}`, chunk_index, content })), error: null }) };
      return q;
    },
  };
  const f: FuentesDelTema = { terminos: ['reorganización societaria', 'subsanación', 'declaración jurada'], objeto: [], total: 2, documentos: [doc('disperso', 'resolucion_tce'), doc('trata', 'resolucion_tce', 3), doc('pron', 'pronunciamiento')], tipoPedido: 'resolucion_tce' };
  const casos = await casosParaElModelo(db as never, f, 1);
  ok(casos.length > 0 && casos.every((c) => c.document_id === 'trata'), 'primero la que lo resuelve en un mismo fragmento, no la que nombra las palabras por separado ni el pronunciamiento', casos.map((c) => c.id));
  textos.empate = ['Este Colegiado aprecia la reorganización societaria, la declaración jurada y la subsanación; corresponde revocar, corresponde confirmar, este Colegiado concluye.'];
  const omision = await casosParaElModelo(db as never, { ...f, porOmision: true, documentos: [doc('empate', 'resolucion_tce'), doc('trata', 'resolucion_tce', 3)] }, 1);
  ok(omision[0]?.document_id === 'trata', 'si preguntan por la omisión, primero la que habla de lo que faltó', omision.map((c) => [c.id, c.puntos]));
  ok(completarTema(null, 'en que resoluciones se analizaron la omisión de la Declaración Jurada referida a la EXPERIENCIA Y CALIFICACIONES DEL PERSONAL CLAVE')?.terminos[0] === 'experiencia y calificaciones del personal clave', 'el anexo del personal clave, por su nombre');
  const bloque = bloqueDelTema(f, [f.documentos[1]], new Map([['trata', [3]]]), false);
  ok(/PIDE RESOLUCIONES DEL TRIBUNAL/.test(bloque) && !/EL USUARIO PIDE/.test(bloqueDelTema({ ...f, tipoPedido: undefined }, [f.documentos[1]], new Map(), false)), 'el aviso, solo si las pidió');

  console.log('\n── Lo que resolvió, y no lo que alegaron ──');
  const fila = (chunk_index: number, content: string) => ({ id: `r${chunk_index}`, chunk_index, content });
  const FIGURA = ['experiencia y calificaciones del personal clave', 'experiencia y formación académica del personal clave'];
  const favorable = [
    fila(0, 'ANTECEDENTES. El Impugnante sostiene que, por tanto, la omisión del Anexo N° 15 – Experiencia y calificaciones del personal clave no es subsanable y corresponde descalificar la oferta.'),
    fila(1, 'ANÁLISIS DE LOS PUNTOS CONTROVERTIDOS. El comité concluyó que faltaba el Anexo N° 15. Finalmente, la omisión de dicho anexo no es susceptible de subsanación, conforme al artículo 78 del Reglamento. 20.'),
    fila(2, 'Ahora bien, este Tribunal verifica que los certificados contienen la información del Anexo N° 15. En consecuencia, la sola omisión del Anexo N° 15 no resulta suficiente para determinar la descalificación de la oferta.'),
    fila(3, 'LA SALA RESUELVE: 1. Declarar FUNDADO el recurso de apelación interpuesto por la empresa EJEMPLO S.A.C. En consecuencia, corresponde: 1.1 Revocar la descalificación de su oferta. 2. Devolver la garantía presentada. Regístrese.'),
    fila(4, 'VOTO EN DISCORDIA. Por tanto, la omisión del Anexo N° 15 no es subsanable y corresponde confirmar la descalificación de la oferta.'),
  ];
  const r = loQueResolvio(favorable, FIGURA);
  ok(r.frases.length === 1 && /no resulta suficiente/.test(r.frases[0]), 'solo la conclusión de la Sala: ni el alegato, ni el motivo del comité, ni el voto en discordia', r.frases);
  ok(/Revocar la descalificación/.test(r.resolutiva ?? '') && !/garantía/.test(r.resolutiva ?? ''), 'la parte resolutiva, sin el trámite', r.resolutiva);
  ok(r.ids.join() === 'r2,r3', 'el modelo lee la conclusión y la decisión', r.ids);
  const contraria = loQueResolvio([fila(0, 'ANTECEDENTES.'), fila(1, 'PRIMER PUNTO CONTROVERTIDO: la oferta.'), fila(2, 'Las bases pidieron el Anexo N° 19 – Experiencia y formación académica del personal clave. En consecuencia, la ausencia del Anexo N° 19 determina que no se haya cumplido la forma de acreditación.')], FIGURA);
  ok(contraria.frases.length === 1 && contraria.resolutiva === null, 'el anexo con otro número y otro título también se reconoce', contraria);
  ok(/No le atribuyas ninguna/.test(citarLoResuelto(loQueResolvio(favorable.slice(0, 2), FIGURA))), 'sin conclusión, se dice que no la hay');
  ok(posicionSobreLaOmision(r) === 'salva' && posicionSobreLaOmision(contraria) === 'no_salva', 'qué posición tomó cada una', [posicionSobreLaOmision(r), posicionSobreLaOmision(contraria)]);
  const dice = (frase: string) => posicionSobreLaOmision({ frases: [frase], resolutiva: null, trata: true, ids: [], puntos: 9 });
  ok(dice('Por tanto, los supuestos de subsanación del artículo 78 no contemplan la posibilidad de subsanar la omisión del Anexo N° 14.') === 'no_salva' && dice('Se ha verificado que la omisión del Anexo N° 14 era subsanable en el presente caso.') === 'salva' && dice('La oferta incluye el Anexo N° 14.') === null, 'con las palabras con que lo dicen las salas');
  const dos = { ...f, porOmision: true, resuelto: new Map([['trata', r], ['disperso', contraria]]) };
  ok(/NO ES UNIFORME[^]*N° disperso[^]*N° trata/.test(bloqueDelTema(dos, f.documentos.slice(0, 2), new Map(), true)), 'si hay dos posiciones, el aviso las separa');
  const larga = '1. Declarar fundado en parte el recurso de apelación interpuesto por el postor EJEMPLO S.A.C., en el marco del Concurso Público N° 1-2026-EJ: fundado en los extremos referidos a que se deje sin efecto la descalificación de su oferta; e infundado en los demás. 1.1. Revocar la decisión del comité de declarar descalificada la oferta. 1.2. Revocar la buena pro.';
  const corta = resumirResolutiva(larga);
  ok(/^Declarar fundado en parte/.test(corta) && /deje sin efecto la descalificación/.test(corta) && /1\.1\. Revocar la decisión/.test(corta) && /1\.2\. Revocar la buena pro/.test(corta) && !/Concurso Público/.test(corta), 'la parte resolutiva, resumida sin perder qué se revocó', corta);
  ok(/fundado el recurso[^|]*UNO.*infundado el recurso[^|]*DOS/i.test(resumirResolutiva('1. Declarar FUNDADO el recurso de apelación interpuesto por UNO S.A.C., en el marco del concurso. 2. Declarar INFUNDADO el recurso de apelación interpuesto por DOS S.A.C., por los fundamentos expuestos.')), 'si resuelve dos recursos, el resultado de los dos');
  const partida = [
    { ...fila(5, 'LA SALA RESUELVE: 1. Declarar IMPROCEDENTE el recurso de apelación interpuesto por la empresa OTRA S.A.C., por los fundamentos expuestos. 2. Ejecutar la garantía presentada por la empresa OTRA S.A.C.'), document_id: 'c' },
    { ...fila(6, '3. Declarar de oficio la NULIDAD del Concurso Público N° 2-2026-EJ, debiendo retrotraerse a la convocatoria. 4. Devolver la garantía. Regístrese.'), document_id: 'c' },
  ];
  const base = { from: () => ({ select: () => ({ or: () => Promise.resolve({ data: [partida[1]], error: null }), in: () => ({ like: () => ({ order: () => Promise.resolve({ data: [{ ...favorable[3], document_id: 'a' }, { ...fila(9, 'LA SALA RESUELVE:'), document_id: 'b' }, partida[0]], error: null }) }) }) }) }) };
  const varias = await resolutivasDe(base as never, ['a', 'b', 'a', 'c']);
  ok(/IMPROCEDENTE.*NULIDAD.*retrotraerse/.test(varias.get('c') ?? '') && !/garantía/.test(varias.get('c') ?? ''), 'la nulidad de oficio que va después de la garantía, en el fragmento siguiente', varias.get('c'));
  ok(varias.get('b') === NO_LEIDA && /Revocar la descalificación/.test(varias.get('a') ?? ''), 'para cada resolución citada; la que quedó cortada no se inventa', [...varias]);
  ok(avisoDeResolutivas([]) === '' && /N° 1-2026 \[2\]/.test(avisoDeResolutivas([{ numero: 'N° 1-2026', fuentes: [2], resolutiva: 'x' }])), 'el aviso, solo si hay resoluciones');
  // La N° 7259-2025-TCP-S3 no traía «LA SALA RESUELVE» y el chat la contó al revés.
  const sinRotulo = [
    fila(0, 'ANTECEDENTES. El Impugnante presentó su recurso.'),
    fila(1, 'ANÁLISIS DE LOS PUNTOS CONTROVERTIDOS. QUINTO PUNTO CONTROVERTIDO: Determinar si corresponde revocar el puntaje otorgado al Adjudicatario en el factor de evaluación “Preferencia de los consumidores beneficiarios”. El Impugnante alega que, por tanto, el certificado sin símbolo no es válido para otorgar puntaje.'),
    fila(2, 'Este Colegiado considera que las bases no exigen ese símbolo en el certificado presentado. 50. Por lo expuesto, corresponde declarar infundada la pretensión del Impugnante en este extremo. SEXTO PUNTO CONTROVERTIDO: Determinar si corresponde descalificar la oferta. 51. Por lo expuesto, corresponde declarar fundado este otro extremo.'),
    fila(3, 'III. CONCLUSIONES: el vocal ponente es de la opinión que corresponde: 1. Declarar infundado el recurso de apelación presentado por la empresa EJEMPLO S.A.C., por los fundamentos expuestos; en consecuencia: 1.1. Confirmar el otorgamiento de la buena pro.'),
  ];
  const sr = loQueResolvio(sinRotulo, ['preferencia de los consumidores'], true);
  ok(/infundado el recurso/.test(sr.resolutiva ?? ''), 'sin el rótulo, la parte resolutiva sale de su primer numeral', sr.resolutiva);
  ok(sr.frases.some((x) => /infundada la pretensión/.test(x)) && !sr.frases.some((x) => /alega|otro extremo/.test(x)), 'y la conclusión, del punto controvertido que trata el factor', sr.frases);
  ok(loQueResolvio([...sinRotulo, fila(4, 'La vocal que suscribe el presente voto considera que corresponde: 1. Declarar fundado el recurso de apelación presentado por la empresa EJEMPLO S.A.C. y revocar la buena pro.')], ['x']).resolutiva === null, 'con un voto en discordia al final no se toma por fallo');
  // El voto del vocal que perdió decía lo contrario que la Sala.
  const conVoto = [
    fila(0, 'ANTECEDENTES. El Impugnante presentó su recurso.'),
    fila(1, 'por mayoría, LA SALA RESUELVE: 1. Declarar fundado el recurso de apelación presentado por la empresa EJEMPLO S.A.C. y revocar la buena pro. Regístrese. VOTO EN DISCORDIA DEL VOCAL EJEMPLO. El suscrito discrepa.'),
    fila(2, 'el vocal ponente es de la opinión que corresponde: 1. Declarar infundado el recurso de apelación presentado por la empresa EJEMPLO S.A.C., por los fundamentos expuestos, y confirmar la buena pro otorgada en su oportunidad.'),
  ];
  ok(/^1?\.?\s*Declarar fundado/.test(loQueResolvio(conVoto, ['x']).resolutiva ?? ''), 'el fallo es el de la Sala y no el del voto en discordia', loQueResolvio(conVoto, ['x']).resolutiva);
  ok(!antesDelVoto(conVoto).some((x) => /discrepa|infundado/.test(x.content)) && antesDelVoto(conVoto).length === 2, 'lo que va detrás del voto no se lee como criterio');
  const baseConVoto = { from: () => ({ select: (c: string) => ({ in: () => (c.includes('content') ? { or: async () => ({ data: conVoto.map((x) => ({ ...x, document_id: 'd' })), error: null }) } : Promise.resolve({ data: conVoto, error: null })) }) }) } as never;
  const traidos = conVoto.map((x) => ({ document_id: 'd', chunk_id: x.id, tipo: 'resolucion_tce' }));
  ok((await sinVotos(baseConVoto, traidos, (x) => x)).length === 2, 'los evaluadores y la voz no reciben el voto como precedente');
  ok((await sinVotos({} as never, traidos, (x) => x)).length === 3, 'si no se puede comprobar, los precedentes quedan como vinieron');
  ok(/\[3\] es de un voto en discordia/.test(avisoDelVoto([{ n: 3, voto: 'voto en discordia' }])) && avisoDelVoto([]) === '', 'el chat avisa qué fuente es el voto de un vocal');
  const soloAlegado = [
    fila(0, 'ANTECEDENTES. El Impugnante cuestiona la preferencia de los consumidores por el certificado sin símbolo.'),
    fila(1, 'ANÁLISIS DE LOS PUNTOS CONTROVERTIDOS. PRIMER PUNTO CONTROVERTIDO: Determinar si corresponde no admitir la oferta por el plan HACCP. Por lo expuesto, corresponde declarar no admitida la oferta.'),
    fila(2, 'LA SALA RESUELVE: 1. Declarar fundado el recurso de apelación presentado por la empresa EJEMPLO S.A.C. y revocar la buena pro. VOTO EN DISCORDIA DEL VOCAL EJEMPLO.'),
    fila(3, 'QUINTO PUNTO CONTROVERTIDO: sobre la preferencia de los consumidores, por lo expuesto, corresponde declarar infundada la pretensión.'),
  ];
  // La Sala cierra el punto sin nombrar el factor: antes solo quedaba el alegato.
  const cierraSinNombrar = [
    fila(0, 'ANTECEDENTES. El Impugnante sostiene que el certificado no es válido para el factor preferencia de los consumidores.'),
    fila(1, 'ANÁLISIS DE LOS PUNTOS CONTROVERTIDOS. 10. El Impugnante alega que el certificado del factor de evaluación preferencia de los consumidores no lleva el símbolo de acreditación.'),
    fila(2, '11. Ahora bien, las bases piden para el factor de evaluación preferencia de los consumidores un certificado emitido por un organismo acreditado. 12. En consecuencia, la precisión consignada en el certificado no implica el incumplimiento de lo exigido en las bases integradas.'),
    fila(3, 'LA SALA RESUELVE: 1. Declarar infundado el recurso de apelación presentado por la empresa EJEMPLO S.A.C.'),
  ];
  const cs = loQueResolvio(cierraSinNombrar, ['preferencia de los consumidores'], true);
  ok(cs.porCierre === true && cs.frases.length === 1 && /no implica el incumplimiento/.test(cs.frases[0]) && /sin nombrarlo/.test(citarLoResuelto(cs)), 'la conclusión que no nombra el factor también se lee, y se dice con cautela', cs);
  const baseCierre = { from: () => ({ select: () => ({ in: () => ({ or: async () => ({ data: [], error: null }) }), eq: () => ({ order: () => ({ limit: async () => ({ data: cierraSinNombrar, error: null }) }) }) }) }) } as never;
  const cambiado = await soloLoDeLaSala(baseCierre, [{ document_id: 'd', chunk_id: cierraSinNombrar[1].id, tipo: 'resolucion_tce' }], (x) => x, 'preferencia de los consumidores', (x, f) => ({ ...x, chunk_id: f.id }));
  ok(cambiado.length === 1 && cambiado[0].chunk_id === cierraSinNombrar[2].id, 'en vez del alegato llega el fragmento donde la Sala concluye', cambiado);
  // La pregunta por las resoluciones de un factor se busca por el factor, no por las palabras del modelo rápido.
  const porFactor = completarTema({ terminos: ['aceptabilidad', 'evaluación'], objeto: [] } as never, 'en qué resoluciones se evaluó el factor preferencia de los consumidores beneficiarios');
  ok(porFactor?.requisito === 'preferencia de los consumidores' && porFactor.terminos.length === 1 && porFactor.terminos[0] === porFactor.requisito, 'las resoluciones de un factor se buscan por el factor', porFactor);
  const repetida = '20. Por tanto, corresponde retirar los 5 puntos otorgados en el factor de evaluación preferencia de los consumidores, al no estar acreditado el emisor.';
  const dosVeces = loQueResolvio([cierraSinNombrar[0], fila(1, `ANÁLISIS DE LOS PUNTOS CONTROVERTIDOS. ${repetida} 21.`), fila(2, repetida), fila(3, 'LA SALA RESUELVE: 1. Declarar fundado el recurso de apelación.')], ['preferencia de los consumidores'], true);
  ok(dosVeces.frases.length === 1, 'una frase repetida entre fragmentos se cita una vez', dosVeces.frases);
  const haSenalado = loQueResolvio([cierraSinNombrar[0], fila(1, 'ANÁLISIS DE LOS PUNTOS CONTROVERTIDOS. 9. Por su parte, el Adjudicatario ha señalado que no se configura vicio alguno, ya que las bases fijaron el factor de evaluación preferencia de los consumidores. 10. En consecuencia, corresponde retirar los 5 puntos otorgados en el factor de evaluación preferencia de los consumidores.'), fila(3, 'LA SALA RESUELVE: 1. Declarar fundado el recurso de apelación.')], ['preferencia de los consumidores'], true);
  ok(haSenalado.frases.length === 1 && /retirar los 5 puntos/.test(haSenalado.frases[0]), '«el Adjudicatario ha señalado» es de una parte, no de la Sala', haSenalado.frases);
  const conMotivo = loQueResolvio([cierraSinNombrar[0], fila(1, 'ANÁLISIS DE LOS PUNTOS CONTROVERTIDOS. 9. Sobre el particular, mediante informe, la Entidad expresó que no correspondía otorgar puntaje en el factor de evaluación preferencia de los consumidores. 10. En consecuencia, el certificado presentado para el factor de evaluación preferencia de los consumidores no cumple con las bases, toda vez que la empresa no se encuentra acreditada para esa prueba.'), fila(3, 'LA SALA RESUELVE: 1. Declarar fundado el recurso de apelación.')], ['preferencia de los consumidores'], true);
  ok(conMotivo.frases.length === 1 && /no se encuentra acreditada para esa prueba/.test(conMotivo.frases[0]), 'llega la frase con el motivo, y no lo que expresó la Entidad', conMotivo.frases);
  // El motivo lo escribe el código, no el modelo.
  ok(conMotivo.motivo?.id === '1' || /no se encuentra acreditada para esa prueba/.test(conMotivo.motivo?.texto ?? ''), 'se guarda la frase que dice por qué', conMotivo.motivo);
  ok(cs.motivo === null, 'la que cierra sin nombrar el factor no se pone en boca de la Sala', cs.motivo);
  ok(numeroCorto('Resolución N° 04187-2026-TCP-S1') === '4187-2026-TCP-S1', 'el número, sin ceros delante');
  const cuenta = 'El Tribunal revocó el puntaje del adjudicatario por el certificado presentado para ese factor de evaluación [3].';
  const escrito = `## Qué se resolvió\n- **Resolución N° 00012-2026-TCP-S1:** ${cuenta}\n- **Resolución N° 13-2026-TCP-S2 y Resolución N° 14-2026-TCP-S2:** ${cuenta}\n\nEn la Resolución N° 12-2026-TCP-S1, ${cuenta}\n- **Resolución N° 14-2026-TCP-S2:** ${cuenta}`;
  const motivosDePrueba = new Map([['12-2026-TCP-S1', 'porque el emisor no está acreditado'], ['13-2026-TCP-S2', 'trece'], ['14-2026-TCP-S2', 'catorce']]);
  const deUna = conMotivosTextuales(motivosDePrueba);
  const entero = deUna.trozo(escrito) + deUna.fin();
  const aTrozos = conMotivosTextuales(motivosDePrueba);
  const partido = (escrito.match(/[^]{1,7}/g) ?? []).map((x) => aTrozos.trozo(x)).join('') + aTrozos.fin();
  ok(entero === partido, 'da igual cómo llegue partida la respuesta', { entero, partido });
  ok(entero.split('«porque el emisor no está acreditado»').length === 2 && entero.split('\n')[1].endsWith('acreditado»'), 'la frase va una vez, al final de su párrafo', entero);
  ok(!entero.includes('trece') && entero.endsWith('«catorce»'), 'si el párrafo nombra varias no se pone', entero);
  const sinMotivos = conMotivosTextuales(new Map());
  ok(sinMotivos.trozo(escrito) + sinMotivos.fin() === escrito, 'sin motivos, la respuesta no cambia');
  const deVerificacion = [fila(0, 'ANTECEDENTES.'), fila(1, 'ANÁLISIS DE LOS PUNTOS CONTROVERTIDOS. 5. El representante hizo una entrevista al profesional para verificar su certificado de trabajo.'), fila(2, 'LA SALA RESUELVE: 1. Declarar no ha lugar a la imposición de sanción.')];
  ok(!loQueResolvio(deVerificacion, ['entrevista'], true).trata, 'una entrevista para verificar un certificado no es el factor');
  ok(loQueResolvio([deVerificacion[0], fila(1, 'ANÁLISIS DE LOS PUNTOS CONTROVERTIDOS. 5. En el factor de evaluación entrevista el comité no motivó el puntaje.'), deVerificacion[2]], ['entrevista'], true).trata, 'y la del factor sí');
  // Ni con el voto delante: el 28/12/2026 el chat lo contó como lo que resolvió el Tribunal.
  const deDosTablas = { from: () => ({ select: () => ({
    in: (col: string) => (col === 'id' ? Promise.resolve({ data: soloAlegado, error: null }) : { or: async () => ({ data: soloAlegado.map((x) => ({ ...x, document_id: 'd' })), error: null }) }),
    eq: () => ({ order: () => ({ limit: async () => ({ data: soloAlegado, error: null }) }) }),
  }) }) } as never;
  const suyos = soloAlegado.map((x) => ({ document_id: 'd', chunk_id: x.id, tipo: 'resolucion_tce' }));
  ok((await soloLoDeLaSala(deDosTablas, suyos, (x) => x, 'preferencia de los consumidores')).length === 0, 'si la Sala no trató el factor, la resolución no llega al modelo');
  ok((await soloLoDeLaSala(deDosTablas, suyos, (x) => x, null)).length === 3 && (await soloLoDeLaSala(deDosTablas, suyos, (x) => x, 'plan haccp')).length === 3, 'sin factor, o con el que sí trató, solo se quita el voto');
  ok(pideLosVotos('¿Qué dice el voto en discordia de esa resolución?') && !pideLosVotos('¿Se evalúa la entrevista?'), 'quien pregunta por los votos sí los recibe');
  const sa = loQueResolvio(soloAlegado, ['preferencia de los consumidores'], true);
  ok(!sa.trata && /NO DECIDIÓ ESTE PUNTO/.test(citarLoResuelto(sa)) && sr.trata, 'si la Sala no analizó el factor, el chat no dice que resolvió por él');
  const descuenta = [soloAlegado[0], fila(1, 'ANÁLISIS DE LOS PUNTOS CONTROVERTIDOS. En tal sentido, corresponde descontar diez (10) puntos otorgados al Adjudicatario por el factor de evaluación “Condiciones de Procesamiento”.')];
  ok(loQueResolvio(descuenta, ['condiciones de procesamiento'], true).frases.length === 1, 'descontar los puntos del factor es una conclusión de la Sala');
  f.resuelto = new Map([['trata', r]]);
  ok(/no resulta suficiente[^]*Revocar la descalificación[^]*SEGÚN ESAS FRASES/.test(bloqueDelTema(f, [f.documentos[1]], new Map([['trata', [3]]]), false)), 'el aviso las lleva bajo cada resolución');

  console.log('\n── Las obras, una por una ──');
  const lista = `Las siguientes obras se encuentran en la ESPECIALIDAD de represas, irrigaciones y afines y en la SUB ESPECIALIDAD de infraestructura para riegos?
1.\t"CONSTRUCCIÓN DEL RESERVORIO DE RIEGO DEL SECTOR EJEMPLO"
2.\t"CREACION DEL SISTEMA DE RIEGO TECNIFICADO EN EL CASERIO EJEMPLO"
3.\t"Creación de la Represa de la Laguna Ejemplo en el Centro Poblado Ejemplo"
4.\t"CONSTRUCCIÓN DE CANAL DE CORONACIÓN DE CONCRETO DE LA QUEBRADA EJEMPLO"
5.\t"MEJORAMIENTO DE PISTAS Y VEREDAS DE LA AVENIDA EJEMPLO"`;
  const o = obrasDeLaPregunta(lista)!;
  ok(o.obras.length === 5 && o.exigida?.subespecialidades.join() === 'Infraestructura para riego', 'las cinco obras y lo que se pide, con «riegos» en plural y «sub especialidad» separado', o);
  const aviso = avisoDeObras(o, [1, 2]);
  ok(/1\. .*SÍ corresponde/.test(aviso) && /2\. .*NO: es de otra subespecialidad.*Obras rurales/.test(aviso) && /3\. .*NO: es de otra subespecialidad.*Represas/.test(aviso) && /4\. .*analízala tú/.test(aviso) && /5\. .*NO: es de otra especialidad/.test(aviso) && aviso.includes('[1] [2]'), 'cada una con su resultado; la dudosa queda para el análisis', aviso);
  ok(obrasDeLaPregunta('¿La obra “Mejoramiento del camino vecinal Ejemplo – Prueba” es de la especialidad viales?')?.obras.length === 1, 'una sola obra, entre comillas');
  ok(obrasDeLaPregunta('¿Qué subespecialidades tiene la especialidad de represas?') === null && obrasDeLaPregunta('1. Mejoramiento del canal de riego del sector Ejemplo') === null, 'sin obras o sin preguntar por la especialidad, nada');

  ok(obrasDeLaPregunta('Experiencia en la especialidad:\n1. Cuando el promedio de postores en procesos de selección de obras es bajo, ¿qué se revisa?') === null, 'una pregunta numerada no es una obra');

  console.log(fallas ? `\n${fallas} falla(s)` : '\nTodo bien');
  process.exit(fallas ? 1 : 0);
}
void main();

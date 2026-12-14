/**
 * Documento 25 de César (14/12/2026): observaciones a la evaluación de
 * bases. Sin red, sin base y sin IA.
 *
 *   npx tsx scripts/pruebas/doc25-bases.ts [salida.docx]
 *
 * Con un archivo, deja ahí el informe en Word para mirarlo.
 */
import { writeFileSync } from 'node:fs';
import { analisisParaWord, bloquesDelAnalisis, separarHechosYDerecho } from '../../src/lib/evaluacion/bases/analisis-en-bloques';
import { PRECEDENTES_DE_LA_CARTA, cartasDelFabricante } from '../../src/lib/evaluacion/bases/carta-del-fabricante';
import type { CapituloDeLasBases } from '../../src/lib/evaluacion/bases/capitulos';
import { prepararBases } from '../../src/lib/evaluacion/bases/cotejo';
import { aplicarDesarrollo, citasAjenas, comillasComprobadas, desarrollarObservaciones, lineasDelEstandar } from '../../src/lib/evaluacion/bases/desarrollo';
import { CamposEditablesZ } from '../../src/lib/evaluacion/bases/esquemas-del-usuario';
import {
  capitulosDe,
  controlDeLaCartaDelFabricante,
  controlDeOtrasPenalidades,
  sinDocumentosInternos,
  sinLoQueCubrenLosControles,
} from '../../src/lib/evaluacion/bases/evaluar';
import { informeADocx } from '../../src/lib/evaluacion/bases/informe';
import { penalidadesSinProcedimiento } from '../../src/lib/evaluacion/bases/otras-penalidades';
import type { HallazgoBases, ResultadoBases } from '../../src/lib/evaluacion/bases/tipos';

let fallos = 0;
const ok = (c: boolean, t: string, extra?: unknown) => {
  console.log(`${c ? '✅' : '❌'} ${t}${c || extra === undefined ? '' : ` → ${JSON.stringify(extra).slice(0, 500)}`}`);
  if (!c) fallos++;
};

const h = (extra: Partial<HallazgoBases>): HallazgoBases => ({
  id: 'x',
  tipo: 'restriccion_injustificada',
  severidad: 'alto',
  titulo: 'Se exige una antigüedad del vehículo sin sustento',
  seccion: 'Específica',
  capitulo: 'CAPÍTULO III — REQUERIMIENTO',
  numeral: '3.2',
  enLasBases: 'El vehículo tendrá una antigüedad máxima de un año.',
  analisis: 'La antigüedad de un año limita la participación.',
  norma: 'numeral 44.6 del artículo 44 del Reglamento',
  paraElProveedor: { tipo: 'observacion', solicitud: 'Se solicita eliminar la exigencia.' },
  paraLaEntidad: 'Eliminar la exigencia.',
  origen: 'revision',
  avisos: [],
  ...extra,
});

const CUADRO =
  'OTRAS PENALIDADES: Adicionalmente a la penalidad por mora, se aplican las siguientes penalidades. N° | Supuestos de aplicación de penalidad | Forma de Cálculo | Procedimiento 1 | Por entregar el producto con una vida útil menor a cuatro meses | 10% de la UIT por ocurrencia | Según informe del responsable del programa 2 | Por entregar una marca distinta a la ofertada | 10% del valor de la entrega | Según informe del responsable del programa La suma de la aplicación de las penalidades por mora y otras penalidades no debe exceder el 10% del monto vigente del contrato.';
const REQUERIMIENTO = `3.1 FINALIDAD PÚBLICA Atender a los beneficiarios del programa. 4. CONDICIONES ${CUADRO} h. Subcontratación NO APLICA. 8. DOCUMENTOS REQUERIDOS PARA LA SUSCRIPCIÓN DEL CONTRATO ✓ Declaración jurada de entrega del certificado de calidad. ✓ Carta de autorización del fabricante. 9. CLÁUSULA DE ANTICORRUPCIÓN El contratista declara lo siguiente.`;

/** Un cliente que «tiene» en la biblioteca los números que se le digan. */
const cliente = (numeros: string[]) =>
  ({
    from: () => ({
      select: () => ({
        in: async (_: string, pedidos: string[]) => ({ data: pedidos.filter((n) => numeros.includes(n)).map((n) => ({ id: `id-${n}`, number: n })), error: null }),
      }),
    }),
  }) as never;

async function main() {
  console.log('\n── 1. La carta de autorización del fabricante ──');
  const momento = (t: string) => cartasDelFabricante(t).map((c) => c.momento).join(',');
  ok(momento(REQUERIMIENTO) === 'perfeccionamiento', 'en «Documentos para la suscripción del contrato» es para perfeccionar el contrato', momento(REQUERIMIENTO));
  ok(momento('2.2.1.1 Documentos para la admisión de la oferta a) Declaración jurada. g) Presentar Carta de autorización del fabricante del bien ofertado. h) Otro documento.') === 'admision', 'entre los documentos para la admisión');
  ok(momento('3.4.13 Requisitos del proveedor - Tener RUC habilitado. - Contar con carta de autorización del fabricante con referencia al procedimiento. - RNP.') === 'sin_momento', 'si no dice cuándo, se pide precisarlo (Pronunciamiento 490-2026)');
  for (const t of ['La garantía del fabricante es de doce meses.', 'Nombre y dirección del fabricante', 'la ficha técnica del fabricante, el catálogo del equipo', 'No se exigirá carta de autorización del fabricante.', 'La garantía se atiende a través de distribuidores autorizados.', 'Presentar certificado de garantía emitido por el distribuidor autorizado.', 'El certificado de calibración lo expide un canal autorizado.'])
    ok(momento(t) === '', `no salta con «${t.slice(0, 50)}»`, momento(t));

  const PARTNER = 'Certificado o documento de acreditación como distribuidor, reseller o partner reconocido por el fabricante o representante autorizado.';
  ok(momento(`5.4 Plazo Diez días. 5.5 Entregables Licencias activadas. ${PARTNER}`) === 'ejecucion', 'la acreditación de partner entre los entregables es para la ejecución (César, 14/12/2026)', momento(`5.4 Plazo Diez días. 5.5 Entregables Licencias activadas. ${PARTNER}`));
  ok(momento('En cada entrega se adjunta la carta de autorización del fabricante.') === 'ejecucion' && momento('El contratista acreditará ser partner oficial de la marca.') === 'ejecucion', 'y lo que presenta el contratista o va con la entrega');
  ok(momento(`5.5 Entregables Licencias activadas. 5.6 Perfil del proveedor ${PARTNER}`) === 'sin_momento', 'otro numeral cierra el de los entregables');
  ok(momento(`2.2.1.1 Documentos para la admisión de la oferta a) Declaración jurada. b) ${PARTNER}`) === 'admision', 'en la admisión sigue siendo de la admisión');

  const b = prepararBases(REQUERIMIENTO);
  const estandar = (await capitulosDe('be-3')).map((c) => c.texto).join('\n');
  const capitulos = [{ rotulo: 'CAPÍTULO III', titulo: 'REQUERIMIENTO', bases: b.texto, desde: 0, estandar }] as unknown as CapituloDeLasBases[];
  const enBiblioteca = cliente(['Pronunciamiento N° 490-2026/OECE-DSAT', 'Pronunciamiento N° 344-2024/OSCE-DGR', 'Pronunciamiento N° 236-2026/OECE-DSAT']);
  const [carta] = await controlDeLaCartaDelFabricante(b, capitulos, undefined, enBiblioteca);
  ok(carta.hallazgo.paraElProveedor.tipo === 'consulta' && carta.hallazgo.severidad === 'medio', 'para perfeccionar el contrato es una consulta, no un pedido de eliminarla');
  ok(/sí puede pedir la carta al postor ganador/.test(carta.hallazgo.analisis) && !/no se encuentra previst/i.test(carta.hallazgo.analisis), 'dice que sí puede exigirse, con su condición');
  for (const s of ['¿Qué se contrata?', '¿Para qué se exige?', '¿Qué prestación garantiza?', '¿Hay un medio menos restrictivo?', '¿Cómo afecta a la competencia?', 'Qué dice la norma', 'Qué han resuelto el OECE y el Tribunal'])
    ok(bloquesDelAnalisis(carta.hallazgo.analisis).some((x) => x.subtitulo === s), `el análisis trae «${s}»`);
  ok(/Artículo 5/.test(carta.hallazgo.analisis) && /88\.1/.test(carta.hallazgo.norma) && /55\.3/.test(carta.hallazgo.norma), 'cita los artículos 5, 55 y 88 que indicó César');
  ok(carta.hallazgo.fuentes!.length === 2 && !/236-2025|10099/.test(carta.hallazgo.analisis), 'solo cita lo que está en la biblioteca', carta.hallazgo.fuentes);
  ok(/Pronunciamientos N° 490-2026\/OECE-DSAT y N° 344-2024\/OSCE-DGR/.test(carta.hallazgo.analisis) && !/en cambio/.test(carta.hallazgo.analisis), 'los que dicen lo mismo van juntos, como un solo criterio (César, 14/12/2026)');
  const [conTodos] = await controlDeLaCartaDelFabricante(b, capitulos, undefined, cliente(PRECEDENTES_DE_LA_CARTA.map((x) => x.numero)));
  ok(/no acredita ninguna característica técnica de lo que se contrata: Pronunciamientos N° 569-2026[^•]*N° 386-2026[^•]*N° 486-2025[^•]*N° 236-2025[^•]*N° 344-2024/.test(conTodos.hallazgo.analisis) && /N° 236-2025\/OECE-DSAT, en cambio, la suprimió/.test(conTodos.hallazgo.analisis), 'y el que resuelve distinto se muestra aparte');
  ok(carta.hallazgo.numeral.startsWith('8'), 'la ubica en el numeral 8', carta.hallazgo.numeral);
  const bAdm = prepararBases('2.2.1.1 Documentos para la admisión de la oferta g) Carta de autorización del fabricante del bien ofertado. h) Otro documento.');
  const [enAdmision] = await controlDeLaCartaDelFabricante(bAdm, capitulos, undefined, enBiblioteca);
  const [deEntrega] = await controlDeLaCartaDelFabricante(prepararBases(`5.5 Entregables Licencias activadas. ${PARTNER}`), capitulos, undefined, cliente(PRECEDENTES_DE_LA_CARTA.map((x) => x.numero)));
  ok(deEntrega.hallazgo.paraElProveedor.tipo === 'consulta' && deEntrega.hallazgo.severidad === 'medio' && !/^Carta/.test(deEntrega.hallazgo.titulo), 'la de partner en la ejecución también es consulta, con su nombre', deEntrega.hallazgo.titulo);
  ok(/subsidiaria local/.test(deEntrega.hallazgo.paraElProveedor.solicitud) && /portal web oficial/.test(deEntrega.hallazgo.paraElProveedor.solicitud) && /partner o distribuidor/.test(deEntrega.hallazgo.paraElProveedor.solicitud), 'con las otras pruebas que admite César');
  ok(/otra evidencia verificable/.test(deEntrega.hallazgo.analisis) && /dirigida a la entidad/.test(deEntrega.hallazgo.analisis), 'y lo que el OECE dijo de los formatos cerrados');
  ok(!/artículo 29/i.test(`${deEntrega.hallazgo.norma} ${deEntrega.hallazgo.analisis}`), 'no cita el artículo 29 de la Ley, que trata del RNP');
  ok(enAdmision.hallazgo.paraElProveedor.tipo === 'observacion' && /Suprimir/.test(enAdmision.hallazgo.paraElProveedor.solicitud), 'en la admisión sí se pide suprimirla');

  console.log('\n── 2. El procedimiento de las otras penalidades ──');
  const [p] = penalidadesSinProcedimiento(REQUERIMIENTO);
  ok(p?.falta.length === 3 && p.procedimiento === 'Según informe del responsable del programa', 'con «Según informe…» faltan las tres partes', p);
  const con = (t: string) => penalidadesSinProcedimiento(`${CUADRO} ${t} g. SUBCONTRATACIÓN Prohibida.`)[0]?.falta.join(',') ?? '';
  ok(con('La Entidad comunica al contratista para que remita sus descargos en un plazo de tres (03) días hábiles; la Entidad evalúa el descargo y emite decisión en un plazo de tres (03) días hábiles.') === '', 'con el procedimiento completo no se observa');
  ok(con('Se notificará por correo electrónico al contratista para que efectúe sus descargos en cinco (05) días calendario. Recibidos, la Entidad evalúa y determina la penalidad.') === 'decision', 'como en el Pronunciamiento 420-2026: solo falta el plazo para decidir');
  ok(penalidadesSinProcedimiento('Otras penalidades aplicables No corresponde La suma de la aplicación de las penalidades por mora y otras penalidades no debe exceder el 10% del monto.').length === 0, 'si no hay otras penalidades, no se observa');
  ok(
    penalidadesSinProcedimiento('Otras penalidades N° Supuesto de aplicación de penalidad Forma de cálculo Procedimiento 1 [COMPLETAR ESTE CUADRO] 2 La suma de la aplicación de estos dos tipos de penalidades no debe exceder el 10% del monto.').length === 0,
    'ni un cuadro sin llenar',
  );
  const deP = await controlDeOtrasPenalidades(b, capitulos, undefined, enBiblioteca);
  const pen = deP.hallazgos[0];
  ok(/1\. Notificación[^]*2\. Descargos[^]*3\. Evaluación y decisión/.test(pen.analisis) && /dos a cinco días/.test(pen.analisis) && /dos a siete días/.test(pen.analisis), 'explica las tres partes con los plazos de César');
  ok(/Redacción propuesta: «Detectado el supuesto/.test(pen.paraElProveedor.solicitud), 'la solicitud propone la redacción');
  ok(/236-2026/.test(pen.analisis) && !/420-2026/.test(pen.analisis), 'con los precedentes que hay en la biblioteca');
  ok((await controlDeOtrasPenalidades(b, [{ ...capitulos[0], estandar: 'sin la instrucción' }], undefined, undefined)).hallazgos.length === 0, 'si el formato no lo pide, no se exige');
  ok((await controlDeOtrasPenalidades(b, capitulos, undefined, undefined, [3])).hallazgos.length === 0, 'con páginas ilegibles en el capítulo, no se afirma que falta');

  const repetidos = [
    h({ id: 'a', titulo: 'Omisión del procedimiento de descargos', analisis: 'No regula los descargos.', enLasBases: '1 | Por entregar el producto con una vida útil menor a cuatro meses | 10% de la UIT por ocurrencia' }),
    h({ id: 'b', titulo: 'Indeterminación en la base de cálculo y omisión de descargos', analisis: 'No precisa la base imponible ni los descargos.', enLasBases: '2 | Por entregar una marca distinta a la ofertada | 10% del valor de la entrega' }),
    h({ id: 'c', tipo: 'omision', titulo: 'Omisión del procedimiento de aplicación y descargos', analisis: 'Falta.', enLasBases: '' }),
    h({ id: 'd', titulo: 'Exigencia no prevista de carta del fabricante', analisis: 'No está prevista.', enLasBases: 'Carta de autorización del fabricante.' }),
  ];
  const quedan = sinLoQueCubrenLosControles(repetidos, [carta.control, ...deP.controles], b.texto).map((x) => x.id).join(',');
  ok(quedan === 'b', 'lo que el modelo dice de lo mismo no se repite; la base de cálculo se conserva', quedan);

  console.log('\n── 3 y 4. Cada observación, desarrollada ──');
  const material = 'Norma que ya cita: numeral 44.6 del artículo 44 del Reglamento\n- Pronunciamiento N° 100-2026/OECE-DSAT: la antigüedad debe ser proporcional.\n- Reglamento: 44.6. El requerimiento no contiene exigencias desproporcionadas e innecesarias.\n- [REQUERIR LA PRESENTACIÓN DE OTROS DOCUMENTOS, EN CASO SE HAYA SUSTENTADO EN LA ESTRATEGIA DE CONTRATACIÓN].';
  const bueno = {
    que_dicen: 'Las bases piden un vehículo con «una antigüedad máxima de un año».',
    normas: [
      { norma: 'Numeral 44.6 del artículo 44 del Reglamento', explicacion: 'Prohíbe pedir más de lo necesario.' },
      { norma: 'Pronunciamiento N° 100-2026/OECE-DSAT', explicacion: 'Dijo que la antigüedad debe ser proporcional.' },
      { norma: 'Pronunciamiento N° 999-2026/OECE-DSAT', explicacion: 'Uno que no está en el material.' },
    ],
    por_que: 'El servicio puede prestarse con un vehículo de más años si pasa la revisión técnica. Las bases no explican por qué uno de dos años no sirve.',
    consecuencia: 'Quedan fuera proveedores que podrían cumplir.',
    solicitud: 'Se solicita: 1. Ampliar la antigüedad a la que resulte del mercado. 2. Aceptar la revisión técnica vigente. Redacción propuesta: «vehículo operativo con revisión técnica vigente».',
    para_la_entidad: 'Fijar la antigüedad según el uso del vehículo y pedir la revisión técnica vigente.',
    lo_permite: null,
  };
  const d = aplicarDesarrollo(h({}), bueno, material);
  const subtitulos = bloquesDelAnalisis(d.analisis).map((x) => x.subtitulo).join(' | ');
  ok(subtitulos === 'Qué dicen las bases | Qué dice la norma | Por qué no se cumple | Qué puede pasar si queda así', 'el análisis sale en cuatro partes', subtitulos);
  ok(/44\.6/.test(d.analisis) && /100-2026/.test(d.analisis) && !/999-2026/.test(d.analisis), 'una norma que no estaba en el material no se cita');
  ok(d.paraElProveedor.solicitud.split('\n').length === 3 && /«vehículo operativo con revisión técnica vigente»/.test(d.paraElProveedor.solicitud), 'la solicitud, un pedido por renglón y con su redacción', d.paraElProveedor.solicitud);
  ok(d.severidad === 'alto' && d.paraElProveedor.tipo === 'observacion', 'no cambia la gravedad ni el tipo');
  ok(aplicarDesarrollo(h({}), { ...bueno, por_que: `${bueno.por_que} Lo dice el artículo 999 de la Ley.` }, material).analisis === h({}).analisis, 'si el razonamiento cita un artículo ajeno, queda el análisis anterior');
  ok(comillasComprobadas('Dice «una frase que nadie escribió nunca» y «exigencias desproporcionadas e innecesarias».', material) === 'Dice una frase que nadie escribió nunca y «exigencias desproporcionadas e innecesarias».', 'lo que no está escrito así pierde las comillas');
  ok(citasAjenas('Ley N° 32069 y Decreto Supremo N° 009-2025-EF', '').length === 0, 'la Ley vigente y su Reglamento se pueden nombrar siempre');
  ok(citasAjenas('Ley N° 30225', material).length === 1, 'la ley derogada, no');

  const permite = { ...bueno, solicitud: 'Se consulta al comité si la exigencia está sustentada en la estrategia de contratación y qué busca asegurar.', lo_permite: { cita: 'EN CASO SE HAYA SUSTENTADO EN LA ESTRATEGIA DE CONTRATACIÓN', condicion: 'La Entidad tendría que haber explicado ahí por qué necesita el documento.' } };
  const pasa = aplicarDesarrollo(h({}), permite, material);
  ok(pasa.paraElProveedor.tipo === 'consulta' && pasa.severidad === 'medio' && /Cuándo está permitido/.test(pasa.analisis), 'si el estándar lo permite con una condición, pasa a consulta');
  ok(aplicarDesarrollo(h({}), { ...permite, lo_permite: { cita: 'salvo que la Entidad lo considere conveniente para sus fines', condicion: permite.lo_permite.condicion } }, material).paraElProveedor.tipo === 'observacion', 'pero solo si esa frase está en el estándar');
  ok(aplicarDesarrollo(h({ origen: 'control' }), permite, material).paraElProveedor.tipo === 'observacion', 'lo que decidió una regla fija no lo cambia el modelo');

  const lineas = lineasDelEstandar(estandar, 'Documentos adicionales para perfeccionar el contrato, presentación de otros documentos sustentados en la estrategia');
  ok(lineas.some((l) => /OTROS DOCUMENTOS, EN CASO SE HAYA SUSTENTADO/.test(l)), 'al modelo se le da la línea del estándar que permite otros documentos', lineas);

  const pedidos: string[] = [];
  const todos = [h({ id: 'uno' }), h({ id: 'dos', titulo: 'Otra', enLasBases: '' }), h({ id: 'tres', titulo: 'Tercera' }), pen, h({ id: 'gen', origen: 'cotejo' })];
  const listos = await desarrollarObservaciones(todos, {
    textos: new Map([['uno', [{ nombre: 'Reglamento de la Ley N° 32069', texto: '44.6 exigencias desproporcionadas e innecesarias' }]], ['dos', []]]),
    dependencias: {
      redactar: async (_s, prompt) => {
        pedidos.push(prompt);
        if (prompt.includes('=== OBSERVACIÓN tres')) throw new Error('sin respuesta');
        return { texto: JSON.stringify({ observaciones: [{ id: 'uno', ...bueno }, { id: 'dos', por_que: 'corto' }] }), entrada: 1, salida: 1 };
      },
    },
  });
  ok(pedidos.length === 2 && !pedidos.join().includes('=== OBSERVACIÓN control-otras'), 'lo que ya viene explicado no se vuelve a escribir', pedidos.length);
  ok(bloquesDelAnalisis(listos[0].analisis).length === 4 && listos[2].analisis === todos[2].analisis && listos.length === 5, 'si una llamada falla, las demás salen y esa conserva su análisis');

  console.log('\n── El Word, el pliego y la edición ──');
  ok(analisisParaWord(d.analisis).startsWith('**Qué dicen las bases**\n'), 'los subtítulos van en negrita');
  const partes = separarHechosYDerecho(d.analisis);
  ok(partes.derecho.length === 1 && partes.hechos.length === 3, 'en el pliego, la norma va al sustento jurídico y el resto al fáctico');
  ok(bloquesDelAnalisis('Un análisis de antes, en un solo párrafo.').length === 1 && !bloquesDelAnalisis('Un análisis de antes, en un solo párrafo.')[0].subtitulo, 'una evaluación anterior se sigue viendo igual');
  ok(CamposEditablesZ.partial().safeParse({ analisis: pen.analisis }).success && CamposEditablesZ.partial().safeParse({ analisis: carta.hallazgo.analisis }).success, 'el análisis largo se puede editar y guardar');
  ok(sinDocumentosInternos('Reglamento, art. 75; documento 19 de César, «Para evaluar las bases»') === 'Reglamento, art. 75' && !/César/.test(sinDocumentosInternos('documento 19 de César')), 'un documento de revisión no se cita como norma');

  const resultado: ResultadoBases = {
    generadoEn: '2026-12-14T12:00:00Z',
    origen: 'pdf',
    estandar: { id: 'be-3', titulo: 'Licitación Pública para el Programa del Vaso de Leche', parecido: 0.9 },
    alternativas: [],
    seccionGeneral: { textos: 100, modificados: 0, faltan: 0 },
    capitulosRevisados: ['CAPÍTULO III — REQUERIMIENTO'],
    hallazgos: [pen, d, carta.hallazgo],
    resumen: 'Resumen.',
  };
  const docx = await informeADocx({ titulo: 'Prueba', documento: 'bases.pdf', resultado, para: 'proveedor' });
  ok(docx.length > 5_000, 'el informe en Word se genera');
  if (process.argv[2]) writeFileSync(process.argv[2], docx);

  console.log(fallos ? `\n❌ ${fallos} fallos` : '\n✅ Todo bien');
  process.exit(fallos ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

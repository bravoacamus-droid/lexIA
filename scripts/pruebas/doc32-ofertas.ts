/**
 * Documento 32 de César, fase 7 (28/12/2026): la evaluación de ofertas.
 *
 *   · la experiencia de una empresa que se fusionó, se escindió o cambió de nombre;
 *   · la oferta económica por controles, con un hallazgo por inconsistencia;
 *   · los documentos sin terminar o simulados, el CIP, las fechas imposibles;
 *   · el requisito mínimo y lo adicional, lado a lado.
 *
 * Sin red ni base. Textos sintéticos; los números de los gastos generales y
 * de los tramos son los del ejemplo de César.
 *   npx tsx scripts/pruebas/doc32-ofertas.ts
 */
import { piezasDeLaOferta, piezasDelCuadroCruzado } from '../../src/lib/evaluacion/acta-complementos';
import { conOtraUnidad } from '../../src/lib/evaluacion/bienes-de-la-oferta';
import { dia, mesesPorMesYAnio, periodoImposible } from '../../src/lib/evaluacion/dias';
import { cipDe, conCipDistinto, conformidadDocumental, evidenciaIncompleta, paginasCitadas } from '../../src/lib/evaluacion/evidencia-de-la-oferta';
import type { FichaRequisito, ResultadoPostor } from '../../src/lib/evaluacion/etapas';
import { hayAccesorias, pideVerificar, revisarPorcentaje, sonDistintas, unidadCanonica } from '../../src/lib/evaluacion/hallazgos-de-la-oferta';
import { exacto } from '../../src/lib/evaluacion/cuentas-exactas';
import { desdeLaColegiatura, sinConfundirElTipo, tiempoQueSiAlcanza } from '../../src/lib/evaluacion/personal';
import { defectoDeLasLetras } from '../../src/lib/evaluacion/letras-del-monto';
import { cerosDeVerdad, comoControl, conCorroboracion, conHallazgos, juzgarIncongruencia, juzgarPrecio, revisarCuentas, versionesDistintas, type AnexoDePrecio } from '../../src/lib/evaluacion/precio';
import { puntajeDelMonto, puntajesPorCuenta, tramosDeMonto } from '../../src/lib/evaluacion/puntajes-por-cuenta';
import { declaracionQueSobra, reorganizacionDe } from '../../src/lib/evaluacion/reorganizacion-societaria';
import { cuadroCruzado } from '../../src/lib/evaluacion/requisito-y-factor';

let fallas = 0;
const ok = (c: boolean, t: string, extra?: unknown) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) {
    fallas++;
    if (extra !== undefined) console.log('   ', JSON.stringify(extra).slice(0, 700));
  }
};
const ficha = (x: Partial<FichaRequisito> = {}): FichaRequisito => ({ id: 'f', requisito: 'Precio de la oferta (Anexo N° 6)', reglaBases: '', documentoPresentado: '', evidencia: [], hallazgo: '', jurisprudencia: [], resultado: 'cumple', confianza: 'alta', ...x });
const hojas = (...t: string[]) => t.map((x, i) => `=== Página ${i + 1} ===\n${x}`).join('\n');

console.log('── La experiencia de una empresa reorganizada ──');
const AJENA = 'CONSTRUCTORA ALFA EJEMPLO S.A.C.';
const PROPIA = 'INGENIERIA BETA EJEMPLO S.A.C.';
const BASES = 'En caso de que el postor sustente su experiencia en la especialidad mediante contrataciones realizadas con privados… Si el postor acredita experiencia de otra persona jurídica como consecuencia de una reorganización societaria, debe presentar adicionalmente el Anexo N° 14.';
const DJ = `ANEXO N° 14 DECLARACIÓN JURADA. El que se suscribe, representante legal de ${PROPIA}, declara que la experiencia que acredita de la empresa ${AJENA} como consecuencia de una reorganización societaria no se encuentra en el supuesto del numeral 72.3.`;
const contrato = { contrato: 'Contrato N° 015-2019-EJ', objeto: 'Mejoramiento de la carretera de ejemplo', cliente: 'Municipalidad de ejemplo' };
const reorg = (texto: string, x: Partial<Parameters<typeof reorganizacionDe>[0]> = {}) => reorganizacionDe({ ajeno: AJENA, propios: [PROPIA], textoOferta: texto, textoBases: BASES, contrato, ...x });
const FUSION = `ESCRITURA PÚBLICA DE FUSIÓN POR ABSORCIÓN. ${PROPIA} absorbe a ${AJENA}, que se extingue sin liquidarse. Reorganización societaria inscrita.`;
const ESCISION = `ESCRITURA PÚBLICA DE ESCISIÓN. ${AJENA} transfiere un bloque patrimonial a ${PROPIA}. Reorganización societaria.`;
const conDJ = reorg(hojas(FUSION, DJ));
ok(conDJ?.clase === 'fusion' && conDJ.efecto === 'computa', 'fusión con la declaración jurada: se computa', conDJ);
const sinDJ = reorg(hojas(FUSION));
ok(sinDJ?.efecto === 'no_computa', 'fusión sin la declaración que piden las bases: no se computa y no se subsana', sinDJ);
const esc = reorg(hojas(`${ESCISION} Contrato N° 015-2019-EJ, Mejoramiento de la carretera de ejemplo, Municipalidad de ejemplo.`, DJ));
ok(esc?.clase === 'escision' && esc.efecto === 'computa', 'escisión con el contrato en el bloque transferido: se computa', esc);
const escSin = reorg(hojas(ESCISION, DJ));
ok(escSin?.efecto === 'comite', 'escisión que no dice si el contrato se transfirió: lo decide el comité', escSin);
const cambio = reorg(hojas(`Partida electrónica. Cambio de denominación social: ${AJENA} pasa a denominarse ${PROPIA}. RUC N° 20111111111.`));
ok(cambio?.clase === 'mismo_nombre_anterior' && cambio.efecto === 'computa', 'cambio de denominación: es la misma persona jurídica', cambio);
const transf = reorg(hojas(`ESCRITURA PÚBLICA DE TRANSFORMACIÓN. ${AJENA} se transforma en ${PROPIA}, conservando su personalidad jurídica.`));
ok(transf?.clase === 'transformacion' && transf.efecto === 'computa' && /8710-2026/.test(transf.nota) && /4678-2026/.test(transf.nota) && /^No exigible/.test(transf.datos.resultado), 'transformación sin declaración: no se exige, y se dice el otro criterio (César, 29/12/2026)', transf);
ok(/78\.1/.test(sinDJ.nota) && /78\.2/.test(sinDJ.nota) && !/similitud/.test(sinDJ.nota) && sinDJ.datos.resultado === 'No subsanable – experiencia no computable', 'fusión sin declaración: dice por qué no entra en el 78.1 ni en el 78.2', sinDJ);
ok(/por similitud/.test(reorg(hojas(ESCISION)).nota), 'en una escisión la 9097-2026 se aplica por similitud, y se dice');
ok(conDJ.datos.titular === AJENA && conDJ.datos.aportante === PROPIA && conDJ.datos.tipo === 'Transferida por fusión' && conDJ.datos.resultado === 'Conforme', 'cada contrato dice de quién es la experiencia y quién la aporta', conDJ.datos);
const sinNombre = reorg(hojas(FUSION, DJ.replace(`de la empresa ${AJENA} `, '')));
ok(sinNombre.efecto === 'comite' && sinNombre.datos.resultado === 'Subsanable', 'la declaración presentada sin el nombre de la empresa se puede subsanar', sinNombre);
ok(reorg(hojas(`ESCRITURA PÚBLICA DE TRANSFORMACIÓN. ${AJENA} con RUC N° 20111111111 se transforma en ${PROPIA}.`), { rucs: ['20222222222'] }).efecto === 'comite', 'una transformación con otro RUC la mira el comité');
ok(declaracionQueSobra(hojas('Contrato', DJ)) === 2 && declaracionQueSobra(hojas('Contrato')) === null, 'la declaración que sobra se ubica');
const nada = reorg(hojas('ANEXO N° 1. Datos del postor.', `CONTRATO suscrito con ${AJENA}.`));
ok(!nada || nada.efecto === 'comite', 'sin documentos que las vinculen, nada se da por acreditado', nada);

console.log('\n── El precio por controles ──');
const obra = (c: object = {}, a: Partial<AnexoDePrecio> = {}): AnexoDePrecio => ({
  pagina: 9, items: [], totalEnNumeros: 1_416_000, totalEnLetras: 'UN MILLON CUATROCIENTOS DIECISEIS MIL CON 00/100 SOLES',
  presupuesto: [{ nombre: 'Obra', costoDirecto: 1_000_000, gastosGenerales: 120_000, utilidad: 80_000, igv: 216_000, ...c }], ...a,
});
const revisar = (a: AnexoDePrecio, x: Partial<Parameters<typeof conHallazgos>[2]> = {}, f = ficha()) => conHallazgos(f, [a], { texto: hojas('ANEXO N° 6'), textoBases: 'Bases', ...x });
const limpia = revisar(obra({ gastosGeneralesPct: 12, utilidadPct: 8 }));
ok(limpia.resultado === 'cumple' && limpia.ofertaRevisada!.hallazgos.length === 0 && limpia.ofertaRevisada!.controles.length === 7, 'una oferta que cuadra no trae ningún hallazgo', limpia.ofertaRevisada);
const gg = revisarPorcentaje({ concepto: 'gastos generales', importe: 450_589.3, porcentaje: 23.1724, bases: [{ nombre: 'costo directo', monto: exacto('1944512.52') }] });
ok(!!gg && /450,590\.22/.test(gg.operacion!) && /0\.92/.test(gg.diferencia!) && /1\.09/.test(gg.consecuencia!) && gg.gravedad === 'bajo', 'el ejemplo de César: 1,944,512.52 × 23.1724 % = 450,590.22, S/ 0.92 de diferencia y S/ 1.09 con IGV, gravedad baja', gg);
ok(!/exclu(?:ir|ye) la oferta\.$|descalific/i.test(gg!.recomendacion), 'y no propone excluir la oferta');
ok(revisarPorcentaje({ concepto: 'utilidad', importe: 89_600, porcentaje: 8, bases: [{ nombre: 'costo directo', monto: exacto(1_000_000) }, { nombre: 'costo directo más gastos generales', monto: exacto(1_120_000) }] }) === null, 'la utilidad también puede ir sobre costo directo más gastos generales');
const igv = revisar(obra({ igv: 200_000 }, { totalEnNumeros: 1_400_000, totalEnLetras: 'UN MILLON CUATROCIENTOS MIL CON 00/100 SOLES' }));
ok(igv.resultado === 'revision_humana' && igv.ofertaRevisada!.hallazgos.some((h) => h.control === 'tributo' && /216,000\.00/.test(h.correcto!)), 'un IGV que no es el 18 % va al comité aunque el total cuadre', igv.ofertaRevisada);
const sinIgv = obra({ igv: null }, { sinIgv: true, totalEnNumeros: 1_200_000, totalEnLetras: 'UN MILLON DOSCIENTOS MIL CON 00/100 SOLES' });
ok(revisar(sinIgv).ofertaRevisada!.hallazgos.some((h) => /declaración de la exoneración/.test(h.titulo)), 'sin IGV y sin la declaración de la exoneración: hay que verificarlo');
ok(!revisar(sinIgv, { texto: hojas('ANEXO N° 6', 'DECLARACIÓN JURADA DE CUMPLIMIENTO DE CONDICIONES PARA LA APLICACIÓN DE LA EXONERACIÓN DEL IGV') }).ofertaRevisada!.hallazgos.length, 'con la declaración, no hay nada que decir');
ok(!revisar(obra(), { texto: hojas('ANEXO N° 6 El postor que goce de alguna exoneración… “Mi oferta no incluye [CONSIGNAR EL IMPUESTO MATERIA DE LA EXONERACIÓN]”') }).ofertaRevisada!.hallazgos.length, 'la frase del formato sin llenar no es una declaración del postor');

const items = [{ descripcion: 'Arroz', cantidad: 10, precioUnitario: 5, subtotal: 50 }, { descripcion: 'Aceite', cantidad: 4, precioUnitario: null, subtotal: null }];
const tabla = (i: AnexoDePrecio['items'], total: number, letras: string): AnexoDePrecio => ({ pagina: 3, items: i, totalEnNumeros: total, totalEnLetras: letras });
const blanco = revisar(tabla(items, 50, 'CINCUENTA CON 00/100 SOLES'));
ok(blanco.resultado === 'revision_humana' && blanco.ofertaRevisada!.hallazgos.some((h) => /sin precio/.test(h.titulo) && /Aceite/.test(h.observacion)), 'una casilla vacía se señala y no se completa', blanco.ofertaRevisada);
const cero = revisar(tabla([items[0], { ...items[1], precioUnitario: 0, subtotal: 0 }], 50, 'CINCUENTA CON 00/100 SOLES'));
ok(cero.ofertaRevisada!.hallazgos.some((h) => /precio cero/.test(h.titulo)) && !cero.ofertaRevisada!.hallazgos.some((h) => /sin precio/.test(h.titulo)), 'un cero escrito no es lo mismo que una casilla vacía');
ok(cerosDeVerdad([{ cantidad: 1, precioUnitario: 0, subtotal: 50 }, { cantidad: 1, precioUnitario: 0, subtotal: 20 }]).every((i) => i.precioUnitario === null), 'los ceros de una columna que no existe no son precios');

const mal = tabla([{ descripcion: 'Material', cantidad: 7_000, precioUnitario: 46, subtotal: 332_000 }], 332_000, 'TRESCIENTOS TREINTA Y DOS MIL CON 00/100 SOLES');
const jm = juzgarPrecio(mal);
const rect = revisar(mal, { textoBases: 'Modalidad de pago: precios unitarios.' }, juzgarIncongruencia(ficha(), mal, jm, 'precios_unitarios'));
ok(rect.montoRectificado === 322_000 && rect.ofertaRevisada!.hallazgos.length === 1 && rect.ofertaRevisada!.hallazgos[0].resultado === 'aritmetico_corregible', 'a precios unitarios el error de cálculo se corrige (78.3) y se dice una sola vez', rect.ofertaRevisada);
ok(rect.ofertaRevisada!.hallazgos[0].filas?.length === 1 && /322,000\.00/.test(rect.ofertaRevisada!.hallazgos[0].filas![0].correcto) && /^Sí/.test(rect.ofertaRevisada!.hallazgos[0].corregible!) && !!rect.ofertaRevisada!.hallazgos[0].enLetras, 'con la fila, los dos montos y si se corrige sin tocar los precios', rect.ofertaRevisada!.hallazgos[0]);
const alzada = revisar(mal, {}, juzgarIncongruencia(ficha(), mal, jm, 'suma_alzada'));
ok(alzada.resultado === 'no_cumple' && alzada.ofertaRevisada!.hallazgos[0].resultado === 'incongruencia', 'a suma alzada no se corrige');
const control = comoControl(alzada);
ok(control?.resultado === 'revision_humana' && /^El comité lo confirma/.test(control.ofertaRevisada!.hallazgos[0].recomendacion), 'si el Anexo N° 6 no era de la admisión, el hallazgo dice que decide el comité');
const letras = tabla([{ descripcion: 'Material', cantidad: 7_000, precioUnitario: 46, subtotal: 322_000 }], 322_000, 'TRESCIENTOS VEINTITRES MIL CON 00/100 SOLES');
const soloLetras = juzgarIncongruencia(ficha(), letras, juzgarPrecio(letras), 'precios_unitarios');
ok(soloLetras.resultado === 'revision_humana' && soloLetras.montoRectificado === undefined && /9409-2026/.test(soloLetras.hallazgo) && /4623-2026/.test(soloLetras.hallazgo), 'si solo las letras difieren y no se confirmó la lectura, decide el comité con las dos posiciones', soloLetras);

console.log('\n── Las clases de César a precios unitarios (29/12/2026) ──');
const PU = 'El contrato se rige por la modalidad de pago de precios unitarios. En caso de divergencia entre el precio en dígitos y en letras, prevalece este último.';
const deTexto = (a: AnexoDePrecio) => conCorroboracion(a, `7000 46 322,000.00 332,000.00 323,000.00 48 336,000.00 ${a.totalEnLetras}`);
const todo = (as: AnexoDePrecio[], bases = PU, texto = hojas('a', 'b', 'ANEXO N° 6', 'ANEXO N° 6')) => conHallazgos(revisarCuentas(ficha(), as, false, bases, texto), as, { texto, textoBases: bases });
const clases = (f: FichaRequisito) => f.ofertaRevisada!.hallazgos.map((h) => h.resultado).join();
const fila = (precioUnitario: number | null, subtotal: number) => [{ descripcion: 'Material', cantidad: 7_000, precioUnitario, subtotal }];
for (const [t, d] of [['UN MILLON SEISCIENTOS CUARENTA Y SIETE MIL CON 00/100', null], ['SESENTA Y CUATRO TRESCIENTOS CINCUENTA MIL CON 00/100', 'orden'], ['TRESCIENTOS MIL VEINTIDOS MIL CON 00/100 SOLES', 'orden'], ['TREINTIDOS MIL Y 50/100 SOLES', null], ['DIEZ Y SEIS MIL DOSCIENTOS SOLES CON VEINTE CENTIMOS', null], ['CIEN MIL CON 00/200 SOLES', 'fraccion'], ['DOSCIENTOS [ilegible] MIL', null], ['', null]] as const)
  ok(defectoDeLasLetras(t) === d, `«${t || '(vacío)'}» → ${d ?? 'es un número posible, o no se sabe'}`, defectoDeLasLetras(t));
const incong = todo([deTexto(letras)]);
ok(incong.resultado === 'no_cumple' && clases(incong) === 'incongruencia' && /^No: hacer valer las letras/.test(incong.ofertaRevisada!.hallazgos[0].corregible!), 'las letras dicen otro monto y consta en la oferta: incongruencia no subsanable', incong);
const desorden = todo([deTexto({ ...letras, totalEnLetras: 'TRESCIENTOS MIL VEINTIDOS MIL CON 00/100 SOLES' })]);
ok(desorden.resultado === 'cumple' && desorden.montoRectificado === 322_000 && clases(desorden) === 'material_intrascendente' && /6589-2026/.test(desorden.hallazgo), '«mil» fuera de lugar no es otro precio: la oferta vale lo que confirman las cuentas', desorden);
const sinMil = todo([deTexto({ ...letras, totalEnLetras: 'TRESCIENTOS VEINTIDOS CON 00/100 SOLES' })]);
ok(sinMil.resultado === 'revision_humana' && clases(sinMil) === 'por_verificar' && /4623-2026/.test(sinMil.hallazgo), 'si solo falta «mil», las dos posiciones y decide el comité', sinMil);
ok(juzgarIncongruencia(ficha(), letras, { ...juzgarPrecio(letras), faltaMil: true }, 'suma_alzada').resultado === 'revision_humana', 'a suma alzada, igual: no se excluye por una palabra');
const doscientos = todo([deTexto({ ...letras, totalEnLetras: 'TRESCIENTOS VEINTIDOS MIL CON 00/200 SOLES' })]);
ok(doscientos.resultado === 'revision_humana' && /1763-2025/.test(doscientos.hallazgo), '«00/200» va al comité con los dos criterios', doscientos);
const prevalece = todo([deTexto({ ...letras, totalEnNumeros: 332_000, totalEnLetras: 'TRESCIENTOS VEINTIDOS MIL CON 00/100 SOLES' })]);
ok(prevalece.resultado === 'cumple' && prevalece.montoRectificado === 322_000 && clases(prevalece) === 'prevalencia', 'las letras coinciden con los precios unitarios: prevalecen, y con ese monto se sigue', prevalece);
const sinPrecios = todo([deTexto({ ...letras, items: fila(null, 322_000), totalEnNumeros: 332_000, totalEnLetras: 'TRESCIENTOS VEINTIDOS MIL CON 00/100 SOLES' })]);
ok(sinPrecios.resultado === 'revision_humana' && /no_verificable/.test(clases(sinPrecios)), 'sin los precios unitarios no se aplica la prevalencia: no verificable', sinPrecios);
const tres = todo([deTexto({ ...letras, totalEnNumeros: 332_000 })]);
ok(tres.resultado === 'revision_humana' && tres.montoRectificado === undefined && /tres montos distintos/.test(tres.hallazgo), 'tres montos distintos no se corrigen solos', tres);
const otra = { ...letras, pagina: 4, items: fila(48, 336_000), totalEnNumeros: 336_000, totalEnLetras: 'TRESCIENTOS TREINTA Y SEIS MIL CON 00/100 SOLES' };
const buena = { ...letras, totalEnLetras: 'TRESCIENTOS VEINTIDOS MIL CON 00/100 SOLES' };
const dosV = todo([deTexto(buena), deTexto(otra)]);
ok(dosV.resultado === 'no_cumple' && clases(dosV) === 'incongruencia' && /9810-2026/.test(dosV.hallazgo), 'dos anexos con distinto precio unitario para lo mismo: no se elige uno', dosV);
ok(versionesDistintas([buena, otra], hojas('a', 'b', 'ANEXO N° 6 ÍTEM N° 1', 'ANEXO N° 6 ÍTEM N° 2')) === null, 'si son de ítems distintos no son dos versiones');
ok(todo([deTexto(buena), deTexto({ ...buena, pagina: 4 })]).resultado === 'cumple', 'el mismo anexo presentado dos veces no es un problema');
ok(todo([deTexto(buena)]).ofertaRevisada!.hallazgos.length === 0, 'la oferta que cuadra sigue limpia');

ok(unidadCanonica('m3') === 'metro cúbico' && unidadCanonica('M2.') === 'metro cuadrado' && unidadCanonica('servicio') === null, 'las unidades se reconocen por su símbolo');
ok(sonDistintas('m3', 'm2') && !sonDistintas('kg', 'Kilogramos') && !sonDistintas('ml', 'metro') && !sonDistintas('caja', 'unidad'), 'solo se comparan las que se conocen');
const u = conOtraUnidad([{ nombre: 'Concreto simple', cantidad: 5, unidad: 'm3' }], [{ nombre: 'Concreto simple', cantidad: 5, unidad: 'm2' }]);
ok(u.length === 1 && revisar(tabla([items[0]], 50, 'CINCUENTA CON 00/100 SOLES'), { unidades: u }).ofertaRevisada!.hallazgos.some((h) => /130-2025/.test(h.sustento)), 'm2 por m3 se señala con el criterio del error material', u);

ok(hayAccesorias('Prestaciones accesorias: Mantenimiento preventivo cada seis meses.') === 'mantenimiento preventivo', 'una prestación accesoria con contenido se reconoce');
for (const t of ['En caso el requerimiento contenga prestaciones accesorias, la oferta económica individualiza los montos correspondientes', 'Prestaciones accesorias: No corresponde. El mantenimiento lo hace la Entidad.', 'Garantía de fiel cumplimiento por prestaciones accesorias: en caso haya mantenimiento, reparación o actividades afines'])
  ok(hayAccesorias(t) === null, `la cláusula de las bases no lo es: «${t.slice(0, 50)}…»`);
const acc = (anexo: string) => revisar(tabla([items[0]], 50, 'CINCUENTA CON 00/100 SOLES'), { texto: hojas('a', 'b', anexo), textoBases: 'Prestación accesoria: mantenimiento preventivo anual.' }).ofertaRevisada!;
ok(acc('ANEXO N° 6 Arroz 50').hallazgos.some((h) => /accesoria/.test(h.titulo)) && acc('ANEXO N° 6 Arroz 40. Mantenimiento preventivo 10').hallazgos.length === 0, 'si el anexo no separa la accesoria, se señala; si la separa, no');
ok(!pideVerificar({ hallazgos: [{ codigo: 'OE-001', control: 'aritmetica', ubicacion: '', ...gg! }], controles: [] }), 'una diferencia de precisión no manda la oferta al comité');
ok(piezasDeLaOferta(igv).some((x) => x.clase === 'tabla' && /OE-001/.test(x.titulo ?? '')), 'los hallazgos salen en los anexos en Word');

console.log('\n── Lo que presentó, ¿está terminado? ──');
const factor = (x: Partial<FichaRequisito> = {}) => ficha({ requisito: 'Plan de calidad', puntaje: 30, puntajeMaximo: 30, documentoPresentado: 'Plan de calidad, página 2', hallazgo: 'Describe la herramienta.', ...x });
const plan = (t: string) => evidenciaIncompleta(factor(), hojas('Carátula', t));
const pend = plan('Gráfico 3. Espacio reservado para la captura de pantalla del módulo de control.');
ok(pend.resultado === 'no_cumple' && pend.puntaje === 0 && pend.subsanable === false && /página 2/.test(pend.hallazgo) && /0\.00 de 30/.test(pend.hallazgo) && !/provisional/.test(pend.hallazgo), 'un espacio reservado: 0.00 puntos, no provisional, con la frase y la página (César, 29/12/2026)', pend);
const conCaso = evidenciaIncompleta(factor({ reglaBases: 'Presentar un caso práctico simulado' }), hojas('Carátula', 'La interfaz mostrada es simulada'));
ok(conCaso.puntaje === 30, 'si las Bases piden un ejercicio, lo simulado es lo pedido', conCaso);
for (const t of ['Captura de pantalla pendiente.', '[INSERTAR IMAGEN DEL TABLERO]', 'Evidencia por adjuntar', 'La interfaz mostrada es simulada'])
  ok(plan(t).resultado === 'no_cumple' && plan(t).puntaje === 0, `se detecta: «${t}»`);
for (const t of ['Las facturas pendientes de pago se registran en el módulo de caja.', 'El supervisor revisa los trabajos pendientes cada semana.', 'Se realizará un simulacro de evacuación.', 'El plan contempla el seguimiento de observaciones pendientes de levantar.'])
  ok(plan(t).resultado === 'cumple' && plan(t).puntaje === 30, `no se confunde con: «${t}»`);
ok(plan('No se acepta insertar la imagen de una firma.').hallazgo === 'Describe la herramienta.', 'la advertencia impresa en los anexos oficiales no es una parte sin terminar');
ok(plan('Atentamente, [CONSIGNAR CIUDAD Y FECHA]').puntaje === 30, 'un dato del formato sin llenar se avisa y no quita el puntaje');
const ref = plan('Imagen referencial del equipo.');
ok(ref.resultado === 'cumple' && ref.puntaje === 30 && /Para tener en cuenta/.test(ref.hallazgo), 'una imagen referencial se avisa y no quita puntaje');
ok(JSON.stringify(paginasCitadas({ documentoPresentado: 'Plan (págs. 437 a 440)', evidencia: [{ documento: 'Anexo', ubicacion: 'Páginas 12, 14 y 15', cita: '' }] })) === '[12,14,15,437,438,439,440]', 'se leen las páginas y los rangos que cita la ficha');
const iso = conformidadDocumental(factor({ requisito: 'Gestión de calidad', reglaBases: 'ISO 9001', documentoPresentado: 'Certificado ISO 9001', hallazgo: 'El certificado está vigente.' }));
ok(/no se consultó el registro/.test(iso.hallazgo) && iso.puntaje === 30 && conformidadDocumental(iso).hallazgo === iso.hallazgo, 'un ISO dice que la conformidad es documental, una sola vez');

console.log('\n── El profesional: CIP, fechas y colegiatura ──');
const P = 'Juan Ejemplo Prueba Ficticio';
const conCip = hojas('ANEXO N° 16. Juan Ejemplo Prueba Ficticio, con CIP N° 123456', 'CERTIFICADO otorgado al Ing. JUAN EJEMPLO PRUEBA FICTICIO, CIP 123465, como residente.');
ok(cipDe(conCip, P).length === 2, 'dos CIP distintos de la misma persona', cipDe(conCip, P));
const cip = conCipDistinto(ficha({ items: [{ item: 'Residente', persona: P, resultado: 'cumple', exigido: '', acreditado: '', observaciones: [], documentos: [] }] }), conCip);
ok(cip.resultado === 'cumple' && /123456 \(página 1\) y 123465 \(página 2\)/.test(cip.hallazgo), 'se avisa con sus páginas y no cambia el resultado', cip.hallazgo);
ok(cipDe(hojas('Juan Ejemplo Prueba Ficticio. Supervisor: Ing. Otra Persona Distinta, CIP 99999'), P).length === 0, 'el CIP de otra persona no se le atribuye');
ok(dia('31/02/2020') === null && dia('29/02/2020') !== null && dia('30/06/2024') !== null, 'el 31 de febrero no existe; el 29 de un bisiesto, sí');
ok(/no existe/.test(periodoImposible({ desde: '01/02/2020', hasta: '31/02/2020' }) ?? '') && /antes de empezar/.test(periodoImposible({ desde: '01/05/2021', hasta: '01/02/2021' }) ?? '') && periodoImposible({ desde: '01/02/2020', hasta: 'actualidad' }) === null && periodoImposible({ desde: '', hasta: '' }) === null, 'fechas imposibles y períodos al revés se dicen; una fecha que falta, no');
const desde = 'Experiencia mínima de 24 meses, computados desde la colegiatura';
ok(/anterior a la colegiatura/.test(String(desdeLaColegiatura({ desde: '01/01/2018', hasta: '31/12/2018' }, '15/06/2019', desde).incongruente)), 'lo anterior a la colegiatura no se cuenta si las Bases cuentan desde ella');
ok(desdeLaColegiatura({ desde: '01/01/2019', hasta: '31/12/2020' }, '15/06/2019', desde).desde === '15/06/2019', 'un período partido se cuenta desde la colegiatura');
ok(desdeLaColegiatura({ desde: '01/01/2018', hasta: '31/12/2018' }, '15/06/2019', 'Experiencia mínima de 24 meses').incongruente === undefined, 'si las Bases no lo piden, no se recorta');
// Prueba con IA del 28/12/2026: las dos lecturas negaron «el tipo de obra» por la fecha.
const VIAS = { especialidades: ['viales'], subespecialidades: ['Vías urbanas'], fuente: 'nombrada' } as unknown as Parameters<typeof sinConfundirElTipo>[1];
const porFecha = { cumpleTipo: false, cargoCoincide: true, motivoTipo: 'El período desde el 01/01/2019 es anterior a la fecha de colegiatura, por lo que no es computable según las Bases.', obraOServicio: 'Mejoramiento de pistas de la avenida Modelo' };
const partido = sinConfundirElTipo({ ...porFecha, recorte: 'no se cuenta lo anterior' }, VIAS);
ok(partido.cumpleTipo === null && partido.enDuda === undefined, 'el período ya recortado se cuenta: la fecha no es el tipo de obra', partido);
ok(/colegiatura/.test(String(sinConfundirElTipo(porFecha, VIAS).enDuda)), 'si no se pudo recortar, decide el comité');
const veredas = sinConfundirElTipo({ cumpleTipo: false, cargoCoincide: true, motivoTipo: 'La obra es de creación de veredas, no de vías urbanas', obraOServicio: 'Creación de veredas de la calle Dos' }, VIAS);
ok(veredas.cumpleTipo === null && /subespecialidad que piden/.test(String(veredas.enDuda)), 'negar una obra que sí es de la subespecialidad va al comité', veredas);
ok(sinConfundirElTipo({ cumpleTipo: false, cargoCoincide: true, motivoTipo: 'La obra es una edificación escolar', obraOServicio: 'Mejoramiento de la institución educativa Ejemplo' }, VIAS).cumpleTipo === false, 'la obra de otra especialidad sigue sin computarse');
ok(sinConfundirElTipo({ cumpleTipo: false, motivoTipo: 'El servicio es de limpieza y no de vigilancia', obraOServicio: 'Servicio de limpieza' }, null).cumpleTipo === false, 'en servicios, el tipo distinto sigue sin computarse');
ok(mesesPorMesYAnio({ desde: '01/02/2022', hasta: '31/02/2023' }) === 13 && mesesPorMesYAnio({ desde: '01/05/2021', hasta: '31/02/2021' }) === null, 'con un día que no existe, los meses salen del mes y el año');
const treinta = { delTipo: 30.5, exigidos: 24 };
ok(tiempoQueSiAlcanza(['Incluye un período anterior a la colegiatura', 'La fecha de fin no existe'], treinta) !== null, 'si la cuenta alcanza y solo se objetan fechas, decide el comité');
ok(tiempoQueSiAlcanza(['No presenta el título profesional'], treinta) === null && tiempoQueSiAlcanza(['Solo acredita 12 meses'], { delTipo: 12, exigidos: 24 }) === null, 'un documento que falta, o los meses que no alcanzan, no se levantan');

console.log('\n── El requisito mínimo y lo adicional ──');
const ESCALA = 'M >= S/ 1,500,000.00: 30 puntos; S/ 1,000,000.00 <= M < S/ 1,500,000.00: 20 puntos; S/ 800,000.00 <= M < S/ 1,000,000.00: 10 puntos';
for (const [monto, pts] of [[500_000, 0], [650_000, 0], [850_000, 10], [1_000_000, 20], [1_400_000, 20], [1_500_000, 30]] as const) {
  const f = puntajeDelMonto(factor({ requisito: 'Experiencia adicional del postor' }), tramosDeMonto(ESCALA), monto);
  ok(f.puntaje === pts, `S/ ${monto.toLocaleString('es-PE')} → ${pts} puntos`, f.puntaje);
}
const postor = (monto: number, estado: FichaRequisito['resultado'] = 'cumple'): ResultadoPostor => {
  const persona = (n: string, exigidos: number, acreditados: number) => ({ cargo: `Cargo ${n}`, profesional: `Persona ${n}`, exigidos, acreditados });
  const calificacion = [
    ficha({ id: 'a', requisito: 'Experiencia del postor en la especialidad', resultado: estado, montosDeLaExperiencia: { exigido: 500_000, declarado: monto, computable: monto }, montoComputable: monto }),
    ficha({ id: 'b', requisito: 'Experiencia del personal clave', personalVerificado: [persona('Uno', 60, 96), persona('Dos', 36, 48), persona('Tres', 36, 72), persona('Cuatro', 24, 36)] }),
  ];
  const evaluacion = puntajesPorCuenta(
    [
      factor({ id: 'c', requisito: 'Experiencia del postor en la especialidad', reglaBases: ESCALA }),
      factor({ id: 'd', requisito: 'Experiencia adicional del personal clave', puntaje: 40, puntajeMaximo: 40, reglaBases: 'Si el 50 % o más del personal clave supera en dos (2) años adicionales la experiencia: 40 puntos; menos del 50 %: 20 puntos' }),
    ],
    calificacion,
    [],
  );
  return { postor: 'Postor', etapas: [{ etapa: 'calificacion', fichas: calificacion, resultado: estado, subsanaciones: [], fundamento: '' }, { etapa: 'evaluacion', fichas: evaluacion, resultado: 'cumple', subsanaciones: [], fundamento: '' }], resultadoFinal: '' } as unknown as ResultadoPostor;
};
const c650 = cuadroCruzado(postor(650_000))!;
ok(c650.filas[0].calificacion === 'cumple' && c650.filas[0].supera === false && c650.puntajes[0].puntaje === 0, 'S/ 650 000 califica y no puntúa: no descalifica', c650.filas[0]);
ok(cuadroCruzado(postor(450_000, 'no_cumple'))!.filas[0].calificacion === 'no_cumple', 'S/ 450 000 no llega al mínimo');
ok(c650.filas.slice(1).map((f) => f.supera).join() === 'true,false,true,false' && c650.filas.slice(1).every((f) => f.calificacion === 'cumple') && /2 de 4 .*50 %/.test(c650.puntajes[1].detalle) && c650.puntajes[1].puntaje === 40, 'cuatro profesionales: los cuatro califican y dos superan (50 %)', c650);
ok(piezasDelCuadroCruzado(postor(650_000)).some((x) => x.clase === 'tabla'), 'el cuadro sale en los anexos en Word');
ok(cuadroCruzado({ etapas: [] }) === null, 'sin esos datos, no hay cuadro');

console.log(fallas ? `\n❌ ${fallas} fallas` : '\n✅ Todo en verde');
process.exit(fallas ? 1 : 0);

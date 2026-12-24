/**
 * La entrada nueva del generador de requerimientos (propuesta v4 de César,
 * 14/12/2026): vías y tipos, clasificación, búsqueda de fichas y alertas.
 *
 * Sin base y sin IA. Con `--red` además consulta de verdad las dos páginas
 * públicas de Perú Compras (homologación y catálogos).
 *
 * Uso: npx tsx scripts/pruebas/generador-v4.ts [--red]
 */
import { obtenerPlantilla, catalogoPlantillas, listarPlantillas } from '../../src/lib/generadores/plantillas';
import { condicionesPorDefecto, ensamblarRequerimiento, respuestasVacias, type RespuestasRequerimiento } from '../../src/lib/generadores/ensamblador';
import { controlesDelDocumento } from '../../src/lib/generadores/controles-del-documento';
import { buscarEnDic, pasajeACandidata, RUBROS_SIN_TEXTO } from '../../src/lib/generadores/fichas/dic-texto';
import { parteDeCandidata } from '../../src/lib/generadores/fichas/dic';
import { entrevistaVacia, preguntasPendientes, turno } from '../../src/lib/generadores/entrevista-adaptativa';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { OBJETOS, TIPOS, VIAS, objetosDe, tiposDe, topeDeContratoMenor } from '../../src/lib/generadores/rutas';
import { clasificar, objetoDe, preguntaDeSeguimiento } from '../../src/lib/generadores/clasificar';
import { buscarHomologadas, palabrasClave, type FichaHomologada } from '../../src/lib/generadores/fichas/homologacion';
import { leerResultados } from '../../src/lib/generadores/fichas/catalogo';
import { consultarFuentes } from '../../src/lib/generadores/fichas/consultar';
import { rubroProbable } from '../../src/lib/generadores/fichas/dic';
import { expedienteVacio } from '../../src/lib/generadores/fichas/expediente';
import { ExpedienteSchema, type Candidata, type Expediente } from '../../src/lib/generadores/fichas/tipos';
import {
  alertasDeRuta,
  consultaVencida,
  denominacionDelExpediente,
  firmaDeItem,
  fuentesPendientes,
  ponerConsulta,
  quitarItem,
  relatoDelExpediente,
} from '../../src/lib/generadores/fichas/reglas';
import { normalizarRespuestas } from '../../src/lib/generadores/ensamblador';

let fallas = 0;
const ok = (c: unknown, t: string) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) fallas++;
};

// ── Vías y tipos ──────────────────────────────────────────────────────
for (const x of TIPOS.filter((y) => y.plantilla)) {
  const p = obtenerPlantilla(x.plantilla!);
  ok(p && (p.familia === 'menor_8_uit') === (x.via === 'menor'), `${x.id} ${x.nombre}: su formato existe y es de su vía`);
}

// ── El formato para catálogo (César, 14/12/2026) ─────────────────────
for (const id of ['cat-bienes', 'cat-servicios']) {
  const p = obtenerPlantilla(id)!;
  const ids: string[] = [];
  const recorrer = (s: Array<{ id: string; subsecciones?: unknown[] }>) => s.forEach((x) => (ids.push(x.id), recorrer((x.subsecciones ?? []) as typeof s)));
  recorrer(p.secciones);
  const texto = JSON.stringify(p.secciones);
  ok(!ids.some((x) => /calificacion|experiencia|requisitos_contratista|prestaciones_accesorias|subcontratacion|adelanto/.test(x)), `${id}: sin requisitos de calificación, experiencia ni prestaciones accesorias`);
  ok(/aceptación de la orden de (?:compra|servicio)/.test(texto), `${id}: el plazo corre desde la aceptación de la orden`);
  ok(/regulada en (?:su|la) Ficha-producto/.test(texto), `${id}: la garantía es la de la ficha-producto`);
  ok(/finalidad_publica/.test(texto) && /anticorrupcion/.test(texto) && /solicitante/.test(texto), `${id}: conserva la estructura del formato general`);
  ok(!/tiene_prestaciones_accesorias|permite_pago_anticipado/.test(texto) && p.validaciones.every((v) => texto.includes(`"validacion":"${v.id}"`)), `${id}: nada depende de lo que se quitó`);
}
ok(/no se puede pedir la instalación/.test(JSON.stringify(obtenerPlantilla('cat-bienes')!.secciones)), 'avisa que no se piden condiciones fuera de la ficha (el aire acondicionado)');
ok(!!obtenerPlantilla('ps-bienes-general')!.secciones.find((s) => s.id === 'requisitos_calificacion'), 'el formato general no se toca');

// ── Consultoría menor: Anexo 2 con condiciones de la consultoría (César, 14/12/2026) ──
{
  const cm = obtenerPlantilla('uit-consultoria')!;
  const tdr = obtenerPlantilla('uit-tdr')!;
  const ids = (p: typeof cm) => {
    const fuera: string[] = [];
    const ver = (ss: typeof p.secciones) => ss.forEach((s) => (fuera.push(s.id), ver(s.subsecciones ?? [])));
    ver(p.secciones);
    return fuera;
  };
  const de = (p: typeof cm, id: string) => {
    let hallada: (typeof p.secciones)[number] | undefined;
    const ver = (ss: typeof p.secciones) => ss.forEach((s) => (s.id === id ? (hallada = s) : ver(s.subsecciones ?? [])));
    ver(p.secciones);
    return hallada;
  };
  const tipo = (id: string) => TIPOS.find((x) => x.id === id);
  ok(tipo('M04')?.plantilla === 'uit-consultoria' && tipo('M02')?.plantilla === 'uit-tdr', 'M04 va a la consultoría menor y M02 sigue en el Anexo 2');
  ok(cm.familia === 'menor_8_uit' && cm.origen === tdr.origen, 'sigue siendo contrato menor (se cobra como tal) y sale del Anexo 2');
  ok(['asistencia_tecnica', 'soporte_metodologico', 'plazo_respuestas'].every((x) => ids(cm).includes(x)) && !ids(cm).includes('mantenimiento') && !ids(cm).includes('soporte_tecnico'), 'trae las accesorias y el plazo de respuestas de la consultoría, sin mantenimiento ni soporte de equipos');
  ok(de(cm, 'entregables')?.condicion === undefined && de(tdr, 'entregables')?.condicion === 'tiene_entregables', 'el entregable no se apaga en la consultoría; en el Anexo 2 sí');
  ok(/consultoría/.test(de(cm, 'verificaciones')?.titulo ?? '') && /del bien/.test(de(tdr, 'verificaciones')?.titulo ?? ''), 'la conformidad se verifica con revisiones de la consultoría, no «del bien»');
  ok(de(cm, 'plazo_respuestas')?.condicion === 'fija_plazo_respuestas', 'el plazo de respuestas va «de corresponder»');
  ok(ids(tdr).includes('mantenimiento') && !ids(tdr).includes('plazo_respuestas'), 'el Anexo 2 no se toca');
  const d = ensamblarRequerimiento(cm, { ...respuestasVacias(), condiciones: condicionesPorDefecto(cm) }, { cuantia: 30000 });
  ok(/Plazo para respuestas entre las partes/.test(d.markdown) && /CONSULTORÍA MENOR A 8 UIT/.test(d.markdown), 'el documento sale con lo nuevo');
}

// ── Controles sobre el documento armado (R07, R10, R16, R17, R24) ────
{
  const armar = (id: string, r: Partial<RespuestasRequerimiento>) => {
    const vacias = respuestasVacias();
    return ensamblarRequerimiento(obtenerPlantilla(id)!, { ...vacias, ...r, condiciones: { ...vacias.condiciones, ...(r.condiciones ?? {}) } }, { cuantia: 100000 }).avisos;
  };
  const de = (avisos: Array<{ validacion: string; mensaje: string }>, c: string) => avisos.filter((a) => a.validacion === c);
  ok(listarPlantillas().every((p) => !ensamblarRequerimiento(p, { ...respuestasVacias(), condiciones: condicionesPorDefecto(p) }, { cuantia: 100000 }).avisos.some((a) => /^R\d\d$/.test(a.validacion))), 'ningún formato vacío dispara un control, ni con sus textos fijos entre corchetes');

  const r07 = de(armar('ps-bienes-general', { redacciones: { caracteristicas_tecnicas: 'Laptop marca Lenovo, modelo T14s o similar, de 16 GB de memoria.' } }), 'R07');
  ok(r07.length === 1 && /Lenovo/.test(r07[0].mensaje) && /o similar/.test(r07[0].mensaje), 'R07: avisa la marca, el modelo y el «o similar»');
  ok(de(armar('ps-bienes-general', { redacciones: { caracteristicas_tecnicas: 'Laptop con procesador de 8 núcleos y 16 GB de memoria.' } }), 'R07').length === 0, 'R07: una descripción por desempeño no avisa');

  const pen = { condiciones: { tiene_otras_penalidades: true }, tablas: { otras_penalidades: [['1', 'Por no usar el uniforme', 'Según informe del área usuaria', ''], ['2', 'Por entregar tarde el informe', '2 % de la UIT por día', 'Informe del supervisor']] } };
  const r16 = de(armar('ps-bienes-general', pen), 'R16');
  ok(r16.length === 2 && r16.every((a) => /N\.° 1/.test(a.mensaje)), 'R16: la penalidad sin cifra ni procedimiento avisa; la que los tiene, no');
  ok(de(armar('ps-bienes-general', { tablas: pen.tablas }), 'R16').length === 0, 'R16: si las otras penalidades no van en el documento, no avisa');

  const vaso = (entregas: string[][]) => armar('ps-vaso-de-leche', { tablas: { items: [['1', '1000', 'kg', 'Producto']], cronograma_entregas: entregas } });
  const r10 = de(vaso([['1', '30 días', '400', 'kg'], ['2', '60 días', '500', 'kg']]), 'R10');
  ok(r10.length === 1 && /900/.test(r10[0].mensaje) && /1000|1 000|1,000/.test(r10[0].mensaje), 'R10: las entregas que no suman lo pedido avisan');
  ok(de(vaso([['1', '30 días', '400', 'kg'], ['2', '60 días', '600', 'kg']]), 'R10').length === 0, 'R10: si suman lo pedido, no');
  ok(de(vaso([['1', '30 días', '400', 'kg'], ['2', '60 días', '2', 't']]), 'R10').length === 0, 'R10: con unidades distintas no se suma');

  const p = obtenerPlantilla('ps-servicios-general')!;
  const md = (pago: string) => `# REQUERIMIENTO\n\n## 8.2 Forma y requisitos de pago\n\n${pago}\n\n## 9. FUNCIONARIO\n\nNombre: [DATO POR CONFIRMAR]\n`;
  const r17 = de(controlesDelDocumento(p, respuestasVacias(), md('Primer pago: 30 % a la conformidad del entregable 1.\nSegundo pago: 60 % a la conformidad del entregable 2.'), () => false), 'R17');
  ok(r17.length === 1 && /90 %/.test(r17[0].mensaje), 'R17: los pagos parciales que no suman 100 avisan');
  ok(de(controlesDelDocumento(p, respuestasVacias(), md('Primer pago: 40 % del monto.\nSegundo pago: 60 % del monto.\nSe descuentan las penalidades hasta el 10 %.'), () => false), 'R17').length === 0, 'R17: si suman 100, no (la penalidad no cuenta)');
  const r24 = de(controlesDelDocumento(p, respuestasVacias(), md('Pago único.'), () => false), 'R24');
  ok(r24.length === 1 && /Queda un dato por confirmar en «9\. FUNCIONARIO»/.test(r24[0].mensaje), 'R24: un dato por confirmar que quedó en el documento avisa, con su apartado');
  ok(de(controlesDelDocumento(p, respuestasVacias(), '## 1. Uno\n\n> *[Consignar la cantidad de horas]*\n', () => false), 'R24').length === 0, 'R24: las notas del formato no cuentan');
}
const usadas = new Set(TIPOS.map((x) => x.plantilla));
ok(catalogoPlantillas().every((p) => usadas.has(p.id)), 'ningún formato se queda sin entrada');
ok(VIAS.every((v) => OBJETOS.filter((o) => tiposDe(v, o).length > 0).length === objetosDe(v).length), 'los objetos de cada vía son los que tienen tipo');
ok(topeDeContratoMenor(2026) === 44000, '8 UIT de 2026 son S/ 44 000');
ok(topeDeContratoMenor(2031) === null, 'sin la UIT del año no se inventa el tope');

// ── «Ayúdame a identificarlo» ─────────────────────────────────────────
const objetos: Array<[string, string | null]> = [
  ['Necesitamos contratar la limpieza de las oficinas por un año', 'servicios'],
  ['Adquisición de insumos de limpieza', 'bienes'],
  ['Compra de uniformes para el personal', 'bienes'],
  ['Servicio de consultoría para el diagnóstico de procesos', 'consultoria'],
  ['Supervisión de la obra de saneamiento', 'consultoria_obra'],
  ['Construcción de un módulo de atención', 'obras'],
  ['Adquisición de materiales para la construcción de veredas', 'bienes'],
  ['Servicio de mantenimiento de equipos informáticos', 'servicios'],
  ['Elaboración del expediente técnico del puente', 'consultoria_obra'],
  ['Suministro de combustible para los vehículos', 'bienes'],
  ['Laptops para las brigadas', 'bienes'],
  ['algo que todavía no definimos', null],
];
for (const [texto, o] of objetos) ok(objetoDe(texto) === o, `«${texto}» → ${o ?? 'sin decidir'} (${objetoDe(texto)})`);
ok(clasificar('Leche para el programa del Vaso de Leche', { via: 'seleccion' }).tipo === 'P03', 'Vaso de Leche lleva a su formato');
ok(clasificar('Servicio de mantenimiento vial de caminos', { via: 'seleccion' }).tipo === 'P07', 'mantenimiento vial lleva a su formato');
ok(clasificar('Compra de sillas', { monto: 44000, anio: 2026 }).via === 'menor', '8 UIT exactas caben como contrato menor (el límite es inclusivo)');
ok(clasificar('Compra de sillas', { monto: 44000.01, anio: 2026 }).via === 'seleccion', 'un céntimo más ya no');
ok(clasificar('Compra de sillas').via === null, 'sin monto no se propone la vía');
ok(clasificar('Construcción de un puente', { via: 'catalogo' }).via === null, 'una obra no va por catálogo');
ok(clasificar('Construcción de un local', { via: 'seleccion' }).tipo === null, 'en obras el tipo lo elige la persona si no dice quién diseña');
ok(preguntaDeSeguimiento('limpieza de oficinas', 'servicios')?.pregunta.includes('materiales'), 'a la limpieza se le pregunta por los materiales');

// ── Homologación ──────────────────────────────────────────────────────
const f = (nombre: string, estado = true, codCUBSO = ''): FichaHomologada => ({ nombre, nomTecnico: nombre, estado, codCUBSO, version: '1' });
const lista = [
  f('Servicio de limpieza y descolmatación de ríos y quebradas', false),
  f('Servicio de limpieza de oficinas'),
  f('Equipo de aire acondicionado tipo split de 24 000 BTU/h', true, '4010170100362840'),
  f('Equipo de protección respiratoria'),
  f('Equipo de rayos X'),
  f('Guante quirúrgico estéril'),
];
ok(buscarHomologadas(lista, { nombre: 'Servicio de limpieza de oficinas' })[0]?.nombre === 'Servicio de limpieza de oficinas', 'la más parecida va primero');
ok(buscarHomologadas(lista, { nombre: 'Servicio de limpieza de las oficinas de la sede central, con 6 operarios de lunes a sábado de 7:00 a 15:00' })[0]?.nombre === 'Servicio de limpieza de oficinas', 'un nombre con horario y personal también la encuentra');
ok(buscarHomologadas(lista, { nombre: 'Equipos de cómputo' }).length === 0, '«equipos» solo no basta para proponer una ficha');
ok(buscarHomologadas(lista, { nombre: 'Climatizador', cubso: '4010170100362840' })[0]?.cubso === '4010170100362840', 'con el CUBSO se encuentra aunque el nombre no se parezca');
ok(buscarHomologadas(lista, { nombre: 'Uniformes' }).length === 0, 'lo que no está no sale');
ok(palabrasClave('Guantes quirúrgicos').join() === palabrasClave('guante quirúrgico').join(), 'singular y plural son lo mismo');

// ── Catálogo: se lee la página del buscador ───────────────────────────
const pagina = `Se han encontrado <strong>3,703</strong> Fichas
 <input class="agreement-chk" data-filter="VIGENTE&#x2022;EXT-CE-2024-3 MATERIALES DE LIMPIEZA"> <label>mat (3703)</label>
 <input class="category-chk" data-filter="PAPEL HIGIENICO"> <label>Papel higienico (3703)</label>`;
const leida = leerResultados(pagina);
ok(leida.total === 3703 && leida.candidatas[0]?.nombre === 'Papel higienico' && leida.candidatas[0].cantidad === 3703, 'se lee la categoría y cuántas fichas hay');
ok(leida.candidatas[0]?.detalle?.includes('EXT-CE-2024-3'), 'con su acuerdo marco');
ok(leerResultados('<p>nada</p>').candidatas.length === 0, 'sin resultados no se inventa ninguno');

ok(rubroProbable('Leche evaporada')?.numero === 2, 'DIC: la leche es de alimentos');
ok(rubroProbable('Alimento para animales')?.numero === 10, 'DIC: el alimento para animales no');
ok(rubroProbable('Silla giratoria') === null, 'DIC: si no se sabe, no se propone');

// ── Alertas ───────────────────────────────────────────────────────────
const ficha: Candidata = { id: 'x', nombre: 'Servicio de limpieza de oficinas', version: '2', resolucion: 'R.M. N° 1-2026', vigente: true };
const base = (c: Partial<Expediente> = {}): Expediente => ({
  ...expedienteVacio('seleccion'),
  objeto: 'servicios',
  tipo: 'P05',
  que: 'Servicio de limpieza de oficinas. Para la sede central',
  monto: 'S/ 370,000.00',
  items: [{ id: 'i1', nombre: 'Servicio de limpieza', cantidad: '12', unidad: 'meses', resultados: {}, decisiones: {} }],
  ...c,
});
const controles = (e: Expediente) => alertasDeRuta(e, 2026).map((a) => a.control);
ok(controles(base({ via: 'menor', tipo: 'M02' })).includes('R01'), 'monto mayor de 8 UIT como contrato menor: R01');
ok(!controles(base({ via: 'menor', tipo: 'M02', monto: '44 000' })).includes('R01'), '8 UIT exactas no avisan');
ok(controles(base({ monto: '' })).includes('R03'), 'sin monto: cuantía pendiente');
{
  const sinUit = alertasDeRuta(base({ via: 'menor', tipo: 'M02' }), 2099).filter((a) => a.control === 'R01');
  ok(sinUit.length === 1 && /Falta la UIT de 2099/.test(sinUit[0].titulo) && sinUit[0].nivel === 'aviso', 'sin la UIT del año, R01 avisa que no comprobó el tope (no calla ni bloquea)');
}
ok(controles(base({ monto: 'por definir' })).includes('R03'), 'un monto que no se entiende es pendiente, no cero');
ok(fuentesPendientes(base(), base().items[0]).join() === 'FH,FT,CEAM', 'el DIC no está pendiente si no hay ficha técnica');
ok(fuentesPendientes(base({ objeto: 'obras' }), base().items[0]).join() === 'FH', 'en obras solo se busca homologación');

const con = (decisiones: Expediente['items'][0]['decisiones'], c: Partial<Expediente> = {}) =>
  base({ ...c, items: [{ ...base().items[0], decisiones }] });
const d = (decision: 'total' | 'parcial' | 'no_corresponde', x: Partial<Candidata> | null = null) => ({
  decision,
  fecha: '2026-12-14T12:00:00Z',
  ...(x ? { ficha: { ...ficha, ...x } } : {}),
});
ok(controles(con({ FH: d('total', {}), FT: d('total', {}) })).includes('R39'), 'homologación y ficha técnica sobre lo mismo: R39');
ok(controles(con({ CEAM: d('total', {}) })).includes('R36'), 'está en catálogo y va por otra vía: R36');
ok(!controles(con({ CEAM: d('total', {}) }, { via: 'catalogo', tipo: 'C02' })).includes('R36'), 'si ya va por catálogo, no avisa');
ok(controles(con({ FT: d('total', {}) })).includes('R38'), 'ficha técnica sin su DIC: R38');
ok(alertasDeRuta(con({ FT: d('total', {}) }, { objeto: 'bienes', tipo: 'P01' }), 2026).some((a) => a.propone?.tipo === 'P02'), 'un bien con ficha técnica propone el formato de subasta inversa');
ok(controles(con({ FH: d('total', { vigente: false }) })).includes('R34'), 'una ficha en revisión no se puede exigir: R34');

const item = { ...base().items[0] };
item.consultadoCon = firmaDeItem(item, 'Ayacucho');
ok(!consultaVencida(item, ' ayacucho '), 'un espacio o una mayúscula no obligan a repetir la consulta');
ok(consultaVencida({ ...item, cantidad: '24' }, 'Ayacucho') && consultaVencida(item, 'Lima'), 'otra cantidad u otro lugar, sí (R40)');

// ── Lo que va al generador y lo que se guarda ─────────────────────────
const relato = relatoDelExpediente(con({ FH: d('parcial', {}), CEAM: d('no_corresponde') }));
ok(relato.includes('versión 2') && relato.includes('no inventar'), 'la ficha confirmada va al relato con su resolución');
ok(!relato.includes('catálogo aplicable'), 'lo descartado no va');
ok(!relatoDelExpediente(base({ respuesta: 'Aún no lo sé' })).includes('Aún no lo sé'), '«Aún no lo sé» no se redacta');
ok(relatoDelExpediente(base({ que: 'x'.repeat(3000), detalle: 'y'.repeat(2000), paraQue: 'z'.repeat(2000), resultado: 'w'.repeat(2000) })).length <= 16_000, 'el relato cabe en la ruta');
ok(denominacionDelExpediente(base()) === 'Servicio de limpieza de oficinas', 'el nombre es la primera frase');
ok(ExpedienteSchema.safeParse(con({ FH: d('total', {}) })).success, 'el expediente pasa el esquema de la ruta');
ok(normalizarRespuestas({ expediente: base() }, 'x').expediente?.tipo === 'P05', 'el expediente no se pierde al guardar');

for (const [que, nombre] of [
  ['Necesitamos contratar el servicio de limpieza de oficinas', 'Servicio de limpieza de oficinas'],
  ['Se requiere la adquisición de uniformes', 'Adquisición de uniformes'],
  ['Necesitamos comprar llantas', 'Comprar llantas'],
  ['Necesitamos el servicio de limpieza de las oficinas, con 6 operarios de lunes a sábado de 7:00 a 15:00. El contratista pone equipos', 'Servicio de limpieza de las oficinas'],
  ['Servicio de pintado del local de Jr. Los Ejemplos 101. Incluye materiales', 'Servicio de pintado del local de Jr. Los Ejemplos 101'],
  ['Requerimiento de papel bond', 'Requerimiento de papel bond'],
] as const)
  ok(denominacionDelExpediente(base({ que })) === nombre, `«${que}» se llama «${nombre}»`);
{
  const conEnlace = con({ FH: d('total', { url: 'javascript:alert(1)', resolucionUrl: 'https://www.gob.pe/x' }) });
  const leida = ExpedienteSchema.parse(conEnlace).items[0].decisiones.FH!.ficha!;
  ok(leida.url === undefined && leida.resolucionUrl === 'https://www.gob.pe/x', 'solo se guardan enlaces web');
}

// ── La consulta sobre el ítem ─────────────────────────────────────────
{
  const sin = { FH: { estado: 'sin_candidatas' as const, candidatas: [], consultadoEn: '2026-12-14T12:00:00Z', nota: 'No hay.' }, CEAM: { estado: 'sin_candidatas' as const, candidatas: [], consultadoEn: '2026-12-14T12:00:00Z' } };
  const una = { ...base(), ...ponerConsulta(base(), 'i1', sin) };
  ok(!una.items[0].decisiones.FH && !una.items[0].decisiones.CEAM, 'no encontrar nada no se da por resuelto: lo confirma la persona (R33)');
  const decidida = { ...una, items: [{ ...una.items[0], decisiones: { FT: d('total', {}) } }] };
  const igual = { ...decidida, ...ponerConsulta(decidida, 'i1', sin) };
  ok(igual.items[0].decisiones.FT && igual.historial.length === 0, 'volver a buscar lo mismo respeta lo decidido');
  const otra = { ...decidida, items: [{ ...decidida.items[0], cantidad: '24' }] };
  const vuelta = { ...otra, ...ponerConsulta(otra, 'i1', sin) };
  ok(!vuelta.items[0].decisiones.FT && vuelta.historial.length === 1, 'si cambió el ítem, lo decidido pasa al historial (R40)');
  ok(!consultaVencida(vuelta.items[0], vuelta.lugar), 'y la consulta vuelve a estar al día');
  ok(ExpedienteSchema.safeParse(vuelta).success, 'lo archivado pasa el esquema');
  ok(Object.keys(quitarItem(decidida, 'i1')).length === 0, 'el único ítem no se quita');
}

// ── La entrevista que pregunta solo lo que falta (instrucción v4, apartado 4) ──
{
  const p = obtenerPlantilla('uit-tdr')!;
  const vacias = { ...respuestasVacias(), condiciones: condicionesPorDefecto(p) };
  const qs = preguntasPendientes(p, vacias);
  const ids = qs.map((q) => q.id);
  ok(new Set(ids).size === ids.length, 'ninguna pregunta se repite (un interruptor de dos apartados se pregunta una vez)');
  const t = turno(qs);
  ok(t.length >= 1 && t.length <= 3 && t.every((q) => q.tema === t[0].tema), 'un turno trae de una a tres preguntas del mismo tema');
  const rango = (tema: string) => qs.findIndex((q) => q.tema === tema);
  ok(rango('objeto') < rango('formato') && rango('formato') < rango('lugar') && rango('lugar') < rango('plazo') && rango('plazo') < rango('pago'), 'el orden es el de César: objeto, apartados, lugar, plazo… pago');
  ok(!qs.some((q) => /prestaciones accesorias/i.test(q.texto) && q.tema !== 'formato'), 'mientras no se sabe si hay accesorias, no se pregunta por sus datos');
  ok(qs.find((q) => /Servicios requeridos/.test(q.texto))?.tema !== 'aceptacion' && qs.find((q) => /Órgano y\/o Dirección/.test(q.texto))?.tema !== 'lugar', 'los temas no se confunden por una palabra («servicios», «dirección»)');

  const acc = 'condicion:tiene_prestaciones_accesorias';
  ok(ids.includes(acc), 'pregunta si corresponden las prestaciones accesorias');
  const confirmadas = preguntasPendientes(p, vacias, { confirmados: ['tiene_prestaciones_accesorias'], aplazadas: [] });
  ok(!confirmadas.some((q) => q.id === acc) && confirmadas.some((q) => /accesoria/i.test(q.texto) && q.tema !== 'formato'), 'si corresponde, se pregunta por sus datos');
  const sinAcc = preguntasPendientes(p, { ...vacias, condiciones: { ...vacias.condiciones, tiene_prestaciones_accesorias: false } });
  ok(!sinAcc.some((q) => /accesoria/i.test(q.texto)), 'si no corresponde, desaparece todo lo suyo');

  const plazo = qs.find((q) => q.destino.clase === 'campo' && q.destino.tipo === 'dias')!;
  const conPlazo = preguntasPendientes(p, { ...vacias, campos: { ...vacias.campos, [(plazo.destino as { id: string }).id]: '30' } });
  ok(!!plazo && !conPlazo.some((q) => q.id === plazo.id), 'lo que se llena (aquí o en el borrador) deja de preguntarse');
  ok(!preguntasPendientes(p, vacias, { confirmados: [], aplazadas: [plazo.id] }).some((q) => q.id === plazo.id), '«Aún no lo sé» la aparta hasta que se pida verla otra vez');
  const opcion = qs.find((q) => q.tipo === 'cerrada' || q.tipo === 'mixta');
  ok(!!opcion?.opciones?.length, 'las que tienen alternativas en el formato se preguntan como cerradas o mixtas');

  const vaso = obtenerPlantilla('ps-vaso-de-leche')!;
  const conEntregas = { ...respuestasVacias(), condiciones: condicionesPorDefecto(vaso), tablas: { items: [['1', '1000', 'kg', 'Producto']], cronograma_entregas: [['1', '30 días', '400', 'kg'], ['2', '60 días', '500', 'kg']] } };
  const avisos = ensamblarRequerimiento(vaso, conEntregas, { cuantia: 100000 }).avisos;
  const conContraste = preguntasPendientes(vaso, conEntregas, entrevistaVacia(), avisos);
  const c = conContraste.find((q) => q.tipo === 'contraste');
  ok(!!c && c.ancla === 'bloque-cronograma_entregas' && c.tema === 'volumen', 'las entregas que no suman lo pedido salen como pregunta de contraste, con el cuadro');
  const delVolumen = conContraste.filter((q) => q.tema === 'volumen');
  ok(delVolumen[0]?.tipo === 'contraste' && turno(delVolumen).length === 1, 'el contraste va primero en su tema y solo en su turno');
}

// ── El DIC leído entero: dónde aparece el bien y R09 ──
{
  const h = buscarEnDic('Hipoclorito de sodio al 7,5 %');
  ok(h[0]?.rubro === 16 && h[0].parte === 'requisitos' && h[0].pagina === 1 && /DIGESA/.test(h[0].texto), 'el hipoclorito aparece en los requisitos del rubro de limpieza, página 1, con DIGESA');
  ok(h.some((p) => p.parte === 'calidad'), 'también trae el pasaje de cómo se comprueba su calidad');
  ok(buscarEnDic('Arveja partida calidad 1')[0]?.rubro === 2, 'la arveja, en alimentos');
  ok(buscarEnDic('Laptop de 16 GB').length === 0 && buscarEnDic('Leche evaporada').length === 0, 'lo que no está en el DIC no trae nada (no se inventa un pasaje)');
  ok(RUBROS_SIN_TEXTO.includes(15), 'el rubro de seguros está escaneado: se coteja a mano');
  const c = pasajeACandidata(h[0]);
  ok(c.id === 'dic-16-requisitos-1' && /#page=1$/.test(c.url ?? '') && c.version === '4' && (c.detalle ?? '').length <= 900, 'el pasaje lleva su página, su versión y el enlace a esa página');
  ok(parteDeCandidata(c.id) === 'requisitos' && parteDeCandidata('fh-123') === null, 'la parte del DIC se lee del id');

  const tubo = pasajeACandidata(buscarEnDic('Tubo de PVC-U para fluidos a presión clase 10 DN 315')[0]);
  const conDic = (x: Candidata, via: 'seleccion' | 'menor' = 'seleccion') =>
    alertasDeRuta(con({ FT: d('total', {}), DIC: { decision: 'total', fecha: '2026-12-14T12:00:00Z', ficha: x } }, { via, objeto: 'bienes', tipo: via === 'menor' ? 'M01' : 'P02' }), 2026).filter((a) => a.control === 'R09');
  ok(conDic(c).length === 1 && conDic(c)[0].nivel === 'critico', 'R09: si el DIC exige un documento al proveedor, avisa que va en la oferta');
  ok(conDic(tubo).length === 0, 'R09: si el DIC dice que no requiere documentación, no avisa');
  ok(conDic(pasajeACandidata(h.find((p) => p.parte === 'calidad')!)).length === 0, 'R09: un pasaje de calidad no es un requisito del proveedor');
  ok(conDic(c, 'menor').length === 0, 'R09: en un contrato menor no hay bases ni calificación');
  const cliente = ['src/components', 'src/lib/generadores/fichas/reglas.ts', 'src/lib/generadores/fichas/dic.ts'];
  const cargaElTexto = (ruta: string): boolean =>
    statSync(ruta).isDirectory() ? readdirSync(ruta).some((f) => cargaElTexto(join(ruta, f))) : /from '[^']*dic-texto'/.test(readFileSync(ruta, 'utf8'));
  ok(!cliente.some(cargaElTexto), 'nada de lo que corre en el navegador carga el texto del DIC');
}

async function red() {
  for (const nombre of ['Servicio de limpieza de oficinas', 'Servicio de limpieza de las oficinas de la sede central', 'Servicio de limpieza de las oficinas, con 6 operarios de lunes a sábado', 'Papel higiénico para las oficinas del almacén', 'Laptop', 'Geomembrana']) {
    const r = await consultarFuentes({ nombre });
    console.log(`\n— ${nombre}`);
    for (const k of ['FH', 'CEAM', 'DIC'] as const)
      console.log(`  ${k} ${r[k].estado}: ${r[k].candidatas.map((c) => `${c.nombre.slice(0, 60)}${c.vigente ? '' : ' (en revisión)'}${c.cantidad ? ` ${c.cantidad}` : ''} ${c.detalle?.slice(0, 80) ?? ''}`).join(' | ') || r[k].nota}`);
    ok(r.FH.estado !== 'error' && r.CEAM.estado !== 'error', 'las dos páginas responden');
  }
}

(process.argv.includes('--red') ? red() : Promise.resolve()).then(() => {
  console.log(fallas ? `\n❌ ${fallas} fallas` : '\n✅ todo bien');
  process.exit(fallas ? 1 : 0);
});

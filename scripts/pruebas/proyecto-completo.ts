#!/usr/bin/env tsx
/**
 * El proyecto adjunto pasa entero al requerimiento, sin IA ni base.
 *
 * `npx tsx scripts/pruebas/proyecto-completo.ts`
 *
 * Sale del TDR de mensajería del Sr. César (17/12/2026): el reparto
 * resumía un documento de 67 000 caracteres y perdía la mitad, y el cuadro
 * de plazos llegaba como palabras sueltas. Aquí, con texto inventado:
 *   · el Word se lee con sus cuadros (filas y columnas, celdas combinadas);
 *   · los párrafos se señalan por número y se copian completos;
 *   · un cuadro del proyecto entra en el cuadro del formato;
 *   · lo que no fue a ninguna parte se detecta, salvo que ya sea texto fijo;
 *   · un cuadro escrito con barras sale como tabla en el Word.
 */
import { piezasADocx, FORMATO_REQUERIMIENTO } from '../../src/lib/documentos/word';
import { textoAPiezas } from '../../src/lib/documentos/piezas';
import { wordConCuadros } from '../../src/lib/documentos/word-con-cuadros';
import { obtenerPlantilla } from '../../src/lib/generadores/plantillas';
import { ensamblarRequerimiento, normalizarRespuestas } from '../../src/lib/generadores/ensamblador';
import {
  cuadrosPorColumnas,
  noAplicaDelProyecto,
  comprobadorDe,
  esTituloDelFormato,
  titulosDelFormato,
  yaEscrito,
  conSusSubtitulos,
  cuadroEnColumnas,
  indicesDe,
  parrafosSinUbicar,
  partirEnParrafos,
  proyectoNumerado,
  textoDeParrafos,
} from '../../src/lib/generadores/parrafos-del-proyecto';
import { depurarDistribucion, type DestinoDistribucion } from '../../src/lib/generadores/distribuidor';

let fallos = 0;
function ok(cond: boolean, que: string, detalle?: unknown) {
  console.log(`${cond ? '✅' : '❌'} ${que}${!cond && detalle !== undefined ? ` — ${JSON.stringify(detalle).slice(0, 300)}` : ''}`);
  if (!cond) fallos++;
}

const PROYECTO = [
  '5.1 Características técnicas',
  'El servicio comprende el recojo diario de lunes a viernes de la correspondencia en la sede central.',
  'Recojo de las correspondencias',
  'El mensajero recoge la correspondencia a las 16:00 horas y firma el cargo de recepción correspondiente.',
  '| TIPO DE ENVÍO | ACCESIBILIDAD | ENVÍO | DEVOLUCIÓN |',
  '| --- | --- | --- | --- |',
  '| Servicio Local | Fácil acceso | Dos (2) días hábiles | Cuatro (4) días hábiles |',
  '| Servicio Nacional | Difícil acceso | Ocho (8) días hábiles | Dieciséis (16) días hábiles |',
  'NOTA: los plazos se computan desde el día siguiente hábil de la entrega al mensajero de la correspondencia.',
  '6. Otras penalidades',
  '| N° | SUPUESTO | FORMA DE CÁLCULO | PROCEDIMIENTO |',
  '| --- | --- | --- | --- |',
  '| 1 | No portar fotocheck | 0.5 % UIT | Acta del supervisor |',
  '| 2 | Cargo sin firma | 0.5 % UIT | Revisión de constancias |',
  'Paquetes entregados y cobro',
  'Se considera paquete entregado aquel que llegó a su destino con la constancia firmada por quien lo recibió.',
  'Las partes resuelven sus controversias mediante conciliación o arbitraje, según el artículo de la Ley.',
].join('\n');

const ps = partirEnParrafos(PROYECTO);
ok(ps.length === 11, 'Un párrafo por línea y cada cuadro en un solo párrafo', ps.length);
ok(proyectoNumerado(ps).includes('[5] (CUADRO)'), 'El modelo ve el cuadro numerado y marcado');
ok(JSON.stringify(indicesDe('2-4, 6', ps.length)) === '[1,2,3,5]', 'Lee rangos «2-4, 6»');
ok(JSON.stringify(indicesDe([[2, 3], 9], ps.length)) === '[1,2,8]', 'Lee rangos como arreglos');
ok(indicesDe('500-900', ps.length).length === 0, 'Ignora números fuera del proyecto');

const texto = textoDeParrafos(indicesDe('1-6', ps.length), ps);
ok(texto.includes('Características técnicas') && !texto.startsWith('5.1'), 'Quita la numeración propia («5.1») y conserva el texto');
ok(texto.includes('| Servicio Nacional | Difícil acceso | Ocho (8) días hábiles | Dieciséis (16) días hábiles |'), 'El cuadro se copia completo, fila por fila');
ok(texto.includes('NOTA: los plazos se computan'), 'La nota del cuadro no se pierde');

const columnas = ['N°', 'Supuestos de aplicación de penalidad', 'Forma de cálculo', 'Procedimiento'];
const filas = cuadroEnColumnas(ps[7], columnas);
ok(filas?.length === 2 && filas[1][1] === 'Cargo sin firma', 'El cuadro de penalidades del proyecto entra en el del formato', filas);
ok(cuadroEnColumnas(ps[7], ['A', 'B']) === null, 'Si las columnas no encajan, no se fuerza');

// El reparto por números: el modelo señala, el código copia.
const destinos: DestinoDistribucion[] = [
  { id: 'caracteristicas', etiqueta: 'Características', seccion: '5', instruccion: '', destino: 'redacciones', condiciones: [], ocupado: false },
  { id: 'otras_penalidades', etiqueta: 'Otras penalidades', seccion: '7', instruccion: '', destino: 'tablas', columnas, condiciones: [], ocupado: false },
];
const reparto = depurarDistribucion(
  {
    asignaciones: [
      { apartado_id: 'caracteristicas', parrafos: '2-6', confianza: 'alta' },
      { apartado_id: 'otras_penalidades', parrafos: '8', confianza: 'alta' },
    ],
    propios: [{ titulo: 'Clasificación', parrafos: '5' }],
  },
  destinos,
  [],
  ps,
);
const car = reparto.asignaciones.find((a) => a.apartado_id === 'caracteristicas');
ok(!!car && car.texto.includes('16:00 horas') && car.texto.includes('Dieciséis (16)'), 'El apartado recibe los párrafos completos, cuadro incluido');
ok(reparto.asignaciones.find((a) => a.apartado_id === 'otras_penalidades')?.filas?.length === 2, 'El cuadro del formato recibe las filas del proyecto');
ok(reparto.propios.length === 0, 'Un párrafo ya usado no se repite en un apartado propio', reparto.propios);
ok(JSON.stringify(reparto.parrafosUsados) === '[1,2,3,4,5,7]', 'Se sabe qué párrafos se usaron', reparto.parrafosUsados);

const sueltos = parrafosSinUbicar(ps, new Set(reparto.parrafosUsados), [car!.texto], 'Las partes resuelven sus controversias mediante conciliación o arbitraje, según el artículo de la Ley.');
ok(sueltos.includes(9), 'Detecta lo que no fue a ninguna parte (la facturación)', sueltos);
ok(!sueltos.includes(10), 'Lo que ya es texto fijo del formato no se repite para revisar', sueltos);
ok(!sueltos.includes(0) && !sueltos.includes(6) && !sueltos.includes(8), 'Los títulos del proyecto no cuentan como contenido suelto', sueltos);
ok(conSusSubtitulos([9], ps).startsWith('PAQUETES ENTREGADOS Y COBRO'), 'Lo que queda para revisar lleva su subtítulo del proyecto');

// Un propio no repite el formato (corrida del 17/12/2026: «Normas de
// anticorrupción» y «Confidencialidad» salían dos veces).
const titulos = titulosDelFormato([{ titulo: '6.14 Normas de anticorrupción y antisoborno', subsecciones: [{ titulo: 'Penalidad por mora' }] }].map((t) => ({ ...t, titulo: t.titulo.replace(/^[\d.]+\s*/, '') })));
ok(esTituloDelFormato('Normas de anticorrupción y antisoborno', titulos), 'Reconoce como del formato un propio con el título de una sección');
ok(esTituloDelFormato('Penalidad por Mora', titulos), 'Aunque cambien mayúsculas o tildes');
ok(!esTituloDelFormato('Condiciones de entrega y facturación', titulos), 'Un tema que el formato no tiene sí puede ser propio');
const enFormato = comprobadorDe('El contratista se obliga a no ofrecer, negociar o efectuar, cualquier pago, objeto de valor o cualquier dádiva en general.');
ok(yaEscrito('El contratista se obliga a no ofrecer, negociar o efectuar, cualquier pago, objeto de valor o cualquier dádiva en general.', enFormato), 'Detecta un párrafo que el formato ya trae escrito');
ok(!yaEscrito('El mensajero deja el aviso de segunda visita con su nombre, la fecha y la hora en que volverá.', enFormato), 'Y no confunde un párrafo propio con el texto fijo');

// Párrafos de texto mandados a un cuadro: no caben en él, así que no se
// dan por usados (la facturación de la correspondencia se perdía, 17/12/2026).
const aCuadro = depurarDistribucion(
  { asignaciones: [{ apartado_id: 'otras_penalidades', parrafos: '8-10', confianza: 'media' }] },
  destinos,
  [],
  ps,
);
ok(JSON.stringify(aCuadro.parrafosUsados) === '[7]', 'Solo el cuadro copiado cuenta como usado; el texto mandado a un cuadro queda libre', aCuadro.parrafosUsados);

// Un cuadro con una columna menos que el del formato entra por el nombre
// de cada columna (experiencia del personal clave, 17/12/2026).
const experiencia = cuadroEnColumnas(
  '| Cargo y/o responsabilidad | Cant. | Tiempo de experiencia | Cargo desempeñado |\n| Jefe de reparto | 01 | 1 año | Supervisor de reparto |',
  ['Cargo y/o responsabilidad', 'Cant.', 'Tiempo de experiencia', 'Cargo desempeñado', 'Cómputo de experiencia'],
);
ok(JSON.stringify(experiencia) === JSON.stringify([['Jefe de reparto', '01', '1 año', 'Supervisor de reparto', '']]), 'Encaja por nombre un cuadro al que le falta una columna del formato', experiencia);
ok(cuadroEnColumnas('| Zona | Precio |\n| Norte | 10 |', ['Cargo', 'Cant.', 'Tiempo']) === null, 'Un cuadro de otro tema no se encaja a la fuerza');

// Los títulos del cuadro no cuentan: están en cualquier formato.
const enElFijo = comprobadorDe('Cargo y/o responsabilidad Cant. Tiempo de experiencia Cargo desempeñado Jefe de reparto 1 año');
ok(!yaEscrito('| Cargo y/o responsabilidad | Cant. | Tiempo de experiencia | Cargo desempeñado |\n| Jefe de reparto | 01 | 1 año | Supervisor de reparto con dos años en empresas de mensajería |', enElFijo), 'Un cuadro no pasa por copiado solo porque sus títulos están en el formato');

// Un cuadro dentro de un apartado en lista sale como cuadro, y la lista
// sigue después (actividades de mensajería, 17/12/2026).
{
  const pl = obtenerPlantilla('ps-servicios-general')!;
  const r = normalizarRespuestas({}, 'Servicio de prueba', pl);
  r.redacciones.actividades = 'Recoger la correspondencia.\nEntregarla.\n\n| Si recibe una persona | Si recibe una empresa |\n| --- | --- |\n| Nombre y DNI | Sello y fecha |\n\nDevolver los cargos.';
  r.marcadores.actividades = 'literal';
  const doc = ensamblarRequerimiento(pl, r);
  const i = doc.piezas.findIndex((p) => p.clase === 'tabla' && p.columnas.includes('Si recibe una persona'));
  ok(i > 0, 'El cuadro de un apartado en lista sale como cuadro');
  const despues = doc.piezas[i + 1];
  ok(despues?.clase === 'lista' && despues.desde === 2 && despues.elementos[0] === 'Devolver los cargos.', 'Y la lista sigue en c), no empieza de nuevo', despues);
  ok(!doc.markdown.includes('- | Si recibe') && doc.markdown.includes('c) Devolver los cargos.'), 'Sin viñetas con barras en el texto');
}

// Lo que el proyecto declara «No aplica» bajo el título de la sección se
// apaga por código (cuatro «[PENDIENTE]» resueltos en el TDR, 17/12/2026).
{
  const secciones = [
    { titulo: 'Reajuste de los pagos', condicion: 'tiene_reajuste', bloques: [] },
    { titulo: 'Sistema de entrega para servicios', bloques: [{ clase: 'opcion', id: 'sistema_entrega', opciones: [{ valor: 'no_aplica' }, { valor: 'gestion' }] }] },
    { titulo: 'Seguros', condicion: 'requiere_seguros', bloques: [] },
  ];
  const na = noAplicaDelProyecto(
    ['1. Reajuste de los pagos', 'No aplica', '6.4 Sistema de entrega para servicios', 'No aplica.', 'Seguros', 'El contratista contrata un seguro de transporte para la correspondencia.', 'Otro tema', 'No aplica'],
    secciones,
  );
  ok(na.condiciones.has('tiene_reajuste'), 'Apaga «Reajuste de los pagos» si debajo dice «No aplica»');
  ok(na.opciones.sistema_entrega === 'no_aplica', 'Marca «No aplica» en el sistema de entrega');
  const hijas = noAplicaDelProyecto(['C.2. Calificaciones del personal clave', 'No aplica.'], [
    { titulo: 'Calificaciones del personal clave', bloques: [], subsecciones: [
      { titulo: 'Formación académica', condicion: 'exige_formacion_academica', bloques: [] },
      { titulo: 'Capacitación del personal clave', condicion: 'exige_capacitacion_clave', bloques: [] },
    ] },
  ]);
  ok(hijas.condiciones.has('exige_formacion_academica') && hijas.condiciones.has('exige_capacitacion_clave'), 'El «No aplica» de una sección sin interruptor apaga los de sus hijas');
  ok(!na.condiciones.has('requiere_seguros') && na.condiciones.size === 1, 'No apaga lo que el proyecto sí desarrolla ni títulos ajenos', [...na.condiciones.keys()]);
}

// Un cuadro suelto que cabe por nombres en un cuadro vacío del formato va
// ahí; entre dos parecidos decide el nombre exacto y el título de encima.
{
  const ps2 = [
    'C.3. Equipamiento estratégico',
    '| Equipamiento estratégico | Cant. | Características mínimas del equipamiento |\n| --- | --- | --- |\n| Un aplicativo web de seguimiento | 01 | Con acceso a las imágenes de los cargos |',
    'Ventas del mes',
    '| Zona | Monto |\n| Norte | 10 |',
  ];
  const vacios = [
    { id: 'equipo_recursos', columnas: ['Equipamiento estratégico', 'Cant.', 'Características mínimas'], seccion: 'Recursos del contratista' },
    { id: 'equipo_requisito', columnas: ['Equipamiento estratégico', 'Cant.', 'Características mínimas del equipamiento'], seccion: 'Equipamiento estratégico' },
  ];
  const puestos = cuadrosPorColumnas(ps2, [1, 3], vacios);
  ok(puestos.length === 1 && puestos[0].id === 'equipo_requisito' && puestos[0].filas[0][0] === 'Un aplicativo web de seguimiento', 'Coloca el cuadro suelto en el cuadro del formato que se llama igual', puestos);
  const empate = cuadrosPorColumnas(ps2, [1], [vacios[0], { ...vacios[0], id: 'otro' }]);
  ok(empate.length === 0, 'Si dos cuadros del formato empatan, no adivina');
}

// Las elecciones del formato que el proyecto ya tomó (17/12/2026: su TDR
// decía «precio unitario» y el Word salía con «[PENDIENTE: Modalidad de pago]»).
const elecciones = [
  { id: 'modalidad_pago', etiqueta: 'Modalidad de pago', seccion: 'Condiciones', condiciones: [], opciones: [{ valor: 'suma_alzada', texto: '' }, { valor: 'precios_unitarios', texto: '' }] },
  { id: 'subcontratacion', etiqueta: 'Subcontratación', seccion: 'Condiciones', condiciones: ['de_corresponder'], opciones: [{ valor: 'prohibida', texto: '' }] },
];
const conElecciones = depurarDistribucion(
  { asignaciones: [], elecciones: { modalidad_pago: 'precios_unitarios', subcontratacion: 'prohibida', sistema_entrega: 'no_aplica', otra: 'x' } },
  destinos,
  [{ id: 'de_corresponder' }],
  ps,
  elecciones,
);
ok(conElecciones.elecciones?.modalidad_pago === 'precios_unitarios', 'Marca la modalidad de pago que el proyecto ya elige');
ok(!('sistema_entrega' in (conElecciones.elecciones ?? {})) && !('otra' in (conElecciones.elecciones ?? {})), 'No marca elecciones que el formato no ofrece aquí', conElecciones.elecciones);
ok(depurarDistribucion({ elecciones: { modalidad_pago: 'por_horas' } }, destinos, [], ps, elecciones).elecciones === undefined, 'Un valor inventado no se marca');
ok(conElecciones.condiciones.includes('de_corresponder'), 'Y enciende la sección donde vive la elección');

// En el Word, un cuadro con barras es una tabla.
const piezas = textoAPiezas(texto);
const tabla = piezas.find((p) => p.clase === 'tabla');
ok(!!tabla && tabla.clase === 'tabla' && tabla.columnas.length === 4 && tabla.filas.length === 2, 'Un cuadro escrito con barras sale como tabla', tabla);
ok(piezas.filter((p) => p.clase === 'parrafo').length >= 3, 'El texto alrededor del cuadro sigue siendo texto');

(async () => {
  // Ida y vuelta: un Word con una tabla de celdas combinadas se lee con sus filas.
  const docx = await piezasADocx(
    [
      { clase: 'parrafo', texto: 'Plazos para el envío' },
      { clase: 'tabla', columnas: ['Tipo de envío', 'Accesibilidad', 'Envío'], filas: [['Servicio Local', 'Fácil acceso', 'Dos (2) días hábiles'], ['Servicio Regional', 'Difícil acceso', 'Seis (6) días hábiles']], conContenido: 2 },
      { clase: 'parrafo', texto: 'Nota final del cuadro.' },
    ],
    FORMATO_REQUERIMIENTO,
  );
  const leido = await wordConCuadros(docx);
  ok(leido.includes('| Servicio Regional | Difícil acceso | Seis (6) días hábiles |'), 'Un Word con un cuadro se lee fila por fila', leido.slice(0, 400));
  ok(leido.indexOf('Plazos para el envío') < leido.indexOf('| Tipo de envío') && leido.indexOf('| Tipo de envío') < leido.indexOf('Nota final'), 'Y en su lugar, entre el texto de antes y el de después');
  console.log(fallos ? `\n❌ ${fallos} fallas` : '\n✅ todo bien');
  process.exit(fallos ? 1 : 0);
})();

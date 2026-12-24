/**
 * Los tipos de requerimiento de César (prototipo v5, 15/12/2026): cada uno con
 * su formato, sus preguntas y sus validaciones. Sin base ni IA.
 *
 *   npx tsx scripts/pruebas/prestaciones.ts
 */
import { direccionDe, leerDireccion } from '../../src/components/app/requerimiento-plantilla/nuevo/direccion';
import { clasificar } from '../../src/lib/generadores/clasificar';
import { ensamblarRequerimiento, normalizarRespuestas } from '../../src/lib/generadores/ensamblador';
import { expedienteVacio } from '../../src/lib/generadores/fichas/expediente';
import { alertasDeRuta, fuentesDe, relatoDelExpediente } from '../../src/lib/generadores/fichas/reglas';
import { ExpedienteSchema, type Expediente } from '../../src/lib/generadores/fichas/tipos';
import { obtenerPlantilla } from '../../src/lib/generadores/plantillas';
import {
  objetoAlDia,
  objetoEnVia,
  opcionesDeLaPrestacion,
  PRESTACIONES,
  prestacionDe,
  prestacionesDe,
  prestacionPorId,
  validacionesDe,
} from '../../src/lib/generadores/prestaciones';
import { objetosDe, OBJETOS, TIPOS, tipoPorId, VIAS } from '../../src/lib/generadores/rutas';

let fallos = 0;
const ok = (c: boolean, que: string, extra?: unknown) => {
  console.log(`${c ? '✅' : '❌'} ${que}${c || extra === undefined ? '' : ` → ${JSON.stringify(extra)}`}`);
  if (!c) fallos++;
};

console.log('\n— La lista —');
{
  ok(PRESTACIONES.length === 39, 'los 38 tipos del prototipo y la consultoría menor', PRESTACIONES.length);
  ok(new Set(PRESTACIONES.map((p) => p.id)).size === PRESTACIONES.length, 'sin claves repetidas');
  const sinTipo = PRESTACIONES.filter((p) => !tipoPorId(p.tipo)?.plantilla || !obtenerPlantilla(tipoPorId(p.tipo)!.plantilla!));
  ok(sinTipo.length === 0, 'todos abren un formato que existe', sinTipo.map((p) => p.id));
  const huerfanos = TIPOS.filter((t) => t.plantilla && !PRESTACIONES.some((p) => p.tipo === t.id)).map((t) => t.id);
  ok(huerfanos.length === 0, 'ningún formato queda sin tipo que lo abra', huerfanos);
  const flojas = PRESTACIONES.filter((p) => !p.insumos || !p.pregunta.endsWith('?') || !p.cuidado || p.datos.length < 3 || (p.validaciones.length === 0) !== (tipoPorId(p.tipo)!.via === 'catalogo') || new Set(p.datos).size !== p.datos.length);
  ok(flojas.length === 0, 'cada uno con insumos, pregunta, datos, cuidado y validaciones (el catálogo no las lleva)', flojas.map((p) => p.id));
  ok(!/\bB\d\d\b|\bP\d\d\b|\bET\b/.test(JSON.stringify(PRESTACIONES.map(({ tipo: _, ...p }) => p))), 'sin códigos internos ni siglas sueltas en los textos');
  const perdidas = PRESTACIONES.filter((p) => p.opciones && Object.keys(opcionesDeLaPrestacion(p.id, obtenerPlantilla(tipoPorId(p.tipo)!.plantilla!)!)).length !== Object.keys(p.opciones).length);
  ok(perdidas.length === 0, 'lo que cada tipo deja elegido existe en su formato', perdidas.map((p) => p.id));
  ok(PRESTACIONES.every((p) => validacionesDe(p).every((v) => v.length <= 220) && validacionesDe(p).length <= 20 && p.datos.every((d) => d.length <= 120)), 'caben en lo que se guarda');
}

console.log('\n— Vía y objeto —');
{
  ok(OBJETOS.length === 5 && objetosDe('seleccion').length === 5, 'cinco objetos en el procedimiento de selección', objetosDe('seleccion'));
  ok(VIAS.every((v) => objetosDe(v).every((o) => prestacionesDe(v, o).length > 0)), 'cada objeto ofrece tipos en su vía');
  ok(prestacionesDe('seleccion', 'consultoria_obra').length === 8 && prestacionesDe('seleccion', 'consultoria').length === 1, 'la consultoría de obra va aparte de la general');
  ok(objetoEnVia('consultoria_obra', 'menor') === 'consultoria' && objetoEnVia('obras', 'menor') === null, 'en contrato menor la consultoría de obra va como consultoría');
  ok(objetoAlDia('consultoria', 'P10') === 'consultoria_obra' && objetoAlDia('consultoria', 'P09') === 'consultoria' && objetoAlDia('bienes', null) === 'bienes', 'los requerimientos anteriores toman el objeto de su tipo');
}

console.log('\n— Lo que se propone —');
{
  const casos: Array<[string, string, string | null]> = [
    ['P01', 'Adquisición de computadoras portátiles', 'BU'],
    ['P01', 'Suministro de combustible para la flota', 'BS'],
    ['P01', 'Adquisición de un tomógrafo llave en mano', 'BL'],
    ['P01', 'Adquisición de un tomógrafo llave en mano con mantenimiento preventivo', 'BLM'],
    ['P05', 'Servicio de limpieza de oficinas', 'SC'],
    ['P05', 'Servicio de digitalización de expedientes', 'SR'],
    ['P07', 'Elaboración del plan de gestión vial del camino vecinal', 'VPL'],
    ['P07', 'Servicio de mantenimiento rutinario del camino vecinal', 'VEJ'],
    ['P08', 'Contratación de un gerente de proyecto', 'GER'],
    ['P08', 'Contratación de un profesional', null],
    ['P10', 'Supervisión de la ejecución de la obra: Mejoramiento de pistas', 'CSO'],
    ['P10', 'Elaboración del expediente técnico: Creación del parque', 'CEX'],
    ['P11', 'Mejoramiento de pistas', 'OSC'],
  ];
  for (const [tipo, texto, espera] of casos) ok(prestacionDe(texto, tipo) === espera, `«${texto}» → ${espera ? prestacionPorId(espera)!.nombre : 'se pregunta'}`, prestacionDe(texto, tipo));
  const c = clasificar('Supervisión de la obra de mejoramiento del mercado', { via: 'seleccion', monto: null });
  ok(c.objeto === 'consultoria_obra' && c.tipo === 'P10' && c.prestacion === 'CSO', 'clasificar da objeto, tipo y prestación', c);
  const g = clasificar('Consultoría para el diagnóstico de procesos institucionales', { via: 'seleccion', monto: null });
  ok(g.objeto === 'consultoria' && g.prestacion === 'CG', 'un diagnóstico sigue siendo consultoría general', g);
}

console.log('\n— De la portada al asistente —');
{
  const ex: Expediente = { ...expedienteVacio(), via: 'seleccion', objeto: 'servicios', tipo: 'P07', prestacion: 'VPL' };
  const leer = (e: Expediente) => leerDireccion(Object.fromEntries(new URLSearchParams(direccionDe(e, 'describir'))));
  ok(JSON.stringify(leer(ex)) === JSON.stringify({ via: 'seleccion', objeto: 'servicios', tipo: 'P07', prestacion: 'VPL' }), 'lo elegido llega entero', leer(ex));
  ok(!direccionDe({ ...ex, que: 'Texto de la persona' }, 'describir').includes('Texto'), 'lo escrito no viaja en la dirección');
  ok(JSON.stringify(leerDireccion({ via: 'menor', objeto: 'obras', tipo: 'nada' })) === JSON.stringify({ via: 'menor', objeto: null }), 'lo que no existe se ignora');
}

console.log('\n— Lo que pasa al borrador —');
{
  const ex: Expediente = {
    ...expedienteVacio(),
    via: 'seleccion',
    objeto: 'consultoria_obra',
    tipo: 'P10',
    prestacion: 'CSO',
    que: 'Supervisión de la obra de Villa Ejemplo',
    respuesta: 'Hasta la recepción',
    datos: { Antecedentes: 'La obra se convocó en mayo.', [prestacionPorId('CSO')!.datos[0]]: 'Valor del primer dato', 'Dato de otra prestación': 'No debe salir' },
    validaciones: { [validacionesDe(prestacionPorId('CSO')!)[0]]: 'observado' },
    evidencia: 'Informe interno',
  };
  ok(ExpedienteSchema.safeParse(ex).success, 'el servidor acepta los datos nuevos');
  const { prestacion: _p, datos: _d, validaciones: _v, evidencia: _e, ...viejo } = ex;
  ok(ExpedienteSchema.safeParse({ ...viejo, objeto: 'consultoria' }).success, 'y los expedientes de antes');
  const relato = relatoDelExpediente(ex);
  ok(relato.includes('La obra se convocó en mayo.') && relato.includes('Valor del primer dato'), 'los antecedentes y los datos de la prestación entran');
  ok(relato.includes(prestacionPorId('CSO')!.pregunta) && relato.includes('Hasta la recepción'), 'la respuesta va con su pregunta');
  const cui = (v: string) => relatoDelExpediente({ ...ex, datos: { 'CUI o código de idea, si corresponde': v } });
  ok(/^CUI: 2123456/m.test(cui('2123456')) && !/^CUI: /m.test(cui('Idea 98765')), 'el CUI se reconoce y un código de idea no se toma por CUI');
  ok(!relato.includes('No debe salir'), 'lo escrito para otra prestación no entra');
  ok(!relato.includes('Informe interno') && !relato.includes('observado'), 'las validaciones son control interno y no entran');
  ok(!relatoDelExpediente({ ...ex, respuesta: 'Por definir con la DEC' }).includes('Por definir con la DEC'), '«Por definir» no se toma como dato');
  ok(relatoDelExpediente({ ...expedienteVacio('menor'), objeto: 'bienes', tipo: 'M01', que: 'Papel', respuesta: 'Una sola entrega' }).includes('Forma de entrega o prestación'), 'los de antes conservan su pregunta');

  const v5 = alertasDeRuta(ex).filter((a) => a.control === 'V5');
  ok(v5.length === 2 && v5[0].nivel === 'alto' && v5[1].nivel === 'aviso', 'la revisión dice lo observado y cuántas faltan', v5);
  const todas = Object.fromEntries(validacionesDe(prestacionPorId('CSO')!).map((v) => [v, 'confirmado' as const]));
  ok(alertasDeRuta({ ...ex, validaciones: todas }).every((a) => a.control !== 'V5'), 'todo confirmado: nada que avisar');
  ok(fuentesDe(ex).join() === 'FH', 'en consultoría de obra solo se busca homologación', fuentesDe(ex));
}

console.log('\n— El documento sale con lo elegido —');
{
  const armar = (id: string, denominacion: string) => {
    const p = obtenerPlantilla(tipoPorId(prestacionPorId(id)!.tipo)!.plantilla!)!;
    const r = normalizarRespuestas({ opciones: opcionesDeLaPrestacion(id, p) }, denominacion, p);
    return JSON.stringify(ensamblarRequerimiento(p, r, { cuantia: 420000 }));
  };
  const simple = armar('BU', 'Adquisición de tomógrafo');
  const llave = armar('BL', 'Adquisición de tomógrafo');
  ok(simple !== llave && /llave en mano/i.test(llave), 'llave en mano y entrega única dan documentos distintos');
  ok(armar('VPL', 'Camino vecinal') !== armar('VEJ', 'Camino vecinal'), 'plan de gestión vial y ejecución también');
}

console.log(fallos ? `\n❌ ${fallos} fallos` : '\n✅ Todo correcto');
process.exit(fallos ? 1 : 0);

/**
 * Los tipos de requerimiento de César (prototipo v5, 15/12/2026): cada uno con
 * su formato, sus preguntas y sus validaciones. Sin base ni IA.
 *
 *   npx tsx scripts/pruebas/prestaciones.ts
 */
import { direccionDe, leerDireccion } from '../../src/components/app/requerimiento-plantilla/nuevo/direccion';
import { clasificar } from '../../src/lib/generadores/clasificar';
import { controlesDelDocumento } from '../../src/lib/generadores/controles-del-documento';
import { encargoDe } from '../../src/lib/generadores/encargo';
import { ensamblarRequerimiento, normalizarRespuestas } from '../../src/lib/generadores/ensamblador';
import { esEquipamientoMedico } from '../../src/lib/generadores/equipamiento-medico';
import { expedienteVacio } from '../../src/lib/generadores/fichas/expediente';
import { alertasDeRuta, avisoDeEquipamientoMedico, fuentesDe, relatoDelExpediente } from '../../src/lib/generadores/fichas/reglas';
import { ExpedienteSchema, type Expediente } from '../../src/lib/generadores/fichas/tipos';
import { completarConElAsistente, loEvidente } from '../../src/lib/generadores/lo-que-ya-se-sabe';
import { decidirPorNaturaleza } from '../../src/lib/generadores/naturaleza';
import { obtenerPlantilla } from '../../src/lib/generadores/plantillas';
import {
  objetoAlDia,
  avisoDeObjetoEnVia,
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
  ok(/no tiene un formato propio/.test(avisoDeObjetoEnVia('consultoria_obra', 'menor') ?? '') && avisoDeObjetoEnVia('consultoria_obra', 'seleccion') === null && avisoDeObjetoEnVia('bienes', 'menor') === null, 'y lo dice, en vez de cambiarlo en silencio');
  ok(clasificar('Supervisión de la obra de saneamiento', { via: 'menor' }).razones.some((r) => /formato propio/.test(r)), 'también cuando lo propone A-LexIA');
  ok(objetoAlDia('consultoria', 'P10') === 'consultoria_obra' && objetoAlDia('consultoria', 'P09') === 'consultoria' && objetoAlDia('bienes', null) === 'bienes', 'los requerimientos anteriores toman el objeto de su tipo');
}

console.log('\n— Lo que se propone —');
{
  const casos: Array<[string, string, string | null]> = [
    ['P01', 'Adquisición de computadoras portátiles', 'BU'],
    ['P01', 'Suministro de combustible para la flota', 'BS'],
    ['P01', 'Adquisición de un grupo electrógeno llave en mano', 'BL'],
    ['P01', 'Adquisición de un grupo electrógeno llave en mano con mantenimiento preventivo', 'BLM'],
    ['P01', 'Adquisición de un tomógrafo llave en mano', 'BLM'],
    ['P01', 'Adquisición de ecógrafo para el centro de salud', 'BLM'],
    ['P01', 'Adquisición de repuestos para el tomógrafo', 'BU'],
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

console.log('\n— El tipo elegido manda sobre el nombre (24/12/2026) —');
{
  // El mismo camino de «Generar», sin el modelo.
  const generar = (id: string, que: string, cambios: Partial<Expediente> = {}) => {
    const t = tipoPorId(prestacionPorId(id)!.tipo)!;
    const p = obtenerPlantilla(t.plantilla!)!;
    const ex: Expediente = { ...expedienteVacio(t.via), objeto: t.objeto, tipo: t.id, prestacion: id, que, area: 'Área de Ejemplo', plazo: '365 días calendario', ...cambios };
    const relato = relatoDelExpediente(ex);
    const r = normalizarRespuestas({ expediente: ex, campos: { denominacion: que }, opciones: opcionesDeLaPrestacion(id, p) }, que, p);
    completarConElAsistente(p, r);
    const { condiciones } = decidirPorNaturaleza(p, que, encargoDe(p, r.opciones, que, relato), id);
    for (const [k, d] of Object.entries(condiciones)) r.condiciones[k] = d.valor;
    for (const e of loEvidente(p, r, { denominacion: que, relato, prestacion: id })) {
      if (e.destino === 'opciones') r.opciones[e.campo] = e.valor;
      else if (e.destino === 'tablas') r.tablas[e.campo] = e.filas!;
      else r.campos[e.campo] = e.valor;
    }
    return { p, r, md: ensamblarRequerimiento(p, r, { cuantia: 420000 }).markdown };
  };
  const rotos = PRESTACIONES.filter((x) => {
    const { md } = generar(x.id, `Contratación de ejemplo: ${x.nombre}`);
    return /undefined|\[object|\bNaN\b|\{\{|\}\}|,,| ,/.test(md);
  }).map((x) => x.id);
  ok(rotos.length === 0, 'los 39 documentos se arman sin textos rotos', rotos);

  const gerente = generar('GER', 'Servicio de conducción del proyecto del hospital');
  const experto = generar('EXP', 'Servicio para la evaluación de ofertas');
  ok(gerente.md.includes('Información del Proyecto') && !gerente.md.includes('solo para Expertos'), 'el del gerente no trae el cuadro del experto');
  ok(experto.md.includes('solo para Expertos') && !experto.md.includes('Información del Proyecto'), 'ni el del experto, el del gerente');
  ok(gerente.r.opciones.subcontratacion === undefined && experto.r.opciones.subcontratacion === 'prohibida', 'subcontratar: con el gerente lo decide la Entidad; con el experto no cabe');

  const detalle = (x: { r: { campos: Record<string, string> } }) => x.r.campos.modalidad_pago_detalle ?? '';
  ok(/mensual/.test(detalle(generar('SC', 'Servicio de soporte de la mesa de ayuda'))), 'un servicio continuo de 365 días calendario se paga cada mes');
  ok(!/mensual/.test(detalle(generar('SR', 'Servicio de digitalización de expedientes'))), 'uno por resultado, no solo por durar');
  ok(/entrega parcial/.test(detalle(generar('BS', 'Adquisición de papel para fotocopia'))), 'un suministro periódico se paga por entrega, aunque el nombre no lo diga');
  ok(generar('SC', 'Servicio de soporte de la mesa de ayuda', { respuesta: 'Según demanda' }).r.opciones.modalidad_pago === 'precios_unitarios', '«Según demanda» son precios unitarios');

  // Reglamento, art. 129, literal b).
  const equipos = ['Adquisición de tomógrafo computarizado', 'Adquisición de equipos biomédicos para el hospital', 'Compra de monitores multiparámetro y desfibriladores', 'Adquisición de equipo videobroncoscopio', 'Adquisición de equipo de rayos X'];
  const otros = ['Adquisición de repuestos para el tomógrafo', 'Adquisición de papel para ecógrafo', 'Servicio de mantenimiento de equipos médicos', 'Adquisición de ventiladores de techo', 'Adquisición de monitores LED de 24 pulgadas', 'Adquisición de incubadora de huevos', 'Adquisición de insumos médicos', 'Adquisición de camioneta'];
  ok(equipos.every(esEquipamientoMedico), 'reconoce el equipamiento médico', equipos.filter((x) => !esEquipamientoMedico(x)));
  ok(!otros.some(esEquipamientoMedico), 'y no lo confunde con sus repuestos ni con otros equipos', otros.filter(esEquipamientoMedico));
  ok(generar('BU', 'Adquisición de tomógrafo').r.opciones.sistema_entrega === 'llave_en_mano_mantenimiento', 'se propone llave en mano con mantenimiento');
  ok(generar('BU', 'Adquisición de tomógrafo').md.includes('Prestaciones comprendidas en el sistema de entrega'), 'con su cuadro de prestaciones');
  ok(generar('M1', 'Adquisición de tomógrafo').r.opciones.sistema_entrega === undefined, 'como contrato menor lo decide la Entidad');
  const controla = (sistema: string, que = 'Adquisición de tomógrafo') => {
    const x = generar('BU', que);
    return controlesDelDocumento(x.p, { ...x.r, opciones: { ...x.r.opciones, sistema_entrega: sistema } }, x.md, () => true).filter((a) => a.validacion === 'equipamiento_medico').length;
  };
  ok(controla('no_aplica') === 1 && controla('llave_en_mano') === 1 && controla('llave_en_mano_mantenimiento') === 0 && controla('no_aplica', 'Adquisición de escritorios') === 0, 'y el documento avisa si se elige otro');
  const alerta = (prestacion: string) => avisoDeEquipamientoMedico({ ...expedienteVacio(), via: 'seleccion', objeto: 'bienes', tipo: 'P01', prestacion, que: 'Adquisición de tomógrafo' });
  ok(!!alerta('BU') && !alerta('BLM'), 'el asistente lo dice antes de generar');
}

console.log('\n— Lo que se escribe sin decir «servicio» —');
{
  const casos: Array<[string, 'seleccion' | 'menor', string | null, string | null]> = [
    ['Contratación de un gerente de proyecto', 'seleccion', 'servicios', 'GER'],
    ['Contratación de un evaluador experto para el comité', 'seleccion', 'servicios', 'EXP'],
    ['Supervisión del proyecto: Mejoramiento del servicio educativo de la I.E. de Villa Ejemplo', 'seleccion', 'consultoria_obra', null],
    ['Supervisión del servicio: Instalación de cámaras', 'seleccion', 'servicios', 'SR'],
    ['Adquisición de arroz por subasta inversa electrónica', 'seleccion', 'bienes', 'SIB'],
    ['Adquisición de útiles por comparación de precios', 'seleccion', 'bienes', 'CPB'],
    ['Servicio de impresión de afiches por comparación de precios', 'seleccion', 'servicios', 'CPS'],
    ['Contratación de un especialista en archivo', 'menor', 'servicios', null],
    ['Servicio de fumigación de locales', 'menor', 'servicios', 'M2'],
  ];
  for (const [que, via, objeto, prestacion] of casos) {
    const c = clasificar(que, { via });
    ok(c.objeto === objeto && c.prestacion === prestacion, `«${que}» → ${prestacion ? prestacionPorId(prestacion)!.nombre : 'se pregunta el tipo'}`, c);
  }
}

console.log(fallos ? `\n❌ ${fallos} fallos` : '\n✅ Todo correcto');
process.exit(fallos ? 1 : 0);
